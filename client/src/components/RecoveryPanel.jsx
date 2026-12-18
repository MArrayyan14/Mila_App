// US-4.6, US-4.7: the two-person handover on a listing page.
//   Claimed                        -> either person can say "we handed it over"
//   Pending Recovery Confirmation  -> the OTHER person confirms or says it did not happen
//   Recovered                      -> a thank-you message
// Only the owner and the person whose claim was accepted see this (listing.recoveryRole).
import { useCallback, useState } from 'react';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { confirmRecovery, declineRecovery, initiateRecovery } from '../services/claimApi.js';

export default function RecoveryPanel({ listing, onChanged }) {
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // 'initiate', 'decline' or null
  const [busy, setBusy] = useState(false);
  const closeDialog = useCallback(() => setDialog(null), []);

  if (!listing.recoveryRole) return null;
  const { status } = listing;
  if (!['Claimed', 'Pending Recovery Confirmation', 'Recovered'].includes(status)) return null;

  const run = async (action, message) => {
    setBusy(true);
    try {
      await action(listing.listingId);
      toast(message);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
      setDialog(null);
      onChanged();
    }
  };

  return (
    <section className="recovery-panel" aria-label="Handover">
      {status === 'Claimed' && (
        <>
          <h2>Handover</h2>
          <p>
            {listing.recoveryRole === 'owner'
              ? 'Use the claimant’s contact details to arrange the handover.'
              : 'Use the owner’s contact details in My Claims to arrange the handover.'}
            {' '}After you have exchanged the item, tell us here. The other person will be asked to confirm.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setDialog('initiate')}>We handed it over</button>
        </>
      )}

      {status === 'Pending Recovery Confirmation' && listing.recoveryInitiatedByMe && (
        <div className="alert alert-info" role="status">
          <strong>Waiting for confirmation.</strong> We asked the other person to confirm that the item was handed over.
        </div>
      )}

      {status === 'Pending Recovery Confirmation' && !listing.recoveryInitiatedByMe && (
        <>
          <h2>Please confirm the handover</h2>
          <p>The other person says this item was handed over. Did it happen?</p>
          <div className="actions-row">
            <button type="button" className="btn btn-primary" disabled={busy}
                    onClick={() => run(confirmRecovery, 'Thank you. The item is now marked as recovered.')}>
              Yes, it was handed over
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setDialog('decline')}>
              No, it did not happen
            </button>
          </div>
        </>
      )}

      {status === 'Recovered' && (
        <div className="alert alert-success" role="status">
          <strong>Recovered.</strong> Both of you confirmed the handover. Thank you for using Mila?.
        </div>
      )}

      <ConfirmDialog
        open={dialog === 'initiate'} busy={busy} confirmLabel="Yes, we handed it over"
        title="Was the item handed over?"
        message="Only say yes once you have really exchanged the item. The other person will be asked to confirm, and the listing is marked Recovered only when they agree."
        onCancel={closeDialog}
        onConfirm={() => run(initiateRecovery, 'Done. We asked the other person to confirm.')}
      />
      <ConfirmDialog
        open={dialog === 'decline'} busy={busy} confirmLabel="No, it did not happen" danger
        title="Say it did not happen?"
        message="The listing goes back to Claimed and the other person is told."
        onCancel={closeDialog}
        onConfirm={() => run(declineRecovery, 'The listing is Claimed again.')}
      />
    </section>
  );
}
