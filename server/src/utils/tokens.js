// Random one-time tokens for email verification and password reset.
// The raw token goes in the email link; only its SHA-256 hash is stored in the database.
const crypto = require('crypto');

function generateToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashToken(raw) };
}

function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

module.exports = { generateToken, hashToken, hoursFromNow };
