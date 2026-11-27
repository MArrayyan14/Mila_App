// Shared SQL and response shape for listings (used by the listing, user and admin routes).
const db = require('../db');

// Listing + category name + location name + owner name in one query.
const LISTING_SELECT = `
  SELECT l.*, c.name AS category_name, loc.name AS location_name, u.full_name AS owner_name
    FROM listings l
    JOIN categories c   ON c.category_id = l.category_id
    JOIN locations loc  ON loc.location_id = l.location_id
    JOIN users u        ON u.user_id = l.user_id`;

// Loads one listing, or undefined if it does not exist or was deleted.
async function fetchListing(listingId) {
  const { rows } = await db.query(
    `${LISTING_SELECT} WHERE l.listing_id = $1 AND l.deleted_at IS NULL`,
    [listingId]
  );
  return rows[0];
}

// The JSON shape the React app receives. isOwner tells the page which buttons to show.
function toListing(row, viewerId) {
  return {
    listingId: row.listing_id,
    type: row.type,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    locationId: row.location_id,
    locationName: row.location_name,
    otherLocationText: row.other_location_text,
    dateTime: new Date(row.item_date_time).toISOString(),
    imageUrl: row.image_url,
    status: row.status,
    ownerId: row.user_id,
    ownerName: row.owner_name,
    createdAt: new Date(row.created_at).toISOString(),
    isOwner: row.user_id === viewerId,
  };
}

module.exports = { LISTING_SELECT, fetchListing, toListing };
