// The bell in the navbar with the number of unread notifications.
// It asks the server for the count when the page changes, every minute, and
// whenever the Notifications page changes something.
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getUnreadCount } from '../services/notificationApi.js';

export default function NotificationBell() {
  const location = useLocation();
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    getUnreadCount().then((data) => setCount(data.unreadCount)).catch(() => {});
  }, []);

  useEffect(() => { refresh(); }, [refresh, location.pathname]);

  useEffect(() => {
    const timer = setInterval(refresh, 60000);
    window.addEventListener('notifications-changed', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('notifications-changed', refresh);
    };
  }, [refresh]);

  return (
    <Link
      to="/notifications" className="bell-link"
      aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
           strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 10-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
        <path d="M13.7 20a2 2 0 01-3.4 0" />
      </svg>
      {count > 0 && <span className="bell-badge">{count > 9 ? '9+' : count}</span>}
    </Link>
  );
}
