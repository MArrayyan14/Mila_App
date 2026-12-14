// US-2.6: the listing status lifecycle in one place (Milestone 2, section 4.2.4 and the API Reference).
//
//   Active -> Pending Claim -> Claimed -> Pending Recovery Confirmation -> Recovered
//   Active -> Expired (no claims for 60 days) -> Active (renew) or Archived
//
// Sprint 2 uses Expired/Active/Archived. The claim and recovery steps are used in Sprint 4,
// and they must also go through canTransition() so the lifecycle stays consistent.
const STATUS = {
  ACTIVE: 'Active',
  PENDING_CLAIM: 'Pending Claim',
  CLAIMED: 'Claimed',
  PENDING_RECOVERY: 'Pending Recovery Confirmation',
  RECOVERED: 'Recovered',
  EXPIRED: 'Expired',
  ARCHIVED: 'Archived',
};

const LISTING_STATUSES = Object.values(STATUS);

// From each status, the statuses it is allowed to move to.
const TRANSITIONS = {
  [STATUS.ACTIVE]: [STATUS.PENDING_CLAIM, STATUS.EXPIRED],
  [STATUS.PENDING_CLAIM]: [STATUS.ACTIVE, STATUS.CLAIMED],
  [STATUS.CLAIMED]: [STATUS.PENDING_RECOVERY],
  [STATUS.PENDING_RECOVERY]: [STATUS.RECOVERED, STATUS.CLAIMED],
  [STATUS.EXPIRED]: [STATUS.ACTIVE, STATUS.ARCHIVED],
  [STATUS.RECOVERED]: [],
  [STATUS.ARCHIVED]: [],
};

// Statuses that any logged-in user may open by link. Browse lists Active ones by default,
// and the status filter can also show the others below (a way to check whether an item was
// already claimed). Recovered and Archived listings are only visible to the owner and admins.
const PUBLIC_STATUSES = [
  STATUS.ACTIVE, STATUS.PENDING_CLAIM, STATUS.EXPIRED, STATUS.CLAIMED, STATUS.PENDING_RECOVERY,
];

function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

function isPublicStatus(status) {
  return PUBLIC_STATUSES.includes(status);
}

module.exports = { STATUS, LISTING_STATUSES, TRANSITIONS, PUBLIC_STATUSES, canTransition, isPublicStatus };
