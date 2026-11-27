// T-2.4: validation rules for creating and editing a listing (Milestone 2, section 4.2.1).
// This file does no database work: the route loads the category and location rows first
// and passes them in, so these rules are easy to test.
const { isHttpsUrl } = require('./validators');

const TITLE_MAX = 80;
const DESCRIPTION_MAX = 500;
const OTHER_LOCATION_MAX = 100;
const IMAGE_URL_MAX = 500;
const CLOCK_SKEW_MS = 60 * 1000; // allow 1 minute of difference between phone and server clocks

const positiveInt = (value) => {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Reads the ids from a request body so the route knows which rows to load.
function readReferenceIds(body) {
  const b = body || {};
  return { categoryId: positiveInt(b.categoryId), locationId: positiveInt(b.locationId) };
}

/**
 * @param body      the request body
 * @param refs      { category, location }  database rows (or undefined if not found)
 * @param existing  the current listing row when editing, otherwise undefined
 * @param now       current time (only changed in tests)
 * @returns { errors, values }  errors is {} when everything is valid
 */
function validateListingInput(body, { category, location, existing, now = new Date() } = {}) {
  const b = body || {};
  const errors = {};

  // Type: chosen once at creation and locked afterwards.
  let type;
  if (existing) {
    if (b.type !== undefined && b.type !== existing.type) {
      errors.type = 'The listing type cannot be changed';
    }
    type = existing.type;
  } else if (b.type === 'Lost' || b.type === 'Found') {
    type = b.type;
  } else {
    errors.type = 'Choose Lost or Found';
  }

  const title = typeof b.title === 'string' ? b.title.trim() : '';
  if (!title) errors.title = 'Enter a title';
  else if (title.length > TITLE_MAX) errors.title = `Title must be ${TITLE_MAX} characters or fewer`;

  const description = typeof b.description === 'string' ? b.description.trim() : '';
  if (!description) errors.description = 'Enter a description';
  else if (description.length > DESCRIPTION_MAX) {
    errors.description = `Description must be ${DESCRIPTION_MAX} characters or fewer`;
  }

  if (!category) {
    errors.categoryId = 'Choose a category';
  } else if (!category.is_active && !(existing && existing.category_id === category.category_id)) {
    errors.categoryId = 'This category is no longer available';
  }

  let otherLocationText = null;
  if (!location) {
    errors.locationId = 'Choose a location';
  } else {
    if (!location.is_active && !(existing && existing.location_id === location.location_id)) {
      errors.locationId = 'This location is no longer available';
    }
    if (location.name === 'Other') {
      const text = typeof b.otherLocationText === 'string' ? b.otherLocationText.trim() : '';
      if (!text) errors.otherLocationText = 'Describe the location';
      else if (text.length > OTHER_LOCATION_MAX) {
        errors.otherLocationText = `Location must be ${OTHER_LOCATION_MAX} characters or fewer`;
      } else {
        otherLocationText = text;
      }
    }
  }

  let itemDateTime = null;
  if (b.dateTime === undefined || b.dateTime === null || b.dateTime === '') {
    errors.dateTime = 'Choose the date the item was lost or found';
  } else {
    const parsed = new Date(b.dateTime);
    if (Number.isNaN(parsed.getTime())) {
      errors.dateTime = 'Enter a valid date and time';
    } else if (parsed.getTime() > now.getTime() + CLOCK_SKEW_MS) {
      errors.dateTime = 'The date and time cannot be in the future';
    } else {
      itemDateTime = parsed;
    }
  }

  // Image: optional. Missing key on an edit keeps the current image; "" or null removes it.
  let imageUrl = existing ? existing.image_url : null;
  if (Object.prototype.hasOwnProperty.call(b, 'imageUrl')) {
    if (b.imageUrl === null || b.imageUrl === '') {
      imageUrl = null;
    } else if (typeof b.imageUrl !== 'string' || !isHttpsUrl(b.imageUrl) || b.imageUrl.length > IMAGE_URL_MAX) {
      errors.imageUrl = 'The image must be a secure (https) link';
    } else {
      imageUrl = b.imageUrl;
    }
  }

  return {
    errors,
    values: {
      type,
      title,
      description,
      categoryId: category ? category.category_id : null,
      locationId: location ? location.location_id : null,
      otherLocationText,
      itemDateTime,
      imageUrl,
    },
  };
}

module.exports = { validateListingInput, readReferenceIds, TITLE_MAX, DESCRIPTION_MAX, OTHER_LOCATION_MAX };
