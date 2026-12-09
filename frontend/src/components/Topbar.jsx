import { useEffect, useState } from 'react';
import { Bell, ChevronDown, Menu, UserRound } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { getUnreadNotificationCount, NOTIFICATIONS_UPDATED_EVENT } from '../api/notifications.js';

const pageTitles = {
  '/dashboard': 'Dashboard',
  '/companies': 'Companies',
  '/contacts': 'Contacts',
  '/leads': 'Leads',
  '/intent': 'Buying intent',
  '/campaigns': 'Campaigns',
  '/analytics': 'Analytics',
  '/tasks': 'Tasks',
  '/notifications': 'Notifications',
  '/profile': 'Your profile',
};

function getInitials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'MP';
}

export default function Topbar({ onMenuClick, onCollapseClick, collapsed }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadCountUnavailable, setUnreadCountUnavailable] = useState(false);
  const companyPageTitle = location.pathname === '/companies/new'
    ? 'Add company'
    : location.pathname.endsWith('/edit')
      ? 'Edit company'
      : location.pathname.startsWith('/companies/')
        ? 'Company details'
        : null;
  const title = pageTitles[location.pathname] || companyPageTitle || 'Workspace';

  useEffect(() => {
    let active = true;
    async function refreshUnreadCount() {
      try {
        const count = await getUnreadNotificationCount();
        if (active) {
          setUnreadCount(count);
          setUnreadCountUnavailable(false);
        }
      } catch {
        if (active) {
          setUnreadCountUnavailable(true);
        }
      }
    }

    refreshUnreadCount();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, refreshUnreadCount);
    return () => {
      active = false;
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, refreshUnreadCount);
    };
  }, [location.pathname]);

  function handleLogout() {
    setProfileOpen(false);
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="icon-button mobile-menu-button"
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={19} />
        </button>
        <button
          className="icon-button desktop-collapse-button"
          type="button"
          onClick={onCollapseClick}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <Menu size={18} />
        </button>
        <div className="breadcrumb">
          <span>Revenue workspace</span>
          <span className="breadcrumb-slash">/</span>
          <strong>{title}</strong>
        </div>
      </div>

      <div className="topbar-actions">
        <span className="topbar-date">DEMO WORKSPACE</span>
        <Link
          className="icon-button notification-button"
          to="/notifications"
          aria-label={unreadCountUnavailable ? 'Open notifications; unread count unavailable' : `Open notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
          title={unreadCountUnavailable ? 'Unread notification count unavailable' : `${unreadCount} unread notifications`}
        >
          <Bell size={18} strokeWidth={1.8} />
          {unreadCountUnavailable
            ? <span className="notification-badge notification-badge-error" aria-hidden="true">!</span>
            : unreadCount > 0 && <span className="notification-badge" aria-hidden="true">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </Link>
        <div className="profile-control">
          <button
            className={`profile-trigger${profileOpen ? ' profile-trigger-open' : ''}`}
            type="button"
            onClick={() => setProfileOpen((open) => !open)}
            aria-expanded={profileOpen}
            aria-label="Open user menu"
          >
            <span className="avatar">{getInitials(user?.name)}</span>
            <span className="profile-trigger-copy">
              <strong>{user?.name || 'MarketPulse user'}</strong>
              <small>{user?.role || 'Authenticated user'}</small>
            </span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
          {profileOpen && (
            <div className="profile-menu">
              <div className="profile-menu-identity">
                <span className="avatar avatar-large">{getInitials(user?.name)}</span>
                <span>
                  <strong>{user?.name}</strong>
                  <small>{user?.email}</small>
                </span>
              </div>
              <Link to="/profile" onClick={() => setProfileOpen(false)}>
                <UserRound size={16} />
                Profile
              </Link>
              <button type="button" onClick={handleLogout}>Sign out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
