// Account endpoints for the logged-in user (API Reference section 3).
//   GET /users/me     PUT /users/me     PUT /users/me/password
//   GET /users/me/listings   (the user's own listings, optional ?status=)
//   GET /users/me/claims     (the claims the user submitted, with the owner's contact once accepted)
const express = require('express');
const bcrypt = require('bcryptjs');

const db = require('../db');
const requireAuth = require('../middleware/requireAuth');
const asyncHandler = require('../utils/asyncHandler');
const {
  validatePasswordPair,
  isValidContactNumber,
  isHttpsUrl,
} = require('../utils/validators');
const { LISTING_SELECT, toListing } = require('../utils/listingQueries');
const { LISTING_STATUSES } = require('../utils/listingStatus');
const { toMyClaim } = require('../utils/claimSerializer');

const router = express.Router();
router.use(requireAuth);

const promisify = (fn) => new Promise((resolve, reject) => fn((err) => (err ? reject(err) : resolve())));

// Shapes a database row the way the API Reference shows it.
// listingCount / claimCount feed the "My Listings" and "My Claims" counters on the profile.
function toProfile(row) {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    universityEmail: row.university_email,
    role: row.role,
    contactNumber: row.contact_number,
    profilePicture: row.profile_picture_url,
    listingCount: Number(row.listing_count || 0),
    claimCount: Number(row.claim_count || 0),
  };
}

async function loadProfile(userId) {
  const { rows } = await db.query(
    `SELECT u.*,
            (SELECT count(*) FROM listings l WHERE l.user_id = u.user_id AND l.deleted_at IS NULL) AS listing_count,
            (SELECT count(*) FROM claims c WHERE c.claimant_id = u.user_id) AS claim_count
       FROM users u WHERE u.user_id = $1`,
    [userId]
  );
  return rows[0];
}

// ------------------------------------------------------------ GET /users/me
router.get('/me', asyncHandler(async (req, res) => {
  const row = await loadProfile(req.session.userId);
  if (!row) {
    // The account no longer exists, so end the stale session.
    await promisify((done) => req.session.destroy(done));
    return res.status(401).json({ message: 'Authentication required' });
  }
  res.json(toProfile(row));
}));

// ------------------------------------------------------------ PUT /users/me
router.put('/me', asyncHandler(async (req, res) => {
  const { fullName, contactNumber, profilePicture } = req.body || {};
  const errors = {};

  if (typeof fullName !== 'string' || !fullName.trim()) {
    errors.fullName = 'Full name is required';
  } else if (fullName.trim().length > 100) {
    errors.fullName = 'Full name must be 100 characters or fewer';
  }

  const contact = typeof contactNumber === 'string' ? contactNumber.trim() : '';
  if (contact && !isValidContactNumber(contact)) {
    errors.contactNumber = 'Enter a valid phone number (digits, +, -, spaces)';
  }

  const picture = typeof profilePicture === 'string' ? profilePicture.trim() : '';
  if (picture && !isHttpsUrl(picture)) {
    errors.profilePicture = 'Profile picture must be a secure (https) image link';
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid input', errors });
  }

  // The university email is read-only, so it is never updated here.
  await db.query(
    `UPDATE users SET full_name = $1, contact_number = $2, profile_picture_url = $3
      WHERE user_id = $4`,
    [fullName.trim(), contact || null, picture || null, req.session.userId]
  );

  const row = await loadProfile(req.session.userId);
  res.json(toProfile(row));
}));

// --------------------------------------------------- PUT /users/me/password
router.put('/me/password', asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};

  if (typeof currentPassword !== 'string' || !currentPassword) {
    return res.status(400).json({ message: 'Invalid input', errors: { currentPassword: 'Current password is required' } });
  }
  const errors = validatePasswordPair(newPassword, confirmPassword, 'newPassword');
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid input', errors });
  }

  const { rows } = await db.query('SELECT password_hash FROM users WHERE user_id = $1', [req.session.userId]);
  if (!rows[0]) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  // Re-check the current password on the server before accepting the change.
  const matches = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!matches) {
    return res.status(401).json({ message: 'Current password is incorrect' });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ message: 'Invalid input', errors: { newPassword: 'New password must be different from the current one' } });
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await db.query('UPDATE users SET password_hash = $1 WHERE user_id = $2', [newHash, req.session.userId]);
  res.json({ message: 'Password changed' });
}));

// ------------------------------------------------- GET /users/me/listings
// Every listing the user created, newest first, including Recovered, Expired and Archived ones.
// Add ?status=Active (or any other status) to see only that status.
router.get('/me/listings', asyncHandler(async (req, res) => {
  const { status } = req.query;
  if (status !== undefined && (typeof status !== 'string' || !LISTING_STATUSES.includes(status))) {
    return res.status(400).json({ message: 'Invalid status value' });
  }

  const params = [req.session.userId];
  let where = 'WHERE l.user_id = $1 AND l.deleted_at IS NULL';
  if (status) {
    params.push(status);
    where += ' AND l.status = $2';
  }

  const { rows } = await db.query(`${LISTING_SELECT} ${where} ORDER BY l.created_at DESC`, params);
  res.json(rows.map((row) => toListing(row, req.session.userId)));
}));

// ------------------------------------------------------ GET /users/me/claims
// Newest first, every status. The owner's phone number and email are only included on an
// Accepted claim (see utils/claimSerializer.js).
router.get('/me/claims', asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT c.*, l.title, l.type, l.status AS listing_status, l.image_url, l.deleted_at,
            o.full_name AS owner_name, o.contact_number AS owner_contact_number, o.university_email AS owner_email
       FROM claims c
       JOIN listings l ON l.listing_id = c.listing_id
       JOIN users o    ON o.user_id = l.user_id
      WHERE c.claimant_id = $1
      ORDER BY c.created_at DESC, c.claim_id DESC`,
    [req.session.userId]
  );
  res.json(rows.map(toMyClaim));
}));

module.exports = router;
