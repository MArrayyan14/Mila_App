// Owner and claimant actions on one claim (API Reference section 7).
//   PUT /claims/:id/accept    the owner accepts (US-4.3)
//   PUT /claims/:id/reject    the owner rejects, with an optional reason (US-4.4)
//   PUT /claims/:id/withdraw  the claimant takes their own pending claim back (US-4.10)
// Each one runs inside a transaction that first locks the listing (see utils/transaction.js).
const express = require('express');

const db = require('../db');
const requireAuth = require('../middleware/requireAuth');
const asyncHandler = require('../utils/asyncHandler');
const { withTransaction } = require('../utils/transaction');
const { toOwnerClaim } = require('../utils/claimSerializer');
const { validateRejectionReason } = require('../utils/claimValidators');
const { STATUS, canTransition } = require('../utils/listingStatus');
const { notifyAndEmail } = require('../services/notifier');

const router = express.Router();
router.use(requireAuth);

const CLOSED_MESSAGE = 'This item was claimed by another user';

// Loads the claim named in the URL together with its listing and claimant.
const loadClaim = asyncHandler(async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ message: 'Claim not found' });
  const { rows } = await db.query(
    `SELECT c.*, l.user_id AS owner_id, l.title, u.full_name AS claimant_name
       FROM claims c
       JOIN listings l ON l.listing_id = c.listing_id
       JOIN users u    ON u.user_id = c.claimant_id
      WHERE c.claim_id = $1 AND l.deleted_at IS NULL`,
    [Number(req.params.id)]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Claim not found' });
  req.claim = rows[0];
  next();
});

function requireListingOwner(req, res, next) {
  if (req.claim.owner_id !== req.session.userId) {
    return res.status(403).json({ message: 'Only the listing owner can do this' });
  }
  next();
}

// Locks the listing and the claim, and checks the claim is still waiting for a decision.
async function lockPendingClaim(client, claim) {
  const listing = await client.query(
    'SELECT status FROM listings WHERE listing_id = $1 AND deleted_at IS NULL FOR UPDATE',
    [claim.listing_id]
  );
  if (!listing.rows[0]) return { abort: true, status: 404, body: { message: 'Claim not found' } };

  const current = await client.query('SELECT status FROM claims WHERE claim_id = $1 FOR UPDATE', [claim.claim_id]);
  if (!current.rows[0] || current.rows[0].status !== 'Pending') {
    return { abort: true, status: 409, body: { message: 'Claim is not pending' } };
  }
  return { listingStatus: listing.rows[0].status };
}

// After a claim leaves "Pending": back to Active when no other claim is waiting.
async function releaseListingIfNoPending(client, claim, listingStatus) {
  const waiting = await client.query(
    `SELECT count(*)::int AS total FROM claims WHERE listing_id = $1 AND status = 'Pending'`,
    [claim.listing_id]
  );
  if (waiting.rows[0].total === 0 && listingStatus === STATUS.PENDING_CLAIM && canTransition(STATUS.PENDING_CLAIM, STATUS.ACTIVE)) {
    await client.query(`UPDATE listings SET status = 'Active' WHERE listing_id = $1`, [claim.listing_id]);
  }
}

// ------------------------------------------------------------ accept
router.put('/:id/accept', loadClaim, requireListingOwner, asyncHandler(async (req, res) => {
  const claim = req.claim;

  const result = await withTransaction(async (client) => {
    const locked = await lockPendingClaim(client, claim);
    if (locked.abort) return locked;
    if (!canTransition(locked.listingStatus, STATUS.CLAIMED)) {
      return { abort: true, status: 409, body: { message: 'This listing cannot be claimed right now' } };
    }

    await client.query(`UPDATE claims SET status = 'Accepted' WHERE claim_id = $1`, [claim.claim_id]);
    // Every other waiting claim is closed, with a message the claimant will see.
    const closed = await client.query(
      `UPDATE claims SET status = 'Closed', system_message = $3
        WHERE listing_id = $1 AND status = 'Pending' AND claim_id <> $2
        RETURNING claimant_id`,
      [claim.listing_id, claim.claim_id, CLOSED_MESSAGE]
    );
    await client.query(`UPDATE listings SET status = 'Claimed' WHERE listing_id = $1`, [claim.listing_id]);
    return { closedClaimants: closed.rows.map((r) => r.claimant_id) };
  });
  if (result.abort) return res.status(result.status).json(result.body);

  await notifyAndEmail(claim.claimant_id, {
    type: 'claim_accepted',
    headline: 'Your claim was accepted',
    message: `Your claim on "${claim.title}" was accepted. You can now see the owner's contact details.`,
    link: '/my-claims',
  });
  for (const claimantId of result.closedClaimants) {
    await notifyAndEmail(claimantId, {
      type: 'claim_closed',
      headline: 'Your claim was closed',
      message: `"${claim.title}" was claimed by another user, so your claim was closed.`,
      link: '/my-claims',
    });
  }

  // The owner now sees the claimant's contact details (the claim is Accepted).
  res.json({ message: 'Claim accepted', claim: toOwnerClaim({ ...claim, status: 'Accepted' }) });
}));

// ------------------------------------------------------------ reject
router.put('/:id/reject', loadClaim, requireListingOwner, asyncHandler(async (req, res) => {
  const claim = req.claim;
  const { error, reason } = validateRejectionReason(req.body);
  if (error) return res.status(400).json({ message: 'Invalid input', errors: { reason: error } });

  const result = await withTransaction(async (client) => {
    const locked = await lockPendingClaim(client, claim);
    if (locked.abort) return locked;

    await client.query(
      `UPDATE claims SET status = 'Rejected', rejection_reason = $2 WHERE claim_id = $1`,
      [claim.claim_id, reason]
    );
    await releaseListingIfNoPending(client, claim, locked.listingStatus);
    return { ok: true };
  });
  if (result.abort) return res.status(result.status).json(result.body);

  await notifyAndEmail(claim.claimant_id, {
    type: 'claim_rejected',
    headline: 'Your claim was not accepted',
    message: `Your claim on "${claim.title}" was rejected.${reason ? ` Reason: ${reason}` : ''}`,
    link: '/my-claims',
  });
  res.json({ message: 'Claim rejected' });
}));

// ------------------------------------------------------------ withdraw
router.put('/:id/withdraw', loadClaim, asyncHandler(async (req, res) => {
  const claim = req.claim;
  if (claim.claimant_id !== req.session.userId) {
    return res.status(403).json({ message: 'You can only withdraw your own claim' });
  }

  const result = await withTransaction(async (client) => {
    const locked = await lockPendingClaim(client, claim);
    if (locked.abort) return locked;

    await client.query(`UPDATE claims SET status = 'Withdrawn' WHERE claim_id = $1`, [claim.claim_id]);
    await releaseListingIfNoPending(client, claim, locked.listingStatus);
    return { ok: true };
  });
  if (result.abort) return res.status(result.status).json(result.body);

  await notifyAndEmail(claim.owner_id, {
    type: 'claim_withdrawn',
    headline: 'A claim was withdrawn',
    message: `${claim.claimant_name} withdrew their claim on "${claim.title}".`,
    link: `/listings/${claim.listing_id}`,
  });
  res.json({ message: 'Claim withdrawn' });
}));

module.exports = router;
