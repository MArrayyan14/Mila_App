// US-5.6: reported listings. The admin can dismiss a report or remove the listing.
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ListingCard from '../components/ListingCard.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { dismissFlag, getFlagged, removeListing } from '../services/adminApi.js';
import { relativeTime } from '../utils/time.js';

export default function AdminFlagged() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [toRemove, setToRemove] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getFlagged().then(setItems).catch((err) => setError(err.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const dismiss = async (flag) => {
    try {
      await dismissFlag(flag.flagId);
      toast('Report dismissed.');
      load();
    } catch (err) {
      toast(err.message, 'error');
      load();
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await removeListing(toRemove.listing.listingId);
      toast('Listing removed. The owner was notified.');
      setToRemove(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
      setToRemove(null);
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <h1>Flagged listings</h1>
        <p className="muted">Reports from users, oldest first.</p>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!items && !error && <div className="spinner" role="status" aria-label="Loading" />}

      {items && items.length === 0 && (
        <section className="card empty-state"><h2>Nothing to review</h2><p className="muted">No open reports right now.</p></section>
      )}

      {items && items.length > 0 && (
        <div className="listing-list">
          {items.map((flag) => (
            <ListingCard key={flag.flagId} listing={flag.listing} showStatus>
              <blockquote className="flag-reason">
                <strong>Reported by {flag.reporterName}</strong> ({relativeTime(flag.flaggedAt)}): {flag.reason}
              </blockquote>
              <div className="actions-row">
                <button type="button" className="btn btn-ghost btn-small" onClick={() => dismiss(flag)}>Dismiss report</button>
                <button type="button" className="btn btn-danger btn-small" onClick={() => setToRemove(flag)}>Remove listing</button>
              </div>
            </ListingCard>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toRemove)} danger busy={busy} confirmLabel="Remove listing"
        title="Remove this listing?"
        message={toRemove ? `"${toRemove.listing.title}" will disappear for everyone and its owner will be told. This cannot be undone.` : ''}
        onCancel={() => setToRemove(null)} onConfirm={remove}
      />
    </>
  );
}
