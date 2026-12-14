// In-app notifications for the logged-in user (US-6.2).
//   GET /notifications              latest 50 plus the unread count
//   GET /notifications/unread-count just the number (the navbar bell asks for this)
//   PUT /notifications/read-all     mark everything as read
//   PUT /notifications/:id/read     mark one as read
const express = require('express');

const db = require('../db');
const requireAuth = require('../middleware/requireAuth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
router.use(requireAuth);

const toNotification = (row) => ({
  notificationId: row.notification_id,
  type: row.type,
  message: row.message,
  link: row.link,
  isRead: row.is_read,
  createdAt: new Date(row.created_at).toISOString(),
});

async function unreadCount(userId) {
  const { rows } = await db.query(
    'SELECT count(*)::int AS total FROM notifications WHERE user_id = $1 AND is_read = FALSE',
    [userId]
  );
  return rows[0].total;
}

router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, notification_id DESC LIMIT 50',
    [req.session.userId]
  );
  res.json({ items: rows.map(toNotification), unreadCount: await unreadCount(req.session.userId) });
}));

router.get('/unread-count', asyncHandler(async (req, res) => {
  res.json({ unreadCount: await unreadCount(req.session.userId) });
}));

router.put('/read-all', asyncHandler(async (req, res) => {
  await db.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE', [req.session.userId]);
  res.json({ message: 'All notifications marked as read' });
}));

router.put('/:id/read', asyncHandler(async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ message: 'Notification not found' });
  // The user_id check means nobody can mark someone else's notification.
  const { rows } = await db.query(
    'UPDATE notifications SET is_read = TRUE WHERE notification_id = $1 AND user_id = $2 RETURNING *',
    [Number(req.params.id), req.session.userId]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Notification not found' });
  res.json(toNotification(rows[0]));
}));

module.exports = router;
