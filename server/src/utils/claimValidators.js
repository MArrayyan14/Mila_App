// Validation for the claim form, the rejection reason and the "I found this" form.
// Pure functions (no database), so they are easy to test.
const { isHttpsUrl, isValidContactNumber } = require('./validators');

const PROOF_MAX = 500;
const REASON_MAX = 300;
const MESSAGE_MAX = 500;
const CONTACT_MAX = 100;

const looksLikeEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// "Preferred contact method" is a phone number or an email address.
function checkContact(value, errors) {
  const contact = typeof value === 'string' ? value.trim() : '';
  if (!contact) errors.preferredContact = 'Enter a phone number or an email address';
  else if (contact.length > CONTACT_MAX) errors.preferredContact = `Contact must be ${CONTACT_MAX} characters or fewer`;
  else if (!isValidContactNumber(contact) && !looksLikeEmail(contact)) {
    errors.preferredContact = 'Enter a valid phone number or email address';
  }
  return contact;
}

function validateClaimInput(body) {
  const b = body || {};
  const errors = {};

  const proofOfOwnership = typeof b.proofOfOwnership === 'string' ? b.proofOfOwnership.trim() : '';
  if (!proofOfOwnership) errors.proofOfOwnership = 'Describe details that prove the item is yours';
  else if (proofOfOwnership.length > PROOF_MAX) errors.proofOfOwnership = `Proof must be ${PROOF_MAX} characters or fewer`;

  const preferredContact = checkContact(b.preferredContact, errors);

  let supportingPhoto = null;
  if (b.supportingPhoto !== undefined && b.supportingPhoto !== null && b.supportingPhoto !== '') {
    if (typeof b.supportingPhoto !== 'string' || !isHttpsUrl(b.supportingPhoto) || b.supportingPhoto.length > 500) {
      errors.supportingPhoto = 'The photo must be a secure (https) link';
    } else {
      supportingPhoto = b.supportingPhoto;
    }
  }

  return { errors, values: { proofOfOwnership, preferredContact, supportingPhoto } };
}

// The reason is optional.
function validateRejectionReason(body) {
  const raw = body && body.reason;
  if (raw === undefined || raw === null || raw === '') return { error: null, reason: null };
  if (typeof raw !== 'string') return { error: 'The reason must be text', reason: null };
  const reason = raw.trim();
  if (reason.length > REASON_MAX) return { error: `Reason must be ${REASON_MAX} characters or fewer`, reason: null };
  return { error: null, reason: reason || null };
}

function validateFoundResponse(body) {
  const b = body || {};
  const errors = {};
  const message = typeof b.message === 'string' ? b.message.trim() : '';
  if (!message) errors.message = 'Tell the owner where and when you found it';
  else if (message.length > MESSAGE_MAX) errors.message = `Message must be ${MESSAGE_MAX} characters or fewer`;
  const preferredContact = checkContact(b.preferredContact, errors);
  return { errors, values: { message, preferredContact } };
}

module.exports = { validateClaimInput, validateRejectionReason, validateFoundResponse, PROOF_MAX, REASON_MAX, MESSAGE_MAX };
