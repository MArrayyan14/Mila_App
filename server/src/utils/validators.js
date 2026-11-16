// Validation rules from Milestone 2 / Deliverable 3. Used by the auth and user routes.
const config = require('../config');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// e.g. ali@iba.edu.pk
const allowedEmailDomains = (
  config.allowedEmailDomains || ['iba.edu.pk', 'khi.iba.edu.pk']
).map(domain => domain.toLowerCase());

const emailPatterns = allowedEmailDomains.map(domain =>
  new RegExp(
    `^[a-z0-9._%+-]+@${escapeRegex(domain)}$`,
    'i'
  )
);

const PASSWORD_MESSAGE =
  'Password must be at least 8 characters and include a letter and a number';

function isValidUniversityEmail(email) {
  return (
    typeof email === 'string' &&
    emailPatterns.some(pattern => pattern.test(email.trim()))
  );
}

function isValidPassword(password) {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password)
  );
}

// Checks a new password and its confirmation. Returns an errors object (empty if fine).
function validatePasswordPair(password, confirmPassword, fieldName = 'password') {
  const errors = {};
  if (!isValidPassword(password)) {
    errors[fieldName] = PASSWORD_MESSAGE;
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }
  return errors;
}

function validateSignup(body) {
  const { fullName, universityEmail, role, password, confirmPassword } = body || {};
  const errors = {};

  if (typeof fullName !== 'string' || !fullName.trim()) {
    errors.fullName = 'Full name is required';
  } else if (fullName.trim().length > 100) {
    errors.fullName = 'Full name must be 100 characters or fewer';
  }

  if (!isValidUniversityEmail(universityEmail)) {
    errors.universityEmail = 'Use your university email (@iba.edu.pk or @khi.iba.edu.pk)';
  }

  // Admin can never be created through sign up.
  if (role !== 'Student' && role !== 'Staff') {
    errors.role = 'Role must be Student or Staff';
  }

  Object.assign(errors, validatePasswordPair(password, confirmPassword));
  return errors;
}

function isValidContactNumber(value) {
  return typeof value === 'string' && /^[0-9+\-\s()]{7,20}$/.test(value.trim());
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch (err) {
    return false;
  }
}

module.exports = {
  isValidUniversityEmail,
  isValidPassword,
  validatePasswordPair,
  validateSignup,
  isValidContactNumber,
  isHttpsUrl,
  PASSWORD_MESSAGE,
};
