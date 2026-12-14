// US-6.2: the in-app notification list.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { announceNotificationChange, getNotifications, markAllRead, markRead } from '../services/notificationApi.js';
import { relativeTime } from '../utils/time.js';

export default function Notifications() {
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    getNotifications().then(setData).catch((err) => setError(err.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = async (item) => {
    try {
      if (!item.isRead) {
        await markRead(item.notificationId);
        announceNotificationChange();
      }
      if (item.link) navigate(item.link);
      else load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const readAll = async () => {
    try {
      await markAllRead();
      announceNotificationChange();
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      <div className="page-header page-header-row">
        <div>
          <h1>Notifications</h1>
          <p className="muted">Updates about your listings.</p>
        </div>
        {data && data.unreadCount > 0 && (
          <button type="button" className="btn btn-ghost" onClick={readAll}>Mark all as read</button>
        )}
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <div className="spinner" role="status" aria-label="Loading" />}

      {data && data.items.length === 0 && (
        <section className="card empty-state">
          <h2>Nothing yet</h2>
          <p className="muted">You will see updates here, for example when a listing of yours expires.</p>
        </section>
      )}

      {data && data.items.length > 0 && (
        <ul className="notification-list">
          {data.items.map((item) => (
            <li key={item.notificationId}>
              <button type="button" className={`notification${item.isRead ? '' : ' unread'}`} onClick={() => open(item)}>
                <span className="notification-dot" aria-hidden="true" />
                <span className="notification-text">
                  <span className="notification-message">{item.message}</span>
                  <span className="notification-time">{relativeTime(item.createdAt)}{item.isRead ? '' : ', unread'}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
