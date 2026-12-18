// US-4.9: "I found this" on a Lost listing. The finder tells the owner where to reach them.
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import { sendFoundResponse } from '../services/claimApi.js';
import { MESSAGE_MAX, isValidContact } from '../utils/claims.js';

export default function FoundResponseDialog({ open, listing, onClose, onSent }) {
  const toast = useToast();
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const firstField = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setMessage(''); setContact(''); setErrors({}); setFormError('');
    firstField.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (event) => {
    event.preventDefault();
    setFormError('');
    const found = {};
    if (!message.trim()) found.message = 'Tell the owner where and when you found it';
    if (!isValidContact(contact)) found.preferredContact = 'Enter a valid phone number or email address';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      await sendFoundResponse(listing.listingId, { message: message.trim(), preferredContact: contact.trim() });
      toast('Thank you. The owner has been told.');
      onSent();
    } catch (err) {
      if (err instanceof ApiError && err.data.errors) setErrors(err.data.errors);
      else setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose()}>
      <form
        className="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="found-title"
        onClick={(event) => event.stopPropagation()} onSubmit={submit} noValidate
      >
        <h2 id="found-title">I found this</h2>
        <p>Let {listing.ownerName} know you have “{listing.title}”. They will see your message and contact details.</p>
        {formError && <div className="alert alert-error" role="alert">{formError}</div>}

        <div className="field">
          <label htmlFor="found-message">Your message</label>
          <textarea
            id="found-message" ref={firstField} rows={4} maxLength={MESSAGE_MAX} value={message}
            placeholder="Where and when did you find it? Where is it now?"
            onChange={(e) => setMessage(e.target.value)} aria-invalid={errors.message ? 'true' : 'false'}
          />
          <p className="char-count">{message.length}/{MESSAGE_MAX}</p>
          {errors.message && <p className="field-error" role="alert">{errors.message}</p>}
        </div>

        <div className="field">
          <label htmlFor="found-contact">How can the owner reach you?</label>
          <input
            id="found-contact" type="text" value={contact} placeholder="Phone number or email"
            onChange={(e) => setContact(e.target.value)} aria-invalid={errors.preferredContact ? 'true' : 'false'}
          />
          {errors.preferredContact && <p className="field-error" role="alert">{errors.preferredContact}</p>}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send to the owner'}</button>
        </div>
      </form>
    </div>
  );
}
