// The two-person handover (API Reference section 8, Deliverable 3 section 2.4.3).
//   PUT /listings/:id/recover/initiate   one person says the item was handed over   (US-4.6)
//   PUT /listings/:id/recover/confirm    the OTHER person confirms: Recovered       (US-4.7)
//   PUT /listings/:id/recover/decline    the OTHER person says it did not happen: back to Claimed (US-4.7)
// Only the listing owner and the person whose claim was accepted can use these. Nobody can mark a
// listing Recovered on their own: the second person must agree.
const express = require('express');

const db = require('../db');
const requireAuth = require('../middleware/requireAuth');
const { loadListing } = require('../middleware/listingAccess');
const asyncHandler = require('../utils/asyncHandler');
const { withTransaction } = require('../utils/transaction');
const { fetchListing } = require('../utils/listingQueries');
const { findAcceptedClaimant, buildListingDetail } = require('../utils/listingDetail');
const { STATUS } = require('../utils/listingStatus');
const { notifyAndEmail } = require('../services/notifier');

const router = express.Router();
router.use(requireAuth);

// Works out whether the user is the owner or the accepted claimant. Anyone else gets 403.
const loadParty = asyncHandler(async (req, res, next) => {
  const userId = req.session.userId;
  const claimantId = await findAcceptedClaimant(req.listing.listing_id);

  if (userId === req.listing.user_id) {
    req.otherPartyId = claimantId;
  } else if (userId === claimantId) {
    req.otherPartyId = req.listing.user_id;
  } else {
    return res.status(403).json({ message: 'You are not part of this handover' });
  }
  req.parties = [req.listing.user_id, claimantId].filter(Boolean);
  next();
});

async function nameOf(userId) {
  const { rows } = await db.query('SELECT full_name FROM users WHERE user_id = $1', [userId]);
  return rows[0] ? rows[0].full_name : 'Someone';
}

async function respond(req, res, message) {
  const row = await fetchListing(req.listing.listing_id);
  res.json({ message, listing: await buildListingDetail(row, req.session.userId) });
}

// Locks the listing so two people pressing a button at the same moment are handled one at a time.
const lockListing = (client, listingId) =>
  client.query(
    'SELECT status, recovery_initiated_by FROM listings WHERE listing_id = $1 AND deleted_at IS NULL FOR UPDATE',
    [listingId]
  );

// ------------------------------------------------------------ initiate
router.put('/:id/recover/initiate', loadListing, loadParty, asyncHandler(async (req, res) => {
  const listing = req.listing;
  const userId = req.session.userId;

  const result = await withTransaction(async (client) => {
    const locked = await lockListing(client, listing.listing_id);
    if (!locked.rows[0] || locked.rows[0].status !== STATUS.CLAIMED) {
      return { abort: true, status: 409, body: { message: 'This listing is not ready for a handover' } };
    }
    await client.query(
      `UPDATE listings SET status = 'Pending Recovery Confirmation', recovery_initiated_by = $2 WHERE listing_id = $1`,
      [listing.listing_id, userId]
    );
    return { ok: true };
  });
  if (result.abort) return res.status(result.status).json(result.body);

  await notifyAndEmail(req.otherPartyId, {
    type: 'recovery_requested',
    headline: 'Please confirm the handover',
    message: `${await nameOf(userId)} says "${listing.title}" was handed over. Please confirm that it happened.`,
    link: `/listings/${listing.listing_id}`,
  });
  await respond(req, res, 'Handover reported. Waiting for the other person to confirm.');
}));

// ------------------------------------------------------------ confirm
router.put('/:id/recover/confirm', loadListing, loadParty, asyncHandler(async (req, res) => {
  const listing = req.listing;
  const userId = req.session.userId;

  const result = await withTransaction(async (client) => {
    const locked = await lockListing(client, listing.listing_id);
    const current = locked.rows[0];
    if (!current || current.status !== STATUS.PENDING_RECOVERY) {
      return { abort: true, status: 409, body: { message: 'Listing has no pending recovery to confirm' } };
    }
    // The person who started the handover cannot also confirm it.
    if (current.recovery_initiated_by === userId) {
      return { abort: true, status: 403, body: { message: 'Only the other person can confirm this handover' } };
    }
    await client.query(
      `UPDATE listings SET status = 'Recovered', recovery_confirmed_by = $2, recovery_confirmed_at = now()
        WHERE listing_id = $1`,
      [listing.listing_id, userId]
    );
    return { ok: true };
  });
  if (result.abort) return res.status(result.status).json(result.body);

  for (const partyId of req.parties) {
    await notifyAndEmail(partyId, {
      type: 'recovered',
      headline: 'Item recovered',
      message: `"${listing.title}" is now marked as recovered. Thank you for using Mila?.`,
      link: `/listings/${listing.listing_id}`,
    });
  }
  await respond(req, res, 'Handover confirmed. The listing is now Recovered.');
}));

// ------------------------------------------------------------ decline
router.put('/:id/recover/decline', loadListing, loadParty, asyncHandler(async (req, res) => {
  const listing = req.listing;
  const userId = req.session.userId;

  const result = await withTransaction(async (client) => {
    const locked = await lockListing(client, listing.listing_id);
    const current = locked.rows[0];
    if (!current || current.status !== STATUS.PENDING_RECOVERY) {
      return { abort: true, status: 409, body: { message: 'Listing has no pending recovery to decline' } };
    }
    if (current.recovery_initiated_by === userId) {
      return { abort: true, status: 403, body: { message: 'Only the other person can decline this handover' } };
    }
    await client.query(
      `UPDATE listings SET status = 'Claimed', recovery_initiated_by = NULL WHERE listing_id = $1`,
      [listing.listing_id]
    );
    return { initiatedBy: current.recovery_initiated_by };
  });
  if (result.abort) return res.status(result.status).json(result.body);

  if (result.initiatedBy) {
    await notifyAndEmail(result.initiatedBy, {
      type: 'recovery_declined',
      headline: 'Handover not confirmed',
      message: `${await nameOf(userId)} did not confirm the handover of "${listing.title}". It is marked Claimed again.`,
      link: `/listings/${listing.listing_id}`,
    });
  }
  await respond(req, res, 'Handover declined. The listing is Claimed again.');
}));

module.exports = router;
