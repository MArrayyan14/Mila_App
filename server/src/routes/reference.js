// Dropdown data for the listing form (API Reference section 5).
//   GET /categories    GET /locations
// Only active entries are returned; retired ones stay on old listings but cannot be chosen again.
const express = require('express');

const db = require('../db');
const requireAuth = require('../middleware/requireAuth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// "Other" is always listed last.
router.get('/categories', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT category_id, name FROM categories
      WHERE is_active = TRUE
      ORDER BY (name = 'Other'), category_id`
  );
  res.json(rows.map((r) => ({ categoryId: r.category_id, name: r.name })));
}));

router.get('/locations', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT location_id, name FROM locations
      WHERE is_active = TRUE
      ORDER BY (name = 'Other'), location_id`
  );
  res.json(rows.map((r) => ({ locationId: r.location_id, name: r.name })));
}));

module.exports = router;
