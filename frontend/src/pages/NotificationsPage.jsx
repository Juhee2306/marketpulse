import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../api/notifications.js';

const EMPTY_RESULT = { notifications: [], unreadCount: 0, pagination: { total: 0, pages: 0 } };
const errorText = (error) => error.response?.data?.message || 'Notifications could not be loaded.';

function notificationPath(notification) {
  if (notification.relatedTask?._id) return `/tasks/${notification.relatedTask._id}/edit`;
  if (notification.relatedLead?._id) return `/leads/${notification.relatedLead._id}`;
  if (notification.relatedCompany?._id) return `/companies/${notification.relatedCompany._id}`;
  if (notification.relatedCampaign?._id) return `/campaigns/${notification.relatedCampaign._id}`;
  return null;
}

export default function NotificationsPage() {
  const [result, setResult] = useState(EMPTY_RESULT);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  const loadNotifications = useCallback(async () => {
    try {
      setResult(await listNotifications({ page, limit: 20 }));
      setError('');
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    let active = true;
    listNotifications({ page, limit: 20 })
      .then((data) => {
        if (active) {
          setResult(data);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(errorText(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [page]);

  async function markRead(notification) {
    if (notification.isRead) return;
    setBusy(notification._id);
    setLoading(true);
    setError('');
    try {
      await markNotificationRead(notification._id);
      await loadNotifications();
      setBusy('');
    } catch (requestError) {
      setError(errorText(requestError));
      setBusy('');
      setLoading(false);
    }
  }

  async function markAllRead() {
    setBusy('all');
    setLoading(true);
    setError('');
    try {
      await markAllNotificationsRead();
      await loadNotifications();
      setBusy('');
    } catch (requestError) {
      setError(errorText(requestError));
      setBusy('');
      setLoading(false);
    }
  }

  return <div className="sales-module">
    <div className="page-heading companies-heading">
      <div><span className="eyebrow"><span className="eyebrow-line" /> WORKSPACE SIGNALS</span><h1>Notifications</h1><p>Review persisted updates for your account and keep track of what you have read.</p></div>
      <button className="company-secondary-button" type="button" disabled={result.unreadCount === 0 || busy === 'all'} onClick={markAllRead}><CheckCheck size={15} /> Mark all read</button>
    </div>
    <div className="companies-overview-line"><div className="companies-total"><Bell size={16} /><span><strong>{result.unreadCount}</strong> unread</span></div><span className="companies-live-label"><span /> Private to your account</span></div>
    {error && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{error}</div>}
    {loading ? <section className="company-state" role="status">Loading notifications...</section> : error ? null : result.notifications.length === 0 ? (
      <section className="company-state"><h2>You're all caught up</h2><p>New lead and task assignment updates will appear here.</p></section>
    ) : <>
      <div className="notification-list">
        {result.notifications.map((notification) => {
          const path = notificationPath(notification);
          const body = <div className="notification-card-copy"><div><strong>{notification.title}</strong><time>{new Date(notification.createdAt).toLocaleString()}</time></div><p>{notification.message}</p>{notification.relatedCompany && <small>{notification.relatedCompany.companyName}</small>}</div>;
          return <article className={`notification-card${notification.isRead ? '' : ' notification-card-unread'}`} key={notification._id}>
            <span className="notification-card-mark"><Bell size={16} /></span>
            {path ? <Link className="notification-card-link" to={path} onClick={() => markRead(notification)}>{body}</Link> : body}
            {!notification.isRead && <button className="notification-read-button" type="button" disabled={busy === notification._id} onClick={() => markRead(notification)} aria-label={`Mark ${notification.title} as read`}><Check size={15} /> Mark read</button>}
          </article>;
        })}
      </div>
      <div className="company-pagination"><span>{result.pagination.total} notifications</span><div><button className="company-secondary-button company-page-button" type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1); }}>Previous</button><span>Page {page} of {Math.max(result.pagination.pages, 1)}</span><button className="company-secondary-button company-page-button" type="button" disabled={page >= result.pagination.pages || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }}>Next</button></div></div>
    </>}
  </div>;
}
