// Browse filters <-> the page address (US-3.5: a filtered view can be shared and survives a refresh).
//   /?search=wallet&type=Found&category=1,4&location=2&dateFrom=2026-11-01&status=Claimed&sort=oldest&page=2
// Values that equal the default are left out of the address to keep it short.
import { toDateInputValue } from './time.js';

export const DEFAULT_STATUS = 'Active';
export const STATUS_OPTIONS = ['Active', 'Pending Claim', 'Claimed', 'Expired', 'All'];
export const SORT_OPTIONS = [
  { value: '', label: 'Most Recent' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'alphabetical', label: 'Alphabetical (A to Z)' },
];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ALL_STATUSES = [...STATUS_OPTIONS, 'Pending Recovery Confirmation', 'Recovered'];

const idList = (value) => (value || '').split(',').filter((part) => /^\d+$/.test(part)).map(Number);

// Reads the filters out of the address. Anything invalid is quietly ignored.
export function readFilters(searchParams) {
  const get = (key) => searchParams.get(key) || '';
  const page = Number(get('page'));
  return {
    search: get('search'),
    type: ['Lost', 'Found'].includes(get('type')) ? get('type') : '',
    categories: idList(get('category')),
    locations: idList(get('location')),
    dateFrom: DATE_PATTERN.test(get('dateFrom')) ? get('dateFrom') : '',
    dateTo: DATE_PATTERN.test(get('dateTo')) ? get('dateTo') : '',
    status: ALL_STATUSES.includes(get('status')) || get('status') === 'All' ? get('status') : DEFAULT_STATUS,
    sort: ['oldest', 'alphabetical'].includes(get('sort')) ? get('sort') : '',
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

// Builds the address (and the API query, which uses the same names) from the filters.
export function filtersToParams(filters) {
  const params = new URLSearchParams();
  if (filters.search && filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.type) params.set('type', filters.type);
  if (filters.categories && filters.categories.length) params.set('category', filters.categories.join(','));
  if (filters.locations && filters.locations.length) params.set('location', filters.locations.join(','));
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.status && filters.status !== DEFAULT_STATUS) params.set('status', filters.status);
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  return params;
}

// How many filters (not counting search, sort and page) are switched on.
export function activeFilterCount(filters) {
  return (
    (filters.type ? 1 : 0) +
    (filters.categories.length ? 1 : 0) +
    (filters.locations.length ? 1 : 0) +
    (filters.dateFrom || filters.dateTo ? 1 : 0) +
    (filters.status !== DEFAULT_STATUS ? 1 : 0)
  );
}

// Quick date ranges: Today, This Week (from Monday) and This Month (from the 1st), all up to today.
export function presetRange(name, now = new Date()) {
  const today = toDateInputValue(now);
  if (name === 'today') return { dateFrom: today, dateTo: today };
  if (name === 'week') {
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return { dateFrom: toDateInputValue(monday), dateTo: today };
  }
  return { dateFrom: toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1)), dateTo: today };
}
