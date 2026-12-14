// In-app notifications (the bell in the navbar and the Notifications page).
import { api } from '../api.js';

export const getNotifications = () => api.get('/notifications');
export const getUnreadCount = () => api.get('/notifications/unread-count');
export const markRead = (id) => api.put(`/notifications/${id}/read`);
export const markAllRead = () => api.put('/notifications/read-all');

// Tells the navbar bell to ask for the unread count again.
export const announceNotificationChange = () => window.dispatchEvent(new Event('notifications-changed'));
