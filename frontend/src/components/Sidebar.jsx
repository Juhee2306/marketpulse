import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { navigationGroups } from '../data/navigation.js';
import BrandMark from './BrandMark.jsx';

export default function Sidebar({
  collapsed,
  mobileOpen,
  onToggle,
  onCloseMobile,
  onLogout,
}) {
  return (
    <aside className={`sidebar${collapsed ? ' sidebar-collapsed' : ''}${mobileOpen ? ' sidebar-mobile-open' : ''}`}>
      <div className="sidebar-brand">
        <NavLink to="/dashboard" className="brand-link" onClick={onCloseMobile} aria-label="MarketPulse dashboard">
          <BrandMark compact={collapsed} />
        </NavLink>
        <button
          className="sidebar-collapse-button"
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <div className="workspace-switcher">
        <span className="workspace-monogram">M</span>
        <span className="workspace-name">
          <strong>MarketPulse</strong>
          <small>Frontend preview</small>
        </span>
      </div>

      <nav className="sidebar-navigation" aria-label="Main navigation">
        {navigationGroups.map((group) => (
          <section className="nav-group" key={group.label}>
            {!collapsed && <p className="nav-group-label">{group.label}</p>}
            {group.items.map(({ id, label, path, icon: Icon }) => (
              <NavLink
                key={id}
                to={path}
                title={collapsed ? label : undefined}
                onClick={onCloseMobile}
                className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </section>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-status">
          <span className="status-dot" />
          {!collapsed && <span>Signed-in session</span>}
        </div>
        <button className="nav-link sidebar-logout" type="button" onClick={onLogout} title={collapsed ? 'Sign out' : undefined}>
          <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>Sign out</span>
        </button>
        <div className="sidebar-version">
          {!collapsed && <span>MARKETPULSE · FOUNDATION</span>}
        </div>
      </div>
    </aside>
  );
}
