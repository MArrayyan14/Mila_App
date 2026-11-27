// T-5.1: administrator endpoints. Every route here needs the Admin role.
//   GET /admin/dashboard
// Category and location management is added in Sprint 3.
const express = require('express');

const db = require('../db');
const requireAdmin = require('../middleware/requireAdmin');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
router.use(requireAdmin);

router.get('/dashboard', asyncHandler(async (req, res) => {
  const counts = await db.query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'Active')::int        AS active,
            count(*) FILTER (WHERE status = 'Pending Claim')::int AS pending_claim,
            count(*) FILTER (WHERE status = 'Claimed')::int       AS claimed,
            count(*) FILTER (WHERE status = 'Recovered')::int     AS recovered
       FROM listings WHERE deleted_at IS NULL`
  );

  // Listings created per week for the last 8 weeks (weeks with none are simply absent).
  const weekly = await db.query(
    `SELECT to_char(date_trunc('week', created_at), 'YYYY-MM-DD') AS week,
            count(*)::int AS listings_created
       FROM listings
      WHERE deleted_at IS NULL
        AND created_at >= date_trunc('week', now()) - interval '7 weeks'
      GROUP BY 1 ORDER BY 1`
  );

  const c = counts.rows[0];
  res.json({
    totalListings: c.total,
    activeListings: c.active,
    pendingClaims: c.pending_claim,
    claimedListings: c.claimed,
    recoveredItems: c.recovered,
    flaggedItems: 0, // becomes real when listing reports are built (Sprint 3)
    weeklyActivity: weekly.rows.map((r) => ({ week: r.week, listingsCreated: r.listings_created })),
  });
}));

module.exports = router;
