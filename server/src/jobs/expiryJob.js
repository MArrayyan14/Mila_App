// US-2.7: marks listings as Expired and emails the owner.
// Rule: an Active listing with no claims for more than 60 days expires.
// The 60 days count from creation, or from the last renewal.
const cron = require('node-cron');

const db = require('../db');
const config = require('../config');
const { sendListingExpiredEmail } = require('../services/emailService');
const { notify } = require('../services/notifier');

async function runExpiry() {
  // One statement finds the stale listings, changes their status and returns who owns them.
  const { rows } = await db.query(
    `UPDATE listings l
        SET status = 'Expired'
       FROM users u
      WHERE u.user_id = l.user_id
        AND l.status = 'Active'
        AND l.deleted_at IS NULL
        AND COALESCE(l.renewed_at, l.created_at) < now() - make_interval(days => $1::int)
        AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.listing_id = l.listing_id)
    RETURNING l.listing_id, l.user_id, l.title, u.full_name, u.university_email`,
    [config.expiryDays]
  );

  for (const row of rows) {
    // In-app notification first (cannot fail), then the email.
    await notify(row.user_id, {
      type: 'listing_expired',
      message: `Your listing "${row.title}" expired. Renew it to show it again, or archive it.`,
      link: `/listings/${row.listing_id}`,
    });
    try {
      await sendListingExpiredEmail(
        row.university_email,
        row.full_name,
        row.title,
        `${config.clientUrl}/listings/${row.listing_id}`
      );
    } catch (err) {
      // The listing is already Expired; a failed email must not stop the others.
      console.error(`Could not send expiry email for listing ${row.listing_id}:`, err.message);
    }
  }
  return rows.length;
}

function startExpiryJob() {
  if (!config.expiryJobEnabled) {
    console.log('Expiry job is turned off (EXPIRY_JOB_ENABLED=false).');
    return;
  }
  const run = () =>
    runExpiry()
      .then((count) => count > 0 && console.log(`Expiry job: ${count} listing(s) marked Expired.`))
      .catch((err) => console.error('Expiry job failed:', err.message));

  cron.schedule(config.expiryCron, run);
  run(); // also once at start-up, in case the server was off at the scheduled time
}

module.exports = { runExpiry, startExpiryJob };
