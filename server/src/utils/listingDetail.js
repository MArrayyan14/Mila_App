// Shared by the listing, claim and recovery routes.
//   canViewListing    who may open a listing page
//   findAcceptedClaimant  the person whose claim was accepted (the other party in a recovery)
//   buildListingDetail    the listing JSON plus what the detail page needs about claims and recovery
const db = require('../db');
const { toListing } = require('./listingQueries');
const { isPublicStatus, STATUS } = require('./listingStatus');
const { isAdmin } = require('./roles');

async function findAcceptedClaimant(listingId) {
  const { rows } = await db.query(
    `SELECT claimant_id FROM claims WHERE listing_id = $1 AND status = 'Accepted' LIMIT 1`,
    [listingId]
  );
  return rows[0] ? rows[0].claimant_id : null;
}

// Owners and admins can open any listing. Everyone else can open Active, Pending Claim, Expired,
// Claimed and Pending Recovery listings. A Recovered listing is also open to the person whose claim
// was accepted. Archived listings are only for the owner and admins.
async function canViewListing(listing, session) {
  if (listing.user_id === session.userId) return true;
  if (isPublicStatus(listing.status)) return true;
  if (listing.status === STATUS.RECOVERED && (await findAcceptedClaimant(listing.listing_id)) === session.userId) {
    return true;
  }
  return isAdmin(session.userId);
}

async function buildListingDetail(row, viewerId) {
  const base = toListing(row, viewerId);
  const acceptedClaimantId = await findAcceptedClaimant(row.listing_id);

  const mine = await db.query(
    `SELECT claim_id, status FROM claims
      WHERE listing_id = $1 AND claimant_id = $2
      ORDER BY created_at DESC, claim_id DESC LIMIT 1`,
    [row.listing_id, viewerId]
  );

  let pendingClaims = null;
  if (base.isOwner) {
    const counted = await db.query(
      `SELECT count(*)::int AS total FROM claims WHERE listing_id = $1 AND status = 'Pending'`,
      [row.listing_id]
    );
    pendingClaims = counted.rows[0].total;
  }

  let recoveryRole = null; // 'owner' or 'claimant' when this person is part of the handover
  if (base.isOwner) recoveryRole = 'owner';
  else if (acceptedClaimantId === viewerId) recoveryRole = 'claimant';

  return {
    ...base,
    pendingClaims,
    myClaim: mine.rows[0] ? { claimId: mine.rows[0].claim_id, status: mine.rows[0].status } : null,
    recoveryRole,
    recoveryInitiatedByMe: row.recovery_initiated_by === viewerId,
  };
}

module.exports = { canViewListing, findAcceptedClaimant, buildListingDetail };
