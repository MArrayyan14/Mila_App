// T-3.2: turns the Browse page's query string into validated filters and then into SQL.
// Nothing here talks to the database, so the rules are easy to test.
//
//   GET /listings?search=wallet&type=Found&category=1,4&location=2&dateFrom=2026-11-01
//                &dateTo=2026-11-30&status=Active&sort=recent&page=1
//
// Different filters are combined with AND. Several values inside one filter
// (category=1,4) are combined with OR.
const { LISTING_STATUSES, STATUS } = require('./listingStatus');
const { LISTING_SELECT } = require('./listingQueries');

const PAGE_SIZE = 12;
const SORTS = ['recent', 'oldest', 'alphabetical'];
// Archived listings never appear in Browse, so they are not a valid filter value.
const BROWSE_STATUSES = LISTING_STATUSES.filter((s) => s !== STATUS.ARCHIVED);
const MAX_SEARCH_LENGTH = 100;
const MAX_IDS = 50;

function parseIdList(value, field, errors) {
  if (value === undefined || value === '') return [];
  if (typeof value !== 'string') {
    errors[field] = 'Use one comma-separated list, for example 1,4';
    return [];
  }
  const ids = value.split(',').map((part) => part.trim());
  if (ids.length > MAX_IDS || ids.some((id) => !/^\d+$/.test(id) || Number(id) < 1)) {
    errors[field] = 'Use a comma-separated list of ids, for example 1,4';
    return [];
  }
  return [...new Set(ids.map(Number))];
}

function parseDate(value, field, errors) {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    errors[field] = 'Use the format YYYY-MM-DD';
    return null;
  }
  const check = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== value) {
    errors[field] = 'That is not a real date';
    return null;
  }
  return value;
}

/**
 * @returns { errors, forbidden, params }
 *   errors    object of messages (empty when the query is fine) -> the route answers 400
 *   forbidden true when a non-admin asked for Recovered listings -> the route answers 403
 */
function parseBrowseQuery(query, { isAdmin = false } = {}) {
  const q = query || {};
  const errors = {};

  for (const key of Object.keys(q)) {
    if (Array.isArray(q[key])) errors[key] = 'Provide each filter only once';
  }

  let search = '';
  if (q.search !== undefined) {
    if (typeof q.search !== 'string') errors.search = 'Provide the search text once';
    else if (q.search.trim().length > MAX_SEARCH_LENGTH) errors.search = `Search must be ${MAX_SEARCH_LENGTH} characters or fewer`;
    else search = q.search.trim();
  }

  let type = null;
  if (q.type !== undefined && q.type !== '') {
    if (q.type === 'Lost' || q.type === 'Found') type = q.type;
    else if (!errors.type) errors.type = 'Type must be Lost or Found';
  }

  const categoryIds = parseIdList(q.category, 'category', errors);
  const locationIds = parseIdList(q.location, 'location', errors);
  const dateFrom = parseDate(q.dateFrom, 'dateFrom', errors);
  const dateTo = parseDate(q.dateTo, 'dateTo', errors);
  if (dateFrom && dateTo && dateFrom > dateTo) {
    errors.dateTo = 'The end date must be on or after the start date';
  }

  let status = STATUS.ACTIVE;
  let forbidden = false;
  if (q.status !== undefined && q.status !== '') {
    if (q.status === 'All' || BROWSE_STATUSES.includes(q.status)) {
      status = q.status;
      if (status === STATUS.RECOVERED && !isAdmin) forbidden = true;
    } else if (!errors.status) {
      errors.status = `Status must be one of: All, ${BROWSE_STATUSES.join(', ')}`;
    }
  }

  let sort = null; // null means "not chosen": newest first, or best match first when searching
  if (q.sort !== undefined && q.sort !== '') {
    if (SORTS.includes(q.sort)) sort = q.sort;
    else if (!errors.sort) errors.sort = 'Sort must be recent, oldest or alphabetical';
  }

  let page = 1;
  if (q.page !== undefined && q.page !== '') {
    if (typeof q.page === 'string' && /^\d+$/.test(q.page) && Number(q.page) >= 1 && Number(q.page) <= 100000) {
      page = Number(q.page);
    } else if (!errors.page) {
      errors.page = 'Page must be a whole number, 1 or more';
    }
  }

  return {
    errors,
    forbidden,
    params: { search, type, categoryIds, locationIds, dateFrom, dateTo, status, sort, page },
  };
}

// Escapes % and _ so they are searched as normal characters in ILIKE.
const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

/**
 * Builds the two queries for one Browse request: the page of listings and the total count.
 * Every value goes in as a numbered parameter ($1, $2 ...), never into the SQL text.
 */
function buildBrowseSql(params) {
  const { search, type, categoryIds, locationIds, dateFrom, dateTo, status, sort, page } = params;
  const values = [];
  const add = (value) => {
    values.push(value);
    return `$${values.length}`;
  };

  const where = ['l.deleted_at IS NULL'];

  if (status === 'All') where.push(`l.status NOT IN ('Recovered', 'Archived')`);
  else where.push(`l.status = ${add(status)}`);

  if (type) where.push(`l.type = ${add(type)}`);
  if (categoryIds.length) where.push(`l.category_id = ANY(${add(categoryIds)}::int[])`);
  if (locationIds.length) where.push(`l.location_id = ANY(${add(locationIds)}::int[])`);
  if (dateFrom) where.push(`l.item_date_time >= ${add(dateFrom)}::date`);
  if (dateTo) where.push(`l.item_date_time < (${add(dateTo)}::date + 1)`);

  // Keyword search. 3+ characters: full-text search with prefix matching ("back" finds "backpack"),
  // best match first. Under 3 characters: plain ILIKE, because full-text ranking is unreliable.
  let rank = null;
  if (search) {
    const words = search.toLowerCase().match(/[\p{L}\p{N}]+/gu);
    if (search.length < 3 || !words) {
      const pattern = add(`%${escapeLike(search)}%`);
      where.push(`(l.title ILIKE ${pattern} OR l.description ILIKE ${pattern})`);
    } else {
      const tsquery = add(words.map((w) => `${w}:*`).join(' & '));
      where.push(`l.search_vector @@ to_tsquery('english', ${tsquery})`);
      rank = `ts_rank(l.search_vector, to_tsquery('english', ${tsquery}))`;
    }
  }

  let orderBy;
  if (sort === 'oldest') orderBy = 'l.created_at ASC, l.listing_id ASC';
  else if (sort === 'alphabetical') orderBy = 'lower(l.title) ASC, l.listing_id ASC';
  else orderBy = 'l.created_at DESC, l.listing_id DESC';
  if (rank && sort === null) orderBy = `${rank} DESC, ${orderBy}`;

  const whereSql = where.join(' AND ');
  const countValues = [...values];

  const limit = add(PAGE_SIZE);
  const offset = add((page - 1) * PAGE_SIZE);

  return {
    listSql: `${LISTING_SELECT} WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ${limit} OFFSET ${offset}`,
    listValues: values,
    countSql: `SELECT count(*)::int AS total FROM listings l WHERE ${whereSql}`,
    countValues,
  };
}

module.exports = { parseBrowseQuery, buildBrowseSql, PAGE_SIZE, SORTS, BROWSE_STATUSES };
