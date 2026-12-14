// T-5.4: moderation tools for admins (Milestone 2 / the proposal: "managing inappropriate
// content or user activity").
//   GET /admin/flagged                    open reports, oldest first
//   PUT /admin/flags/:id/dismiss          the report was not valid
//   PUT /admin/listings/:id/remove        remove a listing (also resolves its reports)
//   GET /admin/users?search=&page=        find users
//   PUT /admin/users/:id/suspend          block login and end their sessions
//   PUT /admin/users/:id/reactivate
const express = require('express');

const db = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const { toListing } = require('../utils/listingQueries');
const { notify } = require('../services/notifier');

const router = express.Router();
const USERS_PAGE_SIZE = 20;

const numericId = (value) => (/^\d+$/.test(value) ? Number(value) : null);

const toAdminUser = (row) => ({
  userId: row.user_id,
  fullName: row.full_name,
  universityEmail: row.university_email,
  role: row.role,
  isVerified: row.is_verified,
  isSuspended: row.is_suspended,
  createdAt: new Date(row.created_at).toISOString(),
});

// ------------------------------------------------------------ flagged queue
router.get('/flagged', asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT f.flag_id, f.reason, f.created_at AS flagged_at, ru.full_name AS reporter_name,
            l.*, c.name AS category_name, loc.name AS location_name, u.full_name AS owner_name
       FROM flags f
       JOIN listings l    ON l.listing_id = f.listing_id
       JOIN categories c  ON c.category_id = l.category_id
       JOIN locations loc ON loc.location_id = l.location_id
       JOIN users u       ON u.user_id = l.user_id
       JOIN users ru      ON ru.user_id = f.reporter_id
      WHERE f.status = 'Open' AND l.deleted_at IS NULL
      ORDER BY f.created_at ASC, f.flag_id ASC`
  );
  res.json(rows.map((row) => ({
    flagId: row.flag_id,
    reason: row.reason,
    flaggedAt: new Date(row.flagged_at).toISOString(),
    reporterName: row.reporter_name,
    listing: toListing(row, req.session.userId),
  })));
}));

router.put('/flags/:id/dismiss', asyncHandler(async (req, res) => {
  const id = numericId(req.params.id);
  if (id === null) return res.status(404).json({ message: 'Report not found' });

  const { rowCount } = await db.query(
    `UPDATE flags SET status = 'Dismissed', resolved_by = $2, resolved_at = now()
      WHERE flag_id = $1 AND status = 'Open'`,
    [id, req.session.userId]
  );
  if (rowCount === 0) {
    const exists = await db.query('SELECT 1 FROM flags WHERE flag_id = $1', [id]);
    return exists.rowCount === 0
      ? res.status(404).json({ message: 'Report not found' })
      : res.status(409).json({ message: 'This report was already handled' });
  }
  res.json({ message: 'Report dismissed' });
}));

// ------------------------------------------------------------ remove a listing
router.put('/listings/:id/remove', asyncHandler(async (req, res) => {
  const id = numericId(req.params.id);
  if (id === null) return res.status(404).json({ message: 'Listing not found' });

  // Same soft delete the owner uses, so the listing disappears from every screen.
  const { rows } = await db.query(
    `UPDATE listings SET deleted_at = now()
      WHERE listing_id = $1 AND deleted_at IS NULL
      RETURNING listing_id, user_id, title`,
    [id]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Listing not found' });

  await db.query(
    `UPDATE flags SET status = 'Removed', resolved_by = $2, resolved_at = now()
      WHERE listing_id = $1 AND status = 'Open'`,
    [id, req.session.userId]
  );
  await notify(rows[0].user_id, {
    type: 'listing_removed',
    message: `An administrator removed your listing "${rows[0].title}" because it broke the rules.`,
  });
  res.json({ message: 'Listing removed' });
}));

// ------------------------------------------------------------ users
router.get('/users', asyncHandler(async (req, res) => {
  const { search, page } = req.query;
  if ((search !== undefined && typeof search !== 'string') || (page !== undefined && typeof page !== 'string')) {
    return res.status(400).json({ message: 'Invalid filter parameters' });
  }
  const pageNumber = page === undefined ? 1 : /^\d+$/.test(page) && Number(page) >= 1 ? Number(page) : null;
  if (pageNumber === null) {
    return res.status(400).json({ message: 'Invalid filter parameters', errors: { page: 'Page must be a whole number, 1 or more' } });
  }

  const values = [];
  let where = '';
  const term = (search || '').trim();
  if (term) {
    values.push(`%${term.replace(/[\\%_]/g, '\\$&')}%`);
    where = 'WHERE full_name ILIKE $1 OR university_email ILIKE $1';
  }

  const count = await db.query(`SELECT count(*)::int AS total FROM users ${where}`, values);
  const list = await db.query(
    `SELECT user_id, full_name, university_email, role, is_verified, is_suspended, created_at
       FROM users ${where}
      ORDER BY created_at DESC, user_id DESC
      LIMIT ${USERS_PAGE_SIZE} OFFSET ${(pageNumber - 1) * USERS_PAGE_SIZE}`,
    values
  );

  const totalResults = count.rows[0].total;
  res.json({
    items: list.rows.map(toAdminUser),
    page: pageNumber,
    totalPages: Math.ceil(totalResults / USERS_PAGE_SIZE),
    totalResults,
  });
}));

async function setSuspended(req, res, suspended) {
  const id = numericId(req.params.id);
  if (id === null) return res.status(404).json({ message: 'User not found' });
  if (id === req.session.userId) {
    return res.status(400).json({ message: 'You cannot suspend your own account' });
  }

  const target = await db.query('SELECT role FROM users WHERE user_id = $1', [id]);
  if (!target.rows[0]) return res.status(404).json({ message: 'User not found' });
  if (target.rows[0].role === 'Admin') {
    return res.status(403).json({ message: 'Administrator accounts cannot be suspended' });
  }

  const { rows } = await db.query(
    `UPDATE users SET is_suspended = $2 WHERE user_id = $1
     RETURNING user_id, full_name, university_email, role, is_verified, is_suspended, created_at`,
    [id, suspended]
  );
  if (!rows[0]) return res.status(404).json({ message: 'User not found' });

  if (suspended) {
    // End any session the user still has open, so they are logged out straight away.
    try {
      await db.query(`DELETE FROM session WHERE (sess ->> 'userId')::int = $1`, [id]);
    } catch (err) {
      console.error('Could not end the suspended user\'s sessions:', err.message);
    }
  }
  res.json({ message: suspended ? 'User suspended' : 'User reactivated', user: toAdminUser(rows[0]) });
}

router.put('/users/:id/suspend', asyncHandler((req, res) => setSuspended(req, res, true)));
router.put('/users/:id/reactivate', asyncHandler((req, res) => setSuspended(req, res, false)));

module.exports = router;
