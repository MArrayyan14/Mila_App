// US-4.5: every claim the user submitted, with its status. US-4.10: withdraw a pending claim.
// When a claim is accepted, the owner's contact details appear here. Recovered listings
// stay in this list (US-4.8).
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ClaimStatusBadge from '../components/ClaimStatusBadge.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import PlaceholderIcon from '../components/PlaceholderIcon.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import TypeBadge from '../components/TypeBadge.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getMyClaims, withdrawClaim } from '../services/claimApi.js';
import { CLAIM_STATUS_HELP } from '../utils/claims.js';
import { relativeTime } from '../utils/time.js';

export default function MyClaims() {
  const toast = useToast();
  const [claims, setClaims] = useState(null);
  const [error, setError] = useState('');
  const [toWithdraw, setToWithdraw] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getMyClaims().then((data) => { setClaims(data); setError(''); }).catch((err) => setError(err.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const closeDialog = useCallback(() => setToWithdraw(null), []);

  const withdraw = async () => {
    setBusy(true);
    try {
      await withdrawClaim(toWithdraw.claimId);
      toast('Claim withdrawn.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
      setToWithdraw(null);
      load();
    }
  };

  return (
    <>
      <div className="page-header">
        <h1>My Claims</h1>
        <p className="muted">Items you have claimed, and what the owners decided.</p>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!claims && !error && <div className="spinner" role="status" aria-label="Loading" />}

      {claims && claims.length === 0 && (
        <section className="card empty-state">
          <h2>You have not claimed anything yet</h2>
          <p className="muted">Found something that looks like yours? Open the listing and choose Claim This Item.</p>
          <Link className="btn btn-primary" to="/?type=Found">Browse found items</Link>
        </section>
      )}

      {claims && claims.length > 0 && <MyClaimsView claims={claims} onWithdraw={setToWithdraw} />}

      <ConfirmDialog
        open={Boolean(toWithdraw)} busy={busy} danger confirmLabel="Withdraw"
        title="Withdraw this claim?"
        message="The owner will be told and will no longer see your claim. You can claim again later."
        onCancel={closeDialog} onConfirm={withdraw}
      />
    </>
  );
}

// The claim cards. Contact details of the owner appear only on an Accepted claim.
export function MyClaimsView({ claims, onWithdraw }) {
  return (
    <ul className="claim-list">
      {claims.map((claim) => {
        const { listing } = claim;
        return (
          <li key={claim.claimId} className="claim-card claim-card-wide">
            <div className="claim-item">
              <div className="listing-thumb small">
                {listing.imageUrl ? <img src={listing.imageUrl} alt="" loading="lazy" /> : <PlaceholderIcon size={28} />}
              </div>
              <div>
                <div className="badge-row">
                  <TypeBadge type={listing.type} />
                  <ClaimStatusBadge status={claim.status} />
                  {!listing.isRemoved && <StatusBadge status={listing.status} />}
                </div>
                <h3 className="listing-title">
                  {listing.isRemoved
                    ? `${listing.title} (listing removed)`
                    : <Link to={`/listings/${listing.listingId}`}>{listing.title}</Link>}
                </h3>
                <p className="muted">Claimed {relativeTime(claim.createdAt)}. {CLAIM_STATUS_HELP[claim.status]}</p>
              </div>
            </div>

            <p className="claim-proof"><strong>Your proof:</strong> {claim.proofOfOwnership}</p>

            {claim.status === 'Accepted' && (
              <div className="contact-box">
                <strong>Contact {listing.ownerName}:</strong>{' '}
                {claim.ownerContactNumber ? `${claim.ownerContactNumber}, ` : ''}{claim.ownerEmail}
                <div className="field-hint">
                  Arrange the handover, then{' '}
                  {listing.isRemoved
                    ? 'ask an administrator if the listing is needed.'
                    : <Link to={`/listings/${listing.listingId}`}>open the listing</Link>}{' '}
                  to tell us it happened.
                </div>
              </div>
            )}
            {claim.status === 'Rejected' && (
              <p className="muted">{claim.rejectionReason ? `Reason: ${claim.rejectionReason}` : 'The owner did not give a reason.'}</p>
            )}
            {claim.status === 'Closed' && <p className="muted">{claim.systemMessage}</p>}

            {claim.status === 'Pending' && (
              <div className="actions-row">
                <button type="button" className="btn btn-danger-ghost btn-small" onClick={() => onWithdraw(claim)}>
                  Withdraw claim
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
