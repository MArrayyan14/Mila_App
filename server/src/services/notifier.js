// T-6.2: creates in-app notifications (the bell in the navbar).
// A failed notification is only logged: it must never break the action that caused it.
const db = require('../db');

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

module.exports = { notify };
