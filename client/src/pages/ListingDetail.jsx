// US-2.3: the detail page of one listing. Owners also get Edit, Delete, Renew and Archive (US-2.4, US-2.8).
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ListingActions from '../components/ListingActions.jsx';
import ReportDialog from '../components/ReportDialog.jsx';
import PlaceholderIcon from '../components/PlaceholderIcon.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import TypeBadge from '../components/TypeBadge.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ApiError } from '../api.js';
import { getListing } from '../services/listingApi.js';
import { locationLabel } from '../utils/listing.js';
import { formatDate, formatDateTime, relativeTime } from '../utils/time.js';

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const closeReport = useCallback(() => setReportOpen(false), []);

  const load = useCallback(() => {
    let cancelled = false;
    getListing(id)
      .then((data) => { if (!cancelled) { setListing(data); setError(''); } })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError && err.status === 404 ? 'This listing does not exist or is no longer available.' : err.message);
      });
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    setListing(null);
    return load();
  }, [load]);

  if (error) {
    return (
      <section className="empty-state">
        <h1>Listing not found</h1>
        <p className="muted">{error}</p>
        <Link className="btn btn-primary" to="/">Go to the home page</Link>
      </section>
    );
  }
  if (!listing) return <div className="spinner" role="status" aria-label="Loading" />;

  const canClaim = !listing.isOwner && listing.type === 'Found' && listing.status === 'Active';

  return (
    <article className="detail-grid">
      <div className="detail-image">
        {listing.imageUrl ? <img src={listing.imageUrl} alt={listing.title} /> : <PlaceholderIcon size={64} />}
      </div>

      <div className="detail-main">
        <div className="badge-row">
          <TypeBadge type={listing.type} />
          <StatusBadge status={listing.status} />
        </div>
        <h1>{listing.title}</h1>

        <dl className="detail-facts">
          <div><dt>Category</dt><dd>{listing.categoryName}</dd></div>
          <div><dt>Location</dt><dd>{locationLabel(listing)}</dd></div>
          <div><dt>{listing.type === 'Lost' ? 'Lost on' : 'Found on'}</dt><dd>{formatDateTime(listing.dateTime)}</dd></div>
          <div>
            <dt>Reported on</dt>
            <dd>{formatDate(listing.createdAt)} <span className="muted">({relativeTime(listing.createdAt)})</span></dd>
          </div>
          <div><dt>Reported by</dt><dd>{listing.ownerName}</dd></div>
        </dl>

        <h2>Description</h2>
        <p className="detail-description">{listing.description}</p>

        {listing.isOwner && listing.status === 'Expired' && (
          <div className="alert alert-info" role="status">
            This listing expired after 60 days with no claims. Renew it to show it again, or archive it.
          </div>
        )}
        {!listing.isOwner && listing.status === 'Expired' && (
          <div className="alert alert-info" role="status">This listing has expired and may no longer be current.</div>
        )}

        {canClaim && (
          <button type="button" className="btn btn-primary" onClick={() => toast('Claims arrive in Sprint 4.', 'info')}>
            Claim This Item
          </button>
        )}

        <ListingActions listing={listing} onChanged={load} onDeleted={() => navigate('/my-listings')} />

        {!listing.isOwner && (
          <p className="report-line">
            <button type="button" className="btn-link" onClick={() => setReportOpen(true)}>Report this listing</button>
          </p>
        )}
      </div>
      <ReportDialog open={reportOpen} listingId={listing.listingId} onClose={closeReport} />
    </article>
  );
}
