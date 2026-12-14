// Authentication endpoints (API Reference section 2, plus email verification).
//   POST /auth/signup            POST /auth/login
//   POST /auth/logout            POST /auth/forgot-password
//   POST /auth/reset-password    POST /auth/verify-email
//   POST /auth/resend-verification
const express = require('express');
const bcrypt = require('bcryptjs');

const db = require('../db');
const config = require('../config');
const requireAuth = require('../middleware/requireAuth');
const asyncHandler = require('../utils/asyncHandler');
const { generateToken, hashToken, hoursFromNow } = require('../utils/tokens');
const {
  validateSignup,
  validatePasswordPair,
  isValidUniversityEmail,
} = require('../utils/validators');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');

const router = express.Router();

// Used so a login for an unknown email takes as long as one for a real email.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const SESSION_COOKIE = 'mila.sid';

// Seconds left on an account lock (0 if not locked).
function secondsLocked(user) {
  if (!user.lockout_until) return 0;
  const ms = new Date(user.lockout_until).getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 1000) : 0;
}

const promisify = (fn) => new Promise((resolve, reject) => fn((err) => (err ? reject(err) : resolve())));

// Creates a verification token, stores its hash and emails the link.
async function issueVerificationEmail(user) {
  const token = generateToken();
  await db.query(
    'UPDATE users SET verification_token_hash = $1, verification_token_expiry = $2 WHERE user_id = $3',
    [token.hash, hoursFromNow(config.verificationTokenHours), user.user_id]
  );
  const link = `${config.clientUrl}/verify-email?token=${token.raw}`;
  await sendVerificationEmail(user.university_email, user.full_name, link);
}

// ---------------------------------------------------------------- sign up
router.post('/signup', asyncHandler(async (req, res) => {
  const errors = validateSignup(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid input', errors });
  }

  const { fullName, universityEmail, role, password } = req.body;
  const email = universityEmail.trim().toLowerCase();

  const existing = await db.query('SELECT 1 FROM users WHERE university_email = $1', [email]);
  if (existing.rowCount > 0) {
    // Same message whether or not the account is verified (no account enumeration).
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let user;
  try {
    const result = await db.query(
      `INSERT INTO users (full_name, university_email, password_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING user_id, full_name, university_email`,
      [fullName.trim(), email, passwordHash, role]
    );
    user = result.rows[0];
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    throw err;
  }

  try {
    await issueVerificationEmail(user);
  } catch (err) {
    // The account exists; the user can ask for the email again.
    console.error('Could not send verification email:', err.message);
  }

  res.status(201).json({ message: 'Account created. Check your email to verify your account.' });
}));

// ------------------------------------------------------- verify the email
router.post('/verify-email', asyncHandler(async (req, res) => {
  const { token } = req.body || {};
  if (typeof token !== 'string' || !token) {
    return res.status(400).json({ message: 'Verification token is required' });
  }

  const result = await db.query(
    `UPDATE users
        SET is_verified = TRUE, verification_token_hash = NULL, verification_token_expiry = NULL
      WHERE verification_token_hash = $1 AND verification_token_expiry > now()
      RETURNING user_id`,
    [hashToken(token)]
  );

  if (result.rowCount === 0) {
    return res.status(400).json({ message: 'This verification link is invalid or has expired' });
  }
  res.json({ message: 'Email verified. You can now log in.' });
}));

router.post('/resend-verification', asyncHandler(async (req, res) => {
  const { universityEmail } = req.body || {};
  if (!isValidUniversityEmail(universityEmail)) {
    return res.status(400).json({ message: 'Enter a valid university email' });
  }

  const { rows } = await db.query(
    'SELECT user_id, full_name, university_email, is_verified FROM users WHERE university_email = $1',
    [universityEmail.trim().toLowerCase()]
  );
  if (rows[0] && !rows[0].is_verified) {
    try {
      await issueVerificationEmail(rows[0]);
    } catch (err) {
      console.error('Could not send verification email:', err.message);
    }
  }
  // Same answer whether or not the email exists.
  res.json({ message: 'If this account needs verification, a new link has been sent.' });
}));

// ------------------------------------------------------------------ login
router.post('/login', asyncHandler(async (req, res) => {
  const { universityEmail, password } = req.body || {};
  if (
    typeof universityEmail !== 'string' || typeof password !== 'string' ||
    !universityEmail.trim() || !password
  ) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const email = universityEmail.trim().toLowerCase();
  const { rows } = await db.query('SELECT * FROM users WHERE university_email = $1', [email]);
  const user = rows[0];

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  // Locked accounts are refused even if the password is right.
  const waitSeconds = secondsLocked(user);
  if (waitSeconds > 0) {
    return res.status(403).json({
      code: 'ACCOUNT_LOCKED',
      message: 'Too many failed attempts. This account is temporarily locked.',
      retryAfterSeconds: waitSeconds,
    });
  }

  const passwordOk = await bcrypt.compare(password, user.password_hash);
  if (!passwordOk) {
    // Count the failure. 5 failures within 15 minutes lock the account for 15 minutes.
    const { windowMinutes, maxAttempts, lockMinutes } = config.lockout;
    const updated = await db.query(
      `UPDATE users SET
         failed_login_attempts = CASE
           WHEN first_failed_at IS NULL OR first_failed_at < now() - make_interval(mins => $2::int)
           THEN 1 ELSE failed_login_attempts + 1 END,
         first_failed_at = CASE
           WHEN first_failed_at IS NULL OR first_failed_at < now() - make_interval(mins => $2::int)
           THEN now() ELSE first_failed_at END,
         lockout_until = CASE
           WHEN (CASE
                   WHEN first_failed_at IS NULL OR first_failed_at < now() - make_interval(mins => $2::int)
                   THEN 1 ELSE failed_login_attempts + 1 END) >= $3::int
           THEN now() + make_interval(mins => $4::int) ELSE lockout_until END
       WHERE user_id = $1
       RETURNING lockout_until`,
      [user.user_id, windowMinutes, maxAttempts, lockMinutes]
    );
    const nowLocked = secondsLocked(updated.rows[0]);
    return res.status(401).json({
      message: 'Invalid email or password',
      ...(nowLocked > 0 ? { locked: true, retryAfterSeconds: nowLocked } : {}),
    });
  }

  // Admins can suspend accounts. The password was right, so it is safe to say why login is refused.
  if (user.is_suspended) {
    return res.status(403).json({
      code: 'ACCOUNT_SUSPENDED',
      message: 'This account has been suspended. Please contact an administrator.',
    });
  }

  if (!user.is_verified) {
    return res.status(403).json({
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Please verify your email before logging in',
    });
  }

  await db.query(
    'UPDATE users SET failed_login_attempts = 0, first_failed_at = NULL, lockout_until = NULL WHERE user_id = $1',
    [user.user_id]
  );

  // New session id on every login (protects against session fixation).
  await promisify((done) => req.session.regenerate(done));
  req.session.userId = user.user_id;
  req.session.role = user.role;
  await promisify((done) => req.session.save(done));

  res.json({
    userId: user.user_id,
    fullName: user.full_name,
    universityEmail: user.university_email,
    role: user.role,
  });
}));

// ----------------------------------------------------------------- logout
router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  await promisify((done) => req.session.destroy(done));
  res.clearCookie(SESSION_COOKIE);
  res.json({ message: 'Logged out' });
}));

// -------------------------------------------------------- forgot password
router.post('/forgot-password', asyncHandler(async (req, res) => {
  const { universityEmail } = req.body || {};
  if (typeof universityEmail !== 'string' || !universityEmail.trim()) {
    return res.status(400).json({ message: 'Email is required' });
  }

  const { rows } = await db.query(
    'SELECT user_id, full_name, university_email FROM users WHERE university_email = $1',
    [universityEmail.trim().toLowerCase()]
  );
  const user = rows[0];

  if (user) {
    try {
      const token = generateToken();
      await db.query(
        'UPDATE users SET reset_token_hash = $1, reset_token_expiry = $2 WHERE user_id = $3',
        [token.hash, hoursFromNow(config.resetTokenHours), user.user_id]
      );
      const link = `${config.clientUrl}/reset-password?token=${token.raw}`;
      await sendPasswordResetEmail(user.university_email, user.full_name, link);
    } catch (err) {
      console.error('Could not send reset email:', err.message);
    }
  }

  // Always the same answer, so nobody can find out which emails are registered.
  res.json({ message: 'If this email exists, a reset link has been sent' });
}));

// --------------------------------------------------------- reset password
router.post('/reset-password', asyncHandler(async (req, res) => {
  const { token, newPassword, confirmPassword } = req.body || {};
  if (typeof token !== 'string' || !token) {
    return res.status(400).json({ message: 'Invalid or expired token' });
  }

  const errors = validatePasswordPair(newPassword, confirmPassword, 'newPassword');
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: 'Invalid input', errors });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  // One statement checks the token, updates the password and burns the token (single use).
  const result = await db.query(
    `UPDATE users
        SET password_hash = $1,
            reset_token_hash = NULL, reset_token_expiry = NULL,
            failed_login_attempts = 0, first_failed_at = NULL, lockout_until = NULL
      WHERE reset_token_hash = $2 AND reset_token_expiry > now()
      RETURNING user_id`,
    [passwordHash, hashToken(token)]
  );

  if (result.rowCount === 0) {
    return res.status(400).json({ message: 'Invalid or expired token' });
  }
  res.json({ message: 'Password reset successful' });
}));

module.exports = router;
