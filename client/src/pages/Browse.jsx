// US-3.1 to US-3.5: Browse. Newest first, 12 per page, keyword search (from the navbar),
// filters, sorting, and everything kept in the address so a view can be shared or refreshed.
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import FilterPanel from '../components/FilterPanel.jsx';
import ListingCard from '../components/ListingCard.jsx';
import Pagination from '../components/Pagination.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { browseListings, getCategories, getLocations } from '../services/listingApi.js';
import { DEFAULT_STATUS, SORT_OPTIONS, activeFilterCount, filtersToParams, readFilters } from '../utils/browseParams.js';

export default function Browse() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const addressKey = searchParams.toString();

  const [refs, setRefs] = useState({ categories: [], locations: [] });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [panelOpen, setPanelOpen] = useState(false); // the filter panel folds away on small screens

  useEffect(() => {
    Promise.all([getCategories(), getLocations()])
      .then(([categories, locations]) => setRefs({ categories, locations }))
      .catch(() => {}); // the listings still load; the filter lists stay empty
  }, []);

  // Loads a page of listings whenever the address (the filters) changes.
  useEffect(() => {
    let cancelled = false;
    setResult(null);
    setError('');
    browseListings(filters)
      .then((data) => { if (!cancelled) setResult(data); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addressKey]);

  // Changing any filter, the sort or the search goes back to page 1; changing the page keeps the rest.
  const update = (patch) => setSearchParams(filtersToParams({ ...filters, page: 1, ...patch }));
  const clearAll = () => setSearchParams(filtersToParams({ ...readFilters(new URLSearchParams()), sort: filters.sort }));
  const goToPage = (page) => {
    setSearchParams(filtersToParams({ ...filters, page }));
    window.scrollTo({ top: 0 });
  };

  const filterCount = activeFilterCount(filters);
  const hasFilters = filterCount > 0 || Boolean(filters.search);
  const showStatus = filters.status !== DEFAULT_STATUS;

  return (
    <div className="browse">
      <div className="page-header">
        <h1>Lost and found on campus</h1>
        <p className="muted">Newest reports first. Use the search bar and filters to narrow it down.</p>
      </div>

      <div className="browse-layout">
        <aside className="browse-filters">
          <button
            type="button" className="btn btn-ghost btn-block filter-toggle"
            aria-expanded={panelOpen} aria-controls="filter-body" onClick={() => setPanelOpen((open) => !open)}
          >
            {panelOpen ? 'Hide filters' : `Filters${filterCount ? ` (${filterCount})` : ''}`}
          </button>
          <div id="filter-body" className={`filter-body${panelOpen ? ' open' : ''}`}>
            <FilterPanel
              filters={filters} categories={refs.categories} locations={refs.locations}
              isAdmin={Boolean(user && user.role === 'Admin')}
              onChange={update} onClear={clearAll} hasFilters={hasFilters}
            />
          </div>
        </aside>

        <section className="browse-results" aria-live="polite">
          <div className="results-bar">
            <p className="results-count">
              {result ? `${result.totalResults} ${result.totalResults === 1 ? 'listing' : 'listings'}` : 'Loading…'}
              {filters.search && <> for <strong>“{filters.search}”</strong></>}
            </p>
            <label className="sort-label" htmlFor="sort">
              Sort by
              <select id="sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
                {SORT_OPTIONS.map((o) => <option key={o.value || 'recent'} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          </div>

          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {!result && !error && <div className="spinner" role="status" aria-label="Loading listings" />}

          {result && result.items.length === 0 && (
            <div className="card empty-state">
              <h2>{hasFilters ? 'No listings match' : 'No listings yet'}</h2>
              <p className="muted">
                {hasFilters ? 'Try different words or remove some filters.' : 'Be the first to report something lost or found.'}
              </p>
              {hasFilters
                ? <button type="button" className="btn btn-primary" onClick={clearAll}>Clear all filters</button>
                : <Link className="btn btn-primary" to="/listings/new">+ New Listing</Link>}
            </div>
          )}

          {result && result.items.length > 0 && (
            <>
              <div className="browse-grid">
                {result.items.map((listing) => (
                  <ListingCard key={listing.listingId} listing={listing} showStatus={showStatus} layout="grid" />
                ))}
              </div>
              <Pagination page={result.page} totalPages={result.totalPages} onChange={goToPage} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
