// Owner-only buttons for a listing: Edit, Delete, and (when Expired) Renew and Archive.
// Used on the detail page and on every row of My Listings. Shows nothing for other users.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { archiveListing, deleteListing, renewListing } from '../services/listingApi.js';

export default function ListingActions({ listing, onChanged, onDeleted }) {
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // null, 'delete' or 'archive'
  const [busy, setBusy] = useState(false);

  if (!listing.isOwner) return null;

  // Runs an API call, shows a message and tells the page to refresh.
  const run = async (action, successMessage, after) => {
    setBusy(true);
    try {
      await action(listing.listingId);
      toast(successMessage);
      setDialog(null);
      after();
    } catch (err) {
      toast(err.message, 'error');
      setDialog(null);
    } finally {
      setBusy(false);
    }
  };

  const expired = listing.status === 'Expired';

  return (
    <>
      <div className="actions-row">
        <Link className="btn btn-ghost btn-small" to={`/listings/${listing.listingId}`}>View</Link>
        <Link className="btn btn-ghost btn-small" to={`/listings/${listing.listingId}/edit`}>Edit</Link>
        {expired && (
          <>
            <button type="button" className="btn btn-primary btn-small" disabled={busy}
                    onClick={() => run(renewListing, 'Listing renewed. It is active again.', onChanged)}>
              Renew
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setDialog('archive')}>
              Archive
            </button>
          </>
        )}
        <button type="button" className="btn btn-danger-ghost btn-small" onClick={() => setDialog('delete')}>
          Delete
        </button>
      </div>

      <ConfirmDialog
        open={dialog === 'delete'}
        title="Delete this listing?"
        message="Are you sure you want to delete this listing? This cannot be undone."
        confirmLabel="Delete" danger busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() => run(deleteListing, 'Listing deleted.', onDeleted || onChanged)}
      />
      <ConfirmDialog
        open={dialog === 'archive'}
        title="Archive this listing?"
        message="An archived listing is hidden from public browsing. You can still see it in My Listings."
        confirmLabel="Archive" busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() => run(archiveListing, 'Listing archived.', onChanged)}
      />
    </>
  );
}
