// The list behind every dashboard counter, and US-5.4 (Recovered history).
// Uses the same GET /listings as Browse. Admins are allowed to ask for Recovered.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Pagination from '../components/Pagination.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import TypeBadge from '../components/TypeBadge.jsx';
import { browseListings } from '../services/listingApi.js';
import { filtersToParams, readFilters } from '../utils/browseParams.js';
import { formatDate, relativeTime } from '../utils/time.js';

const TABS = ['All', 'Active', 'Pending Claim', 'Claimed', 'Recovered', 'Expired'];

export default function AdminListings() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const key = params.toString();
  const [search, setSearch] = useState(filters.search);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setResult(null);
    setError('');
    browseListings(filters)
      .then((data) => { if (!cancelled) setResult(data); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = (patch) => setParams(filtersToParams({ ...filters, page: 1, ...patch }));

  return (
    <>
      <div className="page-header">
        <h1>Listings</h1>
        <p className="muted">
          {filters.status === 'Recovered' ? 'History of items that were handed back to their owners.' : 'Every listing, filtered by status.'}
        </p>
      </div>

      <div className="chips" role="group" aria-label="Filter by status">
        {TABS.map((tab) => (
          <button key={tab} type="button" className={`chip${filters.status === tab ? ' active' : ''}`}
                  aria-pressed={filters.status === tab} onClick={() => update({ status: tab })}>
            {tab}
          </button>
        ))}
      </div>

      <form className="inline-search" onSubmit={(e) => { e.preventDefault(); update({ search }); }} role="search">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search these listings" aria-label="Search listings" />
        <button type="submit" className="btn btn-ghost btn-small">Search</button>
      </form>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!result && !error && <div className="spinner" role="status" aria-label="Loading" />}

      {result && result.items.length === 0 && (
        <section className="card empty-state"><h2>No listings</h2><p className="muted">Nothing matches this filter.</p></section>
      )}

      {result && result.items.length > 0 && (
        <>
          <p className="muted">{result.totalResults} {result.totalResults === 1 ? 'listing' : 'listings'}</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Title</th><th>Type</th><th>Category</th><th>Location</th><th>Status</th><th>Owner</th><th>Posted</th></tr>
              </thead>
              <tbody>
                {result.items.map((l) => (
                  <tr key={l.listingId}>
                    <td><Link to={`/listings/${l.listingId}`}>{l.title}</Link></td>
                    <td><TypeBadge type={l.type} /></td>
                    <td>{l.categoryName}</td>
                    <td>{l.locationName}</td>
                    <td><StatusBadge status={l.status} /></td>
                    <td>{l.ownerName}</td>
                    <td title={formatDate(l.createdAt)}>{relativeTime(l.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={result.page} totalPages={result.totalPages} onChange={(page) => setParams(filtersToParams({ ...filters, page }))} />
        </>
      )}
    </>
  );
}
