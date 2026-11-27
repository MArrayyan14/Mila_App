// T-5.1: only users with the Admin role may use /admin/* routes.
// The role is read from the database on every request, not only from the session,
// so removing someone's admin rights takes effect immediately.
const db = require('../db');

module.exports = async function requireAdmin(req, res, next) {
  try {
    if (!req.session || !req.session.userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    const { rows } = await db.query('SELECT role FROM users WHERE user_id = $1', [req.session.userId]);
    if (!rows[0] || rows[0].role !== 'Admin') {
      return res.status(403).json({ message: 'Administrator access required' });
    }
    next();
  } catch (err) {
    next(err);
  }
};
