// US-4.2, US-4.3, US-4.4: the owner's "Claims" tab. Claims are listed oldest first.
// Accepting closes the other claims and reveals contact details. Rejecting can include a reason.
import { useCallback, useEffect, useState } from 'react';
import ClaimStatusBadge from './ClaimStatusBadge.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { acceptClaim, getListingClaims, rejectClaim } from '../services/claimApi.js';
import { REASON_MAX } from '../utils/claims.js';
import { formatDateTime, relativeTime } from '../utils/time.js';

export default function ClaimsPanel({ listing, onChanged }) {
  const toast = useToast();
  const [claims, setClaims] = useState(null);
  const [error, setError] = useState('');
  const [toAccept, setToAccept] = useState(null);
  const [toReject, setToReject] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getListingClaims(listing.listingId).then((data) => { setClaims(data); setError(''); }).catch((err) => setError(err.message));
  }, [listing.listingId]);

  // Reloads when the listing changes (a new claim arrived, or a claim was decided).
  useEffect(() => { load(); }, [load, listing.status, listing.pendingClaims]);

  const closeAccept = useCallback(() => setToAccept(null), []);
  const closeReject = useCallback(() => { setToReject(null); setReason(''); }, []);

  const accept = async () => {
    setBusy(true);
    try {
      await acceptClaim(toAccept.claimId);
      toast('Claim accepted. You can now see each other’s contact details.');
      setToAccept(null);
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
      setToAccept(null);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const reject = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await rejectClaim(toReject.claimId, reason.trim());
      toast('Claim rejected. The claimant was told.');
      closeReject();
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
      closeReject();
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="alert alert-error" role="alert">{error}</div>;
  if (!claims) return <div className="spinner" role="status" aria-label="Loading claims" />;
  if (claims.length === 0) {
    return <p className="muted">No one has claimed this item yet. You will be notified when someone does.</p>;
  }

  return (
    <>
      <ClaimsListView claims={claims} onAccept={setToAccept} onReject={setToReject} />

      <ConfirmDialog
        open={Boolean(toAccept)} busy={busy} confirmLabel="Accept claim"
        title="Accept this claim?"
        message="Other waiting claims will be closed, and you and the claimant will be able to see each other’s contact details to arrange the handover."
        onCancel={closeAccept} onConfirm={accept}
      />

      {toReject && (
        <div className="modal-overlay" onClick={() => !busy && closeReject()}>
          <form className="modal" role="dialog" aria-modal="true" aria-labelledby="reject-title"
                onClick={(e) => e.stopPropagation()} onSubmit={reject}>
            <h2 id="reject-title">Reject this claim?</h2>
            <p>You can add a short reason. The claimant will see it.</p>
            <div className="field">
              <label htmlFor="reject-reason">Reason (optional)</label>
              <textarea id="reject-reason" rows={3} maxLength={REASON_MAX} value={reason} autoFocus
                        onChange={(e) => setReason(e.target.value)} />
              <p className="char-count">{reason.length}/{REASON_MAX}</p>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={closeReject} disabled={busy}>Cancel</button>
              <button type="submit" className="btn btn-danger" disabled={busy}>{busy ? 'Please wait…' : 'Reject claim'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

// The list of claims, oldest first. Buttons appear only on Pending claims, and contact details only on an Accepted one.
export function ClaimsListView({ claims, onAccept, onReject }) {
  return (
    <ul className="claim-list">
      {claims.map((claim) => (
        <li key={claim.claimId} className="claim-card">
          <div className="claim-head">
            <strong>{claim.claimantName}</strong>
            <ClaimStatusBadge status={claim.status} />
            <span className="muted" title={formatDateTime(claim.createdAt)}>{relativeTime(claim.createdAt)}</span>
          </div>
          <p className="claim-proof">{claim.proofOfOwnership}</p>
          {claim.supportingPhoto && (
            <a href={claim.supportingPhoto} target="_blank" rel="noreferrer" className="claim-photo">
              <img src={claim.supportingPhoto} alt={`Photo from ${claim.claimantName}`} loading="lazy" />
            </a>
          )}

          {claim.status === 'Accepted' && (
            <div className="contact-box">
              <strong>Contact {claim.claimantName}:</strong> {claim.preferredContact}
            </div>
          )}
          {claim.status === 'Rejected' && <p className="muted">Rejected{claim.rejectionReason ? `: ${claim.rejectionReason}` : '.'}</p>}
          {claim.status === 'Closed' && <p className="muted">{claim.systemMessage || 'Closed.'}</p>}
          {claim.status === 'Withdrawn' && <p className="muted">The claimant withdrew this claim.</p>}

          {claim.status === 'Pending' && (
            <div className="actions-row">
              <button type="button" className="btn btn-primary btn-small" onClick={() => onAccept(claim)}>Accept</button>
              <button type="button" className="btn btn-danger-ghost btn-small" onClick={() => onReject(claim)}>Reject</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
