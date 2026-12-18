// Both student and staff university email domains are allowed.
export const ALLOWED_EMAIL_DOMAIN = (
  import.meta.env.VITE_ALLOWED_EMAIL_DOMAIN || 'iba.edu.pk,khi.iba.edu.pk'
)
  .split(',')
  .map(domain => domain.trim().toLowerCase())
  .filter(Boolean);

// For messages and placeholders: "@iba.edu.pk or @khi.iba.edu.pk" and "name@iba.edu.pk".
export const EMAIL_DOMAINS_TEXT = ALLOWED_EMAIL_DOMAIN.map((domain) => `@${domain}`).join(' or ');
export const EMAIL_PLACEHOLDER = `name@${ALLOWED_EMAIL_DOMAIN[0]}`;

const emailPattern = new RegExp(
  `^[a-z0-9._%+-]+@(${ALLOWED_EMAIL_DOMAIN
    .map(domain => domain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})$`,
  'i'
);

export const isValidUniversityEmail = (email) =>
  typeof email === 'string' && emailPattern.test(email.trim());

// The three password rules.
export function passwordRules(password) {
  return [
    { id: 'length', label: 'At least 8 characters', met: password.length >= 8 },
    { id: 'letter', label: 'Contains a letter', met: /[A-Za-z]/.test(password) },
    { id: 'number', label: 'Contains a number', met: /\d/.test(password) },
  ];
}

export const isValidPassword = (password) =>
  passwordRules(password).every(rule => rule.met);

export const isValidContactNumber = (value) =>
  typeof value === 'string' && /^[0-9+\-\s()]{7,20}$/.test(value.trim());