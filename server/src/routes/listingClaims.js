// Claims and "I found this" responses on one listing (API Reference section 7).
//   POST /listings/:id/claims          submit a claim on a Found listing (US-4.1)
//   GET  /listings/:id/claims          the owner's list of claims, oldest first (US-4.2)
//   POST /listings/:id/found-response  tell the owner of a Lost listing you found it (US-4.9)
//   GET  /listings/:id/responses       the owner reads those responses (US-4.9)
// Accepting, rejecting and withdrawing a claim are in claims.js.
const express = require('express');

const db = require('../db');
const requireAuth = require('../middleware/requireAuth');
const { loadListing, requireOwner } = require('../middleware/listingAccess');
const asyncHandler = require('../utils/asyncHandler');
const { withTransaction } = require('../utils/transaction');
const { toOwnerClaim } = require('../utils/claimSerializer');
const { validateClaimInput, validateFoundResponse } = require('../utils/claimValidators');
const { canViewListing } = require('../utils/listingDetail');
const { STATUS } = require('../utils/listingStatus');
const { notifyAndEmail } = require('../services/notifier');

const router = express.Router();
router.use(requireAuth);

async function nameOf(userId) {
  const { rows } = await db.query('SELECT full_name FROM users WHERE user_id = $1', [userId]);
  return rows[0] ? rows[0].full_name : 'Someone';
}

// ------------------------------------------------------------ submit a claim
router.post('/:id/claims', loadListing, asyncHandler(async (req, res) => {
  const listing = req.listing;
  const userId = req.session.userId;

  if (listing.user_id === userId) {
    return res.status(403).json({ message: 'You cannot claim your own listing' });
  }
  if (!(await canViewListing(listing, req.session))) {
    return res.status(404).json({ message: 'Listing not found' });
  }

  const { errors, values } = validateClaimInput(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid claim', errors });
  }

  let result;
  try {
    result = await withTransaction(async (client) => {
      // Lock the listing so two claims (or an accept) at the same moment are handled one at a time.
      const locked = await client.query(
        'SELECT status, type FROM listings WHERE listing_id = $1 AND deleted_at IS NULL FOR UPDATE',
        [listing.listing_id]
      );
      const current = locked.rows[0];
      if (!current) return { abort: true, status: 404, body: { message: 'Listing not found' } };

      if (current.type !== 'Found' || ![STATUS.ACTIVE, STATUS.PENDING_CLAIM].includes(current.status)) {
        return { abort: true, status: 409, body: { message: 'Listing is not available for claims' } };
      }

      const duplicate = await client.query(
        `SELECT 1 FROM claims WHERE listing_id = $1 AND claimant_id = $2 AND status = 'Pending'`,
        [listing.listing_id, userId]
      );
      if (duplicate.rowCount > 0) {
        return { abort: true, status: 409, body: { message: 'You already have a pending claim on this listing' } };
      }

      const inserted = await client.query(
        `INSERT INTO claims (listing_id, claimant_id, proof_of_ownership, supporting_photo_url, preferred_contact)
         VALUES ($1, $2, $3, $4, $5) RETURNING claim_id`,
        [listing.listing_id, userId, values.proofOfOwnership, values.supportingPhoto, values.preferredContact]
      );
      if (current.status === STATUS.ACTIVE) {
        await client.query(`UPDATE listings SET status = 'Pending Claim' WHERE listing_id = $1`, [listing.listing_id]);
      }
      return { claimId: inserted.rows[0].claim_id };
    });
  } catch (err) {
    // The database also refuses a second pending claim, in case two requests arrive together.
    if (err.code === '23505') {
      return res.status(409).json({ message: 'You already have a pending claim on this listing' });
    }
    throw err;
  }
  if (result.abort) return res.status(result.status).json(result.body);

  await notifyAndEmail(listing.user_id, {
    type: 'claim_received',
    headline: 'Someone claimed your listing',
    message: `${await nameOf(userId)} submitted a claim on "${listing.title}". Open the listing to review it.`,
    link: `/listings/${listing.listing_id}`,
  });
  res.status(201).json({ message: 'Claim submitted', claimId: result.claimId, status: 'Pending' });
}));

// ------------------------------------------------------------ owner reads the claims
router.get('/:id/claims', loadListing, requireOwner, asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT c.*, u.full_name AS claimant_name
       FROM claims c JOIN users u ON u.user_id = c.claimant_id
      WHERE c.listing_id = $1
      ORDER BY c.created_at ASC, c.claim_id ASC`,
    [req.listing.listing_id]
  );
  res.json(rows.map(toOwnerClaim));
}));

// ------------------------------------------------------------ "I found this"
router.post('/:id/found-response', loadListing, asyncHandler(async (req, res) => {
  const listing = req.listing;
  const userId = req.session.userId;

  if (listing.user_id === userId) {
    return res.status(403).json({ message: 'You cannot respond to your own listing' });
  }
  if (listing.type !== 'Lost' || listing.status !== STATUS.ACTIVE) {
    return res.status(409).json({ message: 'This listing is not accepting responses' });
  }

  const { errors, values } = validateFoundResponse(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid response', errors });
  }

  try {
    await db.query(
      `INSERT INTO found_responses (listing_id, responder_id, message, preferred_contact)
       VALUES ($1, $2, $3, $4)`,
      [listing.listing_id, userId, values.message, values.preferredContact]
    );
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'You have already sent a response for this listing' });
    }
    throw err;
  }

  await notifyAndEmail(listing.user_id, {
    type: 'found_response',
    headline: 'Someone says they found your item',
    message: `${await nameOf(userId)} says they found "${listing.title}". Open the listing to read their message.`,
    link: `/listings/${listing.listing_id}`,
  });
  res.status(201).json({ message: 'Thank you. The owner has been told.' });
}));

router.get('/:id/responses', loadListing, requireOwner, asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT r.*, u.full_name AS responder_name
       FROM found_responses r JOIN users u ON u.user_id = r.responder_id
      WHERE r.listing_id = $1
      ORDER BY r.created_at DESC, r.response_id DESC`,
    [req.listing.listing_id]
  );
  res.json(rows.map((r) => ({
    responseId: r.response_id,
    responderName: r.responder_name,
    message: r.message,
    preferredContact: r.preferred_contact,
    createdAt: new Date(r.created_at).toISOString(),
  })));
}));

module.exports = router;
