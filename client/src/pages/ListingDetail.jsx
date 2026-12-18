// US-2.3: the detail page of one listing.
// Owners also get Edit, Delete, Renew, Archive (US-2.4, US-2.8) and a Claims tab (US-4.2) or, on a
// Lost listing, a Responses tab (US-4.9). Other people get Claim This Item (US-4.1) or I found this (US-4.9).
// People in a handover also see the handover panel (US-4.6, US-4.7).
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ClaimDialog from '../components/ClaimDialog.jsx';
import ClaimsPanel from '../components/ClaimsPanel.jsx';
import FoundResponseDialog from '../components/FoundResponseDialog.jsx';
import FoundResponsesPanel from '../components/FoundResponsesPanel.jsx';
import ListingActions from '../components/ListingActions.jsx';
import PlaceholderIcon from '../components/PlaceholderIcon.jsx';
import RecoveryPanel from '../components/RecoveryPanel.jsx';
import ReportDialog from '../components/ReportDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import TypeBadge from '../components/TypeBadge.jsx';
import { ApiError } from '../api.js';
import { getListing } from '../services/listingApi.js';
import { locationLabel } from '../utils/listing.js';
import { formatDate, formatDateTime, relativeTime } from '../utils/time.js';

// Loads the listing, then hands it to ListingDetailView.
export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');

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

  return <ListingDetailView listing={listing} onChanged={load} onDeleted={() => navigate('/my-listings')} />;
}

// Everything the page shows for one loaded listing. It has no loading of its own, so it can be tested directly.
export function ListingDetailView({ listing, onChanged, onDeleted }) {
  const [tab, setTab] = useState('details');
  const [dialog, setDialog] = useState(null); // 'report', 'claim' or 'found'
  const closeDialog = useCallback(() => setDialog(null), []);

  const isFound = listing.type === 'Found';
  const myClaimActive = listing.myClaim && ['Pending', 'Accepted'].includes(listing.myClaim.status);
  const canClaim = !listing.isOwner && isFound && ['Active', 'Pending Claim'].includes(listing.status) && !myClaimActive;
  const canRespond = !listing.isOwner && !isFound && listing.status === 'Active';
  const tabLabel = isFound ? `Claims${listing.pendingClaims ? ` (${listing.pendingClaims})` : ''}` : 'Responses';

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

        <RecoveryPanel listing={listing} onChanged={onChanged} />

        {listing.isOwner && (
          <div className="tabs" role="tablist" aria-label="Listing sections">
            <button type="button" role="tab" aria-selected={tab === 'details'}
                    className={`tab${tab === 'details' ? ' active' : ''}`} onClick={() => setTab('details')}>Details</button>
            <button type="button" role="tab" aria-selected={tab === 'people'}
                    className={`tab${tab === 'people' ? ' active' : ''}`} onClick={() => setTab('people')}>{tabLabel}</button>
          </div>
        )}

        {listing.isOwner && tab === 'people' ? (
          <div role="tabpanel">
            {isFound
              ? <ClaimsPanel listing={listing} onChanged={onChanged} />
              : <FoundResponsesPanel listing={listing} />}
          </div>
        ) : (
          <div role="tabpanel">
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
            {listing.isOwner && listing.pendingClaims > 0 && (
              <div className="alert alert-info" role="status">
                {listing.pendingClaims === 1 ? '1 claim is' : `${listing.pendingClaims} claims are`} waiting for your decision.{' '}
                <button type="button" className="btn-link" onClick={() => setTab('people')}>Review claims</button>
              </div>
            )}

            {listing.myClaim && listing.myClaim.status === 'Pending' && (
              <div className="alert alert-info" role="status">
                You have claimed this item. The owner has not decided yet. <Link to="/my-claims">See My Claims</Link>
              </div>
            )}
            {listing.myClaim && listing.myClaim.status === 'Accepted' && listing.status === 'Claimed' && (
              <div className="alert alert-success" role="status">
                Your claim was accepted. <Link to="/my-claims">See the owner’s contact details</Link>
              </div>
            )}

            {canClaim && (
              <button type="button" className="btn btn-primary" onClick={() => setDialog('claim')}>Claim This Item</button>
            )}
            {canRespond && (
              <button type="button" className="btn btn-primary" onClick={() => setDialog('found')}>I found this</button>
            )}

            <ListingActions listing={listing} onChanged={onChanged} onDeleted={onDeleted} />

            {!listing.isOwner && (
              <p className="report-line">
                <button type="button" className="btn-link" onClick={() => setDialog('report')}>Report this listing</button>
              </p>
            )}
          </div>
        )}
      </div>

      <ReportDialog open={dialog === 'report'} listingId={listing.listingId} onClose={closeDialog} />
      <ClaimDialog open={dialog === 'claim'} listing={listing} onClose={closeDialog}
                   onSubmitted={() => { closeDialog(); onChanged(); }} />
      <FoundResponseDialog open={dialog === 'found'} listing={listing} onClose={closeDialog}
                           onSent={() => { closeDialog(); onChanged(); }} />
    </article>
  );
}
