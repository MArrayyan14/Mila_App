// US-4.1: the "Claim This Item" form. Proof of ownership, an optional photo, and how the owner
// can reach you. The owner only sees your contact after they accept your claim.
import { useEffect, useRef, useState } from 'react';
import ImageUpload from './ImageUpload.jsx';
import { ApiError } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import { submitClaim } from '../services/claimApi.js';
import { uploadImage } from '../utils/cloudinary.js';
import { PROOF_MAX, isValidContact } from '../utils/claims.js';

export default function ClaimDialog({ open, listing, onClose, onSubmitted }) {
  const toast = useToast();
  const [proof, setProof] = useState('');
  const [contact, setContact] = useState('');
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const firstField = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setProof(''); setContact(''); setFile(null); setErrors({}); setFormError('');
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
    if (!proof.trim()) found.proofOfOwnership = 'Describe details that prove the item is yours';
    else if (proof.trim().length > PROOF_MAX) found.proofOfOwnership = `Proof must be ${PROOF_MAX} characters or fewer`;
    if (!isValidContact(contact)) found.preferredContact = 'Enter a valid phone number or email address';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      const supportingPhoto = file ? await uploadImage(file) : '';
      await submitClaim(listing.listingId, { proofOfOwnership: proof.trim(), preferredContact: contact.trim(), supportingPhoto });
      toast('Claim sent. The owner will review it.');
      onSubmitted();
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
        className="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="claim-title"
        onClick={(event) => event.stopPropagation()} onSubmit={submit} noValidate
      >
        <h2 id="claim-title">Claim “{listing.title}”</h2>
        <p>Give details that are not visible in the listing, such as a scratch, what was inside, or a serial number.</p>
        {formError && <div className="alert alert-error" role="alert">{formError}</div>}

        <div className="field">
          <label htmlFor="claim-proof">Proof of ownership</label>
          <textarea
            id="claim-proof" ref={firstField} rows={4} maxLength={PROOF_MAX} value={proof}
            onChange={(e) => setProof(e.target.value)} aria-invalid={errors.proofOfOwnership ? 'true' : 'false'}
          />
          <p className="char-count">{proof.length}/{PROOF_MAX}</p>
          {errors.proofOfOwnership && <p className="field-error" role="alert">{errors.proofOfOwnership}</p>}
        </div>

        <ImageUpload
          file={file} currentUrl="" onSelect={setFile} onRemove={() => setFile(null)}
          error={errors.supportingPhoto || errors.photo} onError={(m) => setErrors((c) => ({ ...c, photo: m || undefined }))}
        />

        <div className="field">
          <label htmlFor="claim-contact">How can the owner reach you?</label>
          <input
            id="claim-contact" type="text" value={contact} placeholder="Phone number or email"
            onChange={(e) => setContact(e.target.value)} aria-invalid={errors.preferredContact ? 'true' : 'false'}
          />
          <p className="field-hint">Only shown to the owner after they accept your claim.</p>
          {errors.preferredContact && <p className="field-error" role="alert">{errors.preferredContact}</p>}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send claim'}</button>
        </div>
      </form>
    </div>
  );
}
