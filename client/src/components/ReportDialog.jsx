// US-5.5: "Report this listing" pop-up. The reason goes to the admins' Flagged queue.
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api.js';
import { flagListing } from '../services/listingApi.js';
import { useToast } from '../context/ToastContext.jsx';

const REASON_MAX = 300;

export default function ReportDialog({ open, listingId, onClose }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fieldRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setReason('');
    setError('');
    fieldRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (event) => {
    event.preventDefault();
    if (!reason.trim()) {
      setError('Tell us what is wrong with this listing');
      return;
    }
    setBusy(true);
    try {
      await flagListing(listingId, reason.trim());
      toast('Thank you. An administrator will review this listing.');
      onClose();
    } catch (err) {
      setError(err instanceof ApiError && err.data.errors && err.data.errors.reason ? err.data.errors.reason : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose()}>
      <form
        className="modal" role="dialog" aria-modal="true" aria-labelledby="report-title"
        onClick={(event) => event.stopPropagation()} onSubmit={submit} noValidate
      >
        <h2 id="report-title">Report this listing</h2>
        <p>Is it spam, offensive, or something that should not be here? An administrator will take a look.</p>
        <div className="field">
          <label htmlFor="report-reason">What is wrong?</label>
          <textarea
            id="report-reason" ref={fieldRef} rows={4} maxLength={REASON_MAX} value={reason}
            onChange={(e) => setReason(e.target.value)} aria-invalid={error ? 'true' : 'false'}
          />
          <p className="char-count">{reason.length}/{REASON_MAX}</p>
          {error && <p className="field-error" role="alert">{error}</p>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
        </div>
      </form>
    </div>
  );
}
