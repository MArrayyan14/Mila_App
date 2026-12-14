// Listing endpoints (API Reference section 4).
//   GET    /listings               Browse: search, filters, sort, pagination (US-3.1 to US-3.5)
//   POST   /listings               create (US-2.1)
//   GET    /listings/:id           view (US-2.3)
//   PUT    /listings/:id           edit, owner only (US-2.4)
//   DELETE /listings/:id           soft delete, owner only (US-2.4)
//   PUT    /listings/:id/renew     Expired -> Active, owner only (US-2.8)
//   PUT    /listings/:id/archive   Expired -> Archived, owner only (US-2.8)
//   POST   /listings/:id/flag      report a listing to the admins (US-5.5)
const express = require('express');

const db = require('../db');
const requireAuth = require('../middleware/requireAuth');
const { loadListing, requireOwner } = require('../middleware/listingAccess');
const asyncHandler = require('../utils/asyncHandler');
const { fetchListing, toListing } = require('../utils/listingQueries');
const { validateListingInput, readReferenceIds } = require('../utils/listingValidators');
const { STATUS, canTransition, isPublicStatus } = require('../utils/listingStatus');
const { parseBrowseQuery, buildBrowseSql, PAGE_SIZE } = require('../utils/listingSearch');
const { isAdmin } = require('../utils/roles');

const router = express.Router();
router.use(requireAuth);

// Loads the category and location rows named in the request body.
async function loadReferences(body) {
  const { categoryId, locationId } = readReferenceIds(body);
  const category = categoryId
    ? (await db.query('SELECT * FROM categories WHERE category_id = $1', [categoryId])).rows[0]
    : undefined;
  const location = locationId
    ? (await db.query('SELECT * FROM locations WHERE location_id = $1', [locationId])).rows[0]
    : undefined;
  return { category, location };
}

// Is this logged-in user allowed to open this listing? Owners and admins always can.
// Everyone else only sees listings with a public status (Active, Pending Claim, Expired).
// Sprint 4 will also let the accepted claimant open a Claimed listing.
async function canView(listing, session) {
  if (listing.user_id === session.userId) return true;
  if (isPublicStatus(listing.status)) return true;
  return isAdmin(session.userId);
}

// ------------------------------------------------------------ browse
// Returns one page (12 listings) with the total, so the page can draw numbered pagination.
// Status rules: default Active; All = every status except Recovered and Archived;
// Recovered is for admins only (403 for everyone else); Archived is never listed.
router.get('/', asyncHandler(async (req, res) => {
  const admin = await isAdmin(req.session.userId);
  const { errors, forbidden, params } = parseBrowseQuery(req.query, { isAdmin: admin });

  if (forbidden) {
    return res.status(403).json({ message: 'Only administrators can view Recovered listings' });
  }
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid filter parameters', errors });
  }

  const sql = buildBrowseSql(params);
  const [list, count] = await Promise.all([
    db.query(sql.listSql, sql.listValues),
    db.query(sql.countSql, sql.countValues),
  ]);

  const totalResults = count.rows[0].total;
  res.json({
    items: list.rows.map((row) => toListing(row, req.session.userId)),
    page: params.page,
    totalPages: Math.ceil(totalResults / PAGE_SIZE),
    totalResults,
  });
}));

// ------------------------------------------------------------ create
router.post('/', asyncHandler(async (req, res) => {
  const refs = await loadReferences(req.body);
  const { errors, values } = validateListingInput(req.body, refs);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid listing data', errors });
  }

  const inserted = await db.query(
    `INSERT INTO listings
       (user_id, category_id, location_id, other_location_text, type, title, description, item_date_time, image_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING listing_id`,
    [
      req.session.userId, values.categoryId, values.locationId, values.otherLocationText,
      values.type, values.title, values.description, values.itemDateTime, values.imageUrl,
    ]
  );

  const listing = await fetchListing(inserted.rows[0].listing_id);
  res.status(201).json(toListing(listing, req.session.userId));
}));

// -------------------------------------------------------------- view
router.get('/:id', loadListing, asyncHandler(async (req, res) => {
  if (!(await canView(req.listing, req.session))) {
    return res.status(404).json({ message: 'Listing not found' });
  }
  res.json(toListing(req.listing, req.session.userId));
}));

// -------------------------------------------------------------- edit
router.put('/:id', loadListing, requireOwner, asyncHandler(async (req, res) => {
  const refs = await loadReferences(req.body);
  const { errors, values } = validateListingInput(req.body, { ...refs, existing: req.listing });
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid listing data', errors });
  }

  await db.query(
    `UPDATE listings
        SET category_id = $1, location_id = $2, other_location_text = $3,
            title = $4, description = $5, item_date_time = $6, image_url = $7
      WHERE listing_id = $8`,
    [
      values.categoryId, values.locationId, values.otherLocationText,
      values.title, values.description, values.itemDateTime, values.imageUrl,
      req.listing.listing_id,
    ]
  );

  const listing = await fetchListing(req.listing.listing_id);
  res.json(toListing(listing, req.session.userId));
}));

// -------------------------------------------------------------- report
// Any logged-in user can report someone else's listing. Admins review it in the Flagged queue.
router.post('/:id/flag', loadListing, asyncHandler(async (req, res) => {
  if (req.listing.user_id === req.session.userId) {
    return res.status(403).json({ message: 'You cannot report your own listing' });
  }
  if (!(await canView(req.listing, req.session))) {
    return res.status(404).json({ message: 'Listing not found' });
  }

  const reason = typeof (req.body || {}).reason === 'string' ? req.body.reason.trim() : '';
  if (!reason) {
    return res.status(400).json({ message: 'Invalid report', errors: { reason: 'Tell us what is wrong with this listing' } });
  }
  if (reason.length > 300) {
    return res.status(400).json({ message: 'Invalid report', errors: { reason: 'Reason must be 300 characters or fewer' } });
  }

  try {
    await db.query(
      'INSERT INTO flags (listing_id, reporter_id, reason) VALUES ($1, $2, $3)',
      [req.listing.listing_id, req.session.userId, reason]
    );
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'You have already reported this listing' });
    }
    throw err;
  }
  res.status(201).json({ message: 'Thank you. An administrator will review this listing.' });
}));

// ------------------------------------------------------------ delete
router.delete('/:id', loadListing, requireOwner, asyncHandler(async (req, res) => {
  // Soft delete: the row stays for history but disappears from every screen.
  await db.query('UPDATE listings SET deleted_at = now() WHERE listing_id = $1', [req.listing.listing_id]);
  res.json({ message: 'Listing deleted' });
}));

// ------------------------------------------------- renew and archive
// The WHERE status = 'Expired' check makes the change safe even if two requests arrive together.
async function changeExpiredListing(req, res, { to, setRenewedAt, doneMessage }) {
  if (req.listing.status !== STATUS.EXPIRED || !canTransition(STATUS.EXPIRED, to)) {
    return res.status(409).json({ message: 'Listing is not expired' });
  }

  const result = await db.query(
    `UPDATE listings
        SET status = $1${setRenewedAt ? ', renewed_at = now()' : ''}
      WHERE listing_id = $2 AND status = 'Expired'`,
    [to, req.listing.listing_id]
  );
  if (result.rowCount === 0) {
    return res.status(409).json({ message: 'Listing is not expired' });
  }

  const listing = await fetchListing(req.listing.listing_id);
  res.json({ message: doneMessage, listing: toListing(listing, req.session.userId) });
}

router.put('/:id/renew', loadListing, requireOwner, asyncHandler((req, res) =>
  changeExpiredListing(req, res, { to: STATUS.ACTIVE, setRenewedAt: true, doneMessage: 'Listing renewed' })
));

router.put('/:id/archive', loadListing, requireOwner, asyncHandler((req, res) =>
  changeExpiredListing(req, res, { to: STATUS.ARCHIVED, setRenewedAt: false, doneMessage: 'Listing archived' })
));

module.exports = router;
