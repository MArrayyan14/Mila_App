// Small helpers shared by the listing pages.

// "Library", or "Other: Gate 3" when the user typed their own location.
export const locationLabel = (listing) =>
  listing.locationName === 'Other' && listing.otherLocationText
    ? `Other: ${listing.otherLocationText}`
    : listing.locationName;

export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 500;
export const OTHER_LOCATION_MAX = 100;

// Status filter chips on the My Listings page.
export const STATUS_CHIPS = ['All', 'Active', 'Pending Claim', 'Claimed', 'Recovered', 'Expired'];
