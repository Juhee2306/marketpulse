import { useState } from 'react';
import { Bell, ChevronDown, Menu, UserRound } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';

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
  const title = pageTitles[location.pathname] || 'Workspace';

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
        <Link className="icon-button notification-button" to="/notifications" aria-label="Open notifications">
          <Bell size={18} strokeWidth={1.8} />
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
