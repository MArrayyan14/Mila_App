
// All settings come from environment variables (see .env.example).
require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be set in production');
}

module.exports = {
  isProduction,
  port: process.env.PORT || 4000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',

  // Both student and faculty/staff email domains are allowed.
  allowedEmailDomains: (
    process.env.ALLOWED_EMAIL_DOMAINS || 'iba.edu.pk,khi.iba.edu.pk'
  )
    .split(',')
    .map(domain => domain.trim().toLowerCase())
    .filter(Boolean),

  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM || 'Mila? <no-reply@mila.local>',
  },
  brevo: {
    apiKey: process.env.BREVO_API_KEY,
    verificationTemplateId: Number(
      process.env.BREVO_VERIFICATION_TEMPLATE_ID || 1
    ),
    resetTemplateId: Number(
      process.env.BREVO_RESET_TEMPLATE_ID || 2
    ),
    // Sprint 2: "your listing has expired" reminder
    expiryTemplateId: Number(
      process.env.BREVO_EXPIRY_TEMPLATE_ID || 3
    ),
    // Sprint 4: one generic template used for every claim and recovery email
    notificationTemplateId: Number(
      process.env.BREVO_NOTIFICATION_TEMPLATE_ID || 4
    ),
  },

  // Rules from Milestone 2
  lockout: { maxAttempts: 5, windowMinutes: 15, lockMinutes: 15 },
  verificationTokenHours: 24,
  resetTokenHours: 1,

  // Sprint 2: listings with no claims expire after 60 days (checked daily at 02:00 by default)
  expiryDays: 60,
  expiryCron: process.env.EXPIRY_CRON || '0 2 * * *',
  expiryJobEnabled: process.env.EXPIRY_JOB_ENABLED !== 'false',
};