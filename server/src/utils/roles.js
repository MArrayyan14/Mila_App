// Small role lookup shared by the routes. The role is read from the database each time,
// so a role change takes effect immediately.
const db = require('../db');

async function isAdmin(userId) {
  const { rows } = await db.query('SELECT role FROM users WHERE user_id = $1', [userId]);
  return Boolean(rows[0] && rows[0].role === 'Admin');
}

module.exports = { isAdmin };
