import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import Sidebar from '../components/Sidebar.jsx';
import Topbar from '../components/Topbar.jsx';

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className={`app-shell${collapsed ? ' app-shell-collapsed' : ''}`}>
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggle={() => setCollapsed((value) => !value)}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={handleLogout}
      />
      {mobileOpen && (
        <button
          className="sidebar-scrim"
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div className="app-main">
        <Topbar
          onMenuClick={() => setMobileOpen(true)}
          onCollapseClick={() => setCollapsed((value) => !value)}
          collapsed={collapsed}
        />
        <main className="main-content">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>MarketPulse</span>
          <span>Revenue intelligence for focused growth.</span>
          <span>Companies · Contacts · Leads · Buying Intent · Campaigns · Tasks · Notifications connected</span>
        </footer>
      </div>
    </div>
  );
}
