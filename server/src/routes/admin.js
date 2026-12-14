// Administrator endpoints. Every route here needs the Admin role (T-5.1).
//   GET /admin/dashboard
//   /admin/categories, /admin/locations   see adminReference.js   (T-5.2)
//   /admin/flagged, /admin/flags, /admin/listings, /admin/users   see adminModeration.js   (T-5.4)
const express = require('express');

const db = require('../db');
const requireAdmin = require('../middleware/requireAdmin');
const asyncHandler = require('../utils/asyncHandler');
const { categoriesRouter, locationsRouter } = require('./adminReference');
const moderationRouter = require('./adminModeration');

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

  // Listings with at least one open report.
  const flagged = await db.query(
    `SELECT count(DISTINCT f.listing_id)::int AS total
       FROM flags f JOIN listings l ON l.listing_id = f.listing_id
      WHERE f.status = 'Open' AND l.deleted_at IS NULL`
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
    flaggedItems: flagged.rows[0].total,
    weeklyActivity: weekly.rows.map((r) => ({ week: r.week, listingsCreated: r.listings_created })),
  });
}));

router.use('/categories', categoriesRouter);
router.use('/locations', locationsRouter);
router.use('/', moderationRouter);

module.exports = router;
