// US-2.5: every listing the user created, with status filter chips and quick actions.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ListingActions from '../components/ListingActions.jsx';
import ListingCard from '../components/ListingCard.jsx';
import { getMyListings } from '../services/listingApi.js';
import { STATUS_CHIPS } from '../utils/listing.js';

export default function MyListings() {
  const [status, setStatus] = useState('All');
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  // Loads the list again whenever the chip changes or an action finishes.
  useEffect(() => {
    let cancelled = false;
    getMyListings(status)
      .then((data) => { if (!cancelled) { setItems(data); setError(''); } })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [status, reloadKey]);

  const chooseStatus = (next) => {
    setItems(null);
    setStatus(next);
  };

  return (
    <>
      <div className="page-header page-header-row">
        <div>
          <h1>My Listings</h1>
          <p className="muted">Everything you have reported as lost or found.</p>
        </div>
        <Link className="btn btn-primary" to="/listings/new">+ New Listing</Link>
      </div>

      <div className="chips" role="group" aria-label="Filter by status">
        {STATUS_CHIPS.map((chip) => (
          <button
            key={chip} type="button" className={`chip${status === chip ? ' active' : ''}`}
            aria-pressed={status === chip} onClick={() => chooseStatus(chip)}
          >
            {chip}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!items && !error && <div className="spinner" role="status" aria-label="Loading" />}

      {items && items.length === 0 && (
        <section className="card empty-state">
          <h2>{status === 'All' ? 'You have not reported anything yet' : `No ${status} listings`}</h2>
          <p className="muted">
            {status === 'All' ? 'Lost or found something on campus? Post it and let others know.' : 'Try another filter.'}
          </p>
          {status === 'All' && <Link className="btn btn-primary" to="/listings/new">+ New Listing</Link>}
        </section>
      )}

      {items && items.length > 0 && (
        <div className="listing-list">
          {items.map((listing) => (
            <ListingCard key={listing.listingId} listing={listing} showStatus>
              <ListingActions listing={listing} onChanged={reload} onDeleted={reload} />
            </ListingCard>
          ))}
        </div>
      )}
    </>
  );
}
