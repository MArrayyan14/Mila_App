// Limits and checks for the claim forms. They mirror server/src/utils/claimValidators.js.
export const PROOF_MAX = 500;
export const REASON_MAX = 300;
export const MESSAGE_MAX = 500;

const PHONE = /^[0-9+\-\s()]{7,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "Preferred contact" is a phone number or an email address.
export const isValidContact = (value) => {
  const text = (value || '').trim();
  return text.length > 0 && text.length <= 100 && (PHONE.test(text) || EMAIL.test(text));
};

export const CLAIM_STATUS_HELP = {
  Pending: 'Waiting for the owner to decide.',
  Accepted: 'The owner accepted your claim.',
  Rejected: 'The owner did not accept this claim.',
  Closed: 'Another claim was accepted for this item.',
  Withdrawn: 'You withdrew this claim.',
};
