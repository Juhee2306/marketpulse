import { ArrowLeft, ArrowRight, Construction, Database } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { modulePages } from '../data/navigation.js';

export default function PlaceholderPage({ pageId }) {
  const page = modulePages[pageId] || modulePages.notFound;
  const Icon = page.icon;
  const { user } = useAuth();

  if (pageId === 'profile') {
    return (
      <div className="placeholder-page">
        <div className="page-heading">
          <div>
            <span className="eyebrow"><span className="eyebrow-line" />{page.eyebrow}</span>
            <h1>{page.title}</h1>
            <p>{page.description}</p>
          </div>
          <span className="sample-tag">READ ONLY</span>
        </div>
        <section className="profile-details-panel">
          <div className="profile-details-avatar">{user?.name?.slice(0, 1).toUpperCase()}</div>
          <div className="profile-details">
            <span className="eyebrow">AUTHENTICATED ACCOUNT</span>
            <h2>{user?.name}</h2>
            <p>{user?.email}</p>
            <dl>
              <div><dt>Role</dt><dd>{user?.role}</dd></div>
              <div><dt>Account status</dt><dd>{user?.isActive ? 'Active' : 'Inactive'}</dd></div>
              <div><dt>Member since</dt><dd>{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</dd></div>
            </dl>
            <p className="profile-readonly-note">Profile values are loaded from `GET /api/auth/me`. Profile editing is not implemented.</p>
          </div>
        </section>
        <Link className="back-link" to="/dashboard"><ArrowLeft size={15} /> Back to dashboard</Link>
      </div>
    );
  }

  return (
    <div className="placeholder-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow"><span className="eyebrow-line" />{page.eyebrow}</span>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
        </div>
        <span className="sample-tag">IN DEVELOPMENT</span>
      </div>

      <section className="module-placeholder">
        <div className="placeholder-art">
          <span className="placeholder-orbit orbit-one" />
          <span className="placeholder-orbit orbit-two" />
          <span className="placeholder-icon"><Icon size={27} strokeWidth={1.6} /></span>
        </div>
        <span className="eyebrow">FOUNDATION IN PLACE</span>
        <h2>A clearer view is on the way.</h2>
        <p>
          This section is intentionally a placeholder. The backend API for {page.title.toLowerCase()} is not
          available yet, so MarketPulse is not showing simulated records or pretending these controls are live.
        </p>
        <div className="placeholder-status">
          <span><Construction size={15} /> UI route ready</span>
          <span><Database size={15} /> API not connected</span>
        </div>
        <Link className="placeholder-return" to="/dashboard">
          Return to dashboard <ArrowRight size={15} />
        </Link>
      </section>

      <div className="placeholder-roadmap">
        <span>Current scope</span>
        <strong>Navigation and protected routing are active. Module workflows will follow their backend milestones.</strong>
      </div>
    </div>
  );
}
