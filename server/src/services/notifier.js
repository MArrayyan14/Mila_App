// T-6.2 and US-6.1: tells a user about something that happened.
//   notify()         in-app notification only (the bell in the navbar)
//   notifyAndEmail() in-app notification, then an email sent in the background
// A failure is only logged: a notification must never break the action that caused it.
const db = require('../db');
const config = require('../config');
const { sendNotificationEmail } = require('./emailService');

async function notify(userId, { type, message, link = null }) {
  try {
    await db.query(
      'INSERT INTO notifications (user_id, type, message, link) VALUES ($1, $2, $3, $4)',
      [userId, type, String(message).slice(0, 300), link]
    );
  } catch (err) {
    console.error('Could not create notification:', err.message);
  }
}

// headline is the email's title. link is a page of this app, for example "/my-claims".
async function notifyAndEmail(userId, { type, headline, message, link = null }) {
  await notify(userId, { type, message, link });

  // The email is not awaited, so a slow email service never slows down the page the user is waiting for.
  const email = (async () => {
    try {
      const { rows } = await db.query('SELECT full_name, university_email FROM users WHERE user_id = $1', [userId]);
      if (!rows[0]) return;
      await sendNotificationEmail(
        rows[0].university_email, rows[0].full_name, headline, message,
        `${config.clientUrl}${link || '/notifications'}`
      );
    } catch (err) {
      console.error(`Could not send the "${type}" email:`, err.message);
    }
  })();
  return { email }; // tests can await this; the routes ignore it
}

module.exports = { notify, notifyAndEmail };
