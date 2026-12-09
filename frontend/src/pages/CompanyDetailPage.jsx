import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Edit3,
  MapPin,
  MonitorPlay,
  RotateCcw,
  ShieldAlert,
  UsersRound,
} from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { archiveCompany, getCompany, restoreCompany } from '../api/companies.js';
import { listCompanyActivities } from '../api/activities.js';
import { useAuth } from '../auth/useAuth.js';

function formatRevenue(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

function formatDate(value) {
  if (!value) return 'Not recorded';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getSafeWebsiteUrl(website) {
  try {
    const url = new URL(website);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

const activityLabels = {
  HOMEPAGE_VISIT: 'Homepage visit',
  PRODUCT_PAGE_VISIT: 'Product page visit',
  PRICING_PAGE_VISIT: 'Pricing page visit',
  BROCHURE_DOWNLOAD: 'Brochure download',
  CONTACT_FORM_SUBMISSION: 'Contact form submission',
};

export default function CompanyDetailPage() {
  const { companyId } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const canManage = ['Admin', 'Sales Manager'].includes(user?.role);
  const canRestore = user?.role === 'Admin';
  const [company, setCompany] = useState(null);
  const [loadedCompanyId, setLoadedCompanyId] = useState('');
  const loading = loadedCompanyId !== companyId;
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [activities, setActivities] = useState([]);
  const [activityError, setActivityError] = useState('');
  const [activitiesLoading, setActivitiesLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getCompany(companyId)
      .then((record) => {
        if (active) {
          setCompany(record);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, 'Company details could not be loaded.'));
      })
      .finally(() => {
        if (active) setLoadedCompanyId(companyId);
      });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    let active = true;
    listCompanyActivities(companyId)
      .then((records) => {
        if (active) {
          setActivities(records);
          setActivityError('');
        }
      })
      .catch((requestError) => {
        if (active) setActivityError(getErrorMessage(requestError, 'Recent activity could not be loaded.'));
      })
      .finally(() => {
        if (active) setActivitiesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId]);

  async function changeArchiveState() {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      const updated = company.isArchived
        ? await restoreCompany(company._id)
        : await archiveCompany(company._id);
      setCompany(updated);
      setNotice(company.isArchived ? 'Company restored.' : 'Company archived.');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Company status could not be changed.'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <section className="company-state" role="status"><span className="loading-mark" /> Loading company profile...</section>;
  }

  if (error || !company) {
    return (
      <section className="company-state company-state-error" role="alert">
        <ShieldAlert size={22} />
        <h2>Company unavailable</h2>
        <p>{error || 'Company not found.'}</p>
        <Link className="company-secondary-button" to="/companies"><ArrowLeft size={15} /> Back to companies</Link>
      </section>
    );
  }

  const score = Math.max(0, Math.min(100, Number(company.intentScore) || 0));
  const intentClass = company.intentClassification === 'High Intent'
    ? 'high'
    : company.intentClassification === 'Medium Intent'
      ? 'medium'
      : 'low';
  const assignee = company.assignedTo && typeof company.assignedTo === 'object'
    ? company.assignedTo
    : null;
  const websiteUrl = getSafeWebsiteUrl(company.website || '');

  return (
    <div className="company-detail-page">
      <Link className="company-back-link" to="/companies"><ArrowLeft size={15} /> All companies</Link>
      {notice && <div className="company-feedback" role="status">{notice}</div>}
      {actionError && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{actionError}</div>}

      <section className="company-detail-hero">
        <div className="company-detail-identity">
          <span className="company-detail-mark"><Building2 size={24} /></span>
          <div>
            <span className="eyebrow"><span className="eyebrow-line" /> COMPANY PROFILE</span>
            <h1>{company.companyName}</h1>
            <p>{company.industry} <span>·</span> <MapPin size={13} /> {company.location}</p>
          </div>
        </div>
        <div className="company-detail-actions">
          {canManage && !company.isArchived && (
            <Link className="company-secondary-button" to={`/companies/${company._id}/edit`}><Edit3 size={15} /> Edit company</Link>
          )}
          {canManage && !company.isArchived && (
            <button
              className="company-secondary-button company-button-danger"
              type="button"
              onClick={changeArchiveState}
              disabled={busy}
            >
              <RotateCcw size={15} /> {busy ? 'Working...' : 'Archive'}
            </button>
          )}
          {canRestore && company.isArchived && (
            <button className="company-primary-button" type="button" onClick={changeArchiveState} disabled={busy}>
              <RotateCcw size={15} /> {busy ? 'Working...' : 'Restore company'}
            </button>
          )}
          {!company.isArchived && (
            <Link className="company-secondary-button" to={`/demo-erp?companyId=${company._id}`}><MonitorPlay size={15} /> Tracking demo</Link>
          )}
        </div>
      </section>

      {company.isArchived && <div className="company-archive-notice"><RotateCcw size={15} /> This company is archived and hidden from active lists.</div>}

      <section className="company-detail-overview">
        <article className={`company-score-panel company-intent-${intentClass}`}>
          <div className="company-score-heading">
            <div><span className="eyebrow">BUYING INTENT</span><h2>Account signal</h2></div>
            <span className="company-score-value">{score}<small>/100</small></span>
          </div>
          <div className="company-score-track"><span style={{ width: `${score}%` }} /></div>
          <div className="company-score-footer">
            <span className={`company-intent-badge company-badge-${intentClass}`}>{company.intentClassification}</span>
            <span>System-calculated score</span>
          </div>
        </article>
        <article className="company-profile-panel">
          <span className="eyebrow">FIRMOGRAPHIC PROFILE</span>
          <div className="company-detail-facts">
            <div><span>Company size</span><strong>{company.companySize}</strong></div>
            <div><span>Employees</span><strong>{Number(company.employeeCount || 0).toLocaleString('en-IN')}</strong></div>
            <div><span>Annual revenue</span><strong>{formatRevenue(company.annualRevenue)}</strong></div>
            <div><span>Account status</span><strong className={`company-status company-status-${company.status.toLowerCase()}`}>{company.status}</strong></div>
          </div>
        </article>
      </section>

      <section className="company-detail-lower">
        <article className="company-detail-card">
          <div className="company-detail-card-heading"><UsersRound size={16} /><h2>Account ownership</h2></div>
          {assignee ? (
            <div className="company-owner">
              <span className="company-owner-avatar">{assignee.name?.slice(0, 1).toUpperCase() || 'R'}</span>
              <span><strong>{assignee.name}</strong><small>{assignee.email}</small></span>
            </div>
          ) : (
            <p className="company-muted-copy">No representative is assigned to this account.</p>
          )}
        </article>
        <article className="company-detail-card">
          <div className="company-detail-card-heading"><CalendarDays size={16} /><h2>Record details</h2></div>
          <div className="company-record-dates">
            <div><span>Added</span><strong>{formatDate(company.createdAt)}</strong></div>
            <div><span>Last updated</span><strong>{formatDate(company.updatedAt)}</strong></div>
            {company.website && (
              <div>
                <span>Website</span>
                {websiteUrl
                  ? <a href={websiteUrl} target="_blank" rel="noreferrer">{company.website}</a>
                  : <strong>{company.website}</strong>}
              </div>
            )}
          </div>
        </article>
      </section>
      <section className="company-detail-card company-activity-panel">
        <div className="company-detail-card-heading"><MonitorPlay size={16} /><h2>Recent buying-intent activity</h2></div>
        {activityError ? (
          <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={15} />{activityError}</div>
        ) : activitiesLoading ? (
          <p className="company-muted-copy" role="status">Loading recent activity...</p>
        ) : activities.length === 0 ? (
          <div className="company-activity-empty"><p className="company-muted-copy">No tracked activity yet.</p><Link className="company-text-button" to={`/demo-erp?companyId=${company._id}`}>Run the tracking demo</Link></div>
        ) : (
          <div className="company-activity-list">
            {activities.map((activity) => (
              <article className="company-activity-row" key={activity._id}>
                <span className="company-activity-dot" />
                <div><strong>{activityLabels[activity.eventType] || activity.eventType}</strong><small>{activity.visitedPage}</small><small>{activity.timestamp ? new Date(activity.timestamp).toLocaleString('en-IN') : 'Time not recorded'}</small>
                  {activity.metadata?.repeatVisitBonus && <small className="company-repeat-signal">Includes the +10 repeat-session bonus</small>}
                </div>
                <span className="company-activity-points">+{activity.scorePoints}</span>
              </article>
            ))}
          </div>
        )}
      </section>
      {user?.role === 'Sales Representative' && (
        <p className="company-detail-access"><UsersRound size={14} /> You can view accounts assigned to you. Company changes are managed by an Admin or Sales Manager.</p>
      )}
    </div>
  );
}
