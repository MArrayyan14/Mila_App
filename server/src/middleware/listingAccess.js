// T-2.4: loads the listing named in the URL and checks who may touch it.
//   loadListing  -> 404 if the id is not a number, the listing does not exist, or it was deleted
//   requireOwner -> 403 unless the logged-in user created the listing
const asyncHandler = require('../utils/asyncHandler');
const { fetchListing } = require('../utils/listingQueries');

const loadListing = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({ message: 'Listing not found' });
  }
  const listing = await fetchListing(Number(id));
  if (!listing) {
    return res.status(404).json({ message: 'Listing not found' });
  }
  req.listing = listing;
  next();
});

function requireOwner(req, res, next) {
  if (req.listing.user_id !== req.session.userId) {
    return res.status(403).json({ message: 'Only the listing owner can do this' });
  }
  next();
}

module.exports = { loadListing, requireOwner };
