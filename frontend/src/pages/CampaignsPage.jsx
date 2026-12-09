import { useEffect, useState } from 'react';
import { Eye, Filter, Megaphone, Plus, Search, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listCampaigns } from '../api/campaigns.js';
import { useAuth } from '../auth/useAuth.js';

const EMPTY_RESULT = { campaigns: [], pagination: { total: 0, pages: 0 } };
const STATUSES = ['Draft', 'Active', 'Completed'];
const ERROR_TEXT = (error) => error.response?.data?.message || 'Campaigns could not be loaded.';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function progressPercent(campaign) {
  if (!campaign.conversionTarget) return 0;
  return Math.min(100, (campaign.conversionCount / campaign.conversionTarget) * 100);
}

export default function CampaignsPage() {
  const { user } = useAuth();
  const canManage = ['Admin', 'Marketing Manager'].includes(user?.role);
  const [draft, setDraft] = useState({ search: '', status: '' });
  const [filters, setFilters] = useState(draft);
  const [result, setResult] = useState(EMPTY_RESULT);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listCampaigns({ page, limit: 12, ...filters })
      .then((data) => {
        if (active) {
          setResult(data);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(ERROR_TEXT(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, page]);

  function applyFilters(event) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setFilters({ ...draft });
  }

  function resetFilters() {
    const clean = { search: '', status: '' };
    setLoading(true);
    setDraft(clean);
    setFilters(clean);
    setPage(1);
  }

  function changePage(nextPage) {
    setLoading(true);
    setPage(nextPage);
  }

  return <div className="sales-module">
    <div className="page-heading companies-heading">
      <div>
        <span className="eyebrow"><span className="eyebrow-line" /> AUDIENCE ACTIVATION</span>
        <h1>Campaigns</h1>
        <p>Build focused account audiences and track lead outcomes against your conversion target.</p>
      </div>
      {canManage && <Link className="company-primary-button" to="/campaigns/new"><Plus size={16} /> Create campaign</Link>}
    </div>
    <div className="companies-overview-line">
      <div className="companies-total"><Megaphone size={16} /><span><strong>{result.pagination.total}</strong> campaigns</span></div>
      <span className="companies-live-label"><span /> Outcomes derived from linked leads</span>
    </div>
    <form className="company-filter-panel" onSubmit={applyFilters}>
      <div className="company-filter-title">
        <span><SlidersHorizontal size={15} /> Refine campaigns</span>
        <button type="button" className="company-text-button" onClick={resetFilters}>Reset filters</button>
      </div>
      <div className="company-filter-grid campaign-filter-grid">
        <label>
          <span>Search campaigns</span>
          <div className="company-input-with-icon"><Search size={16} /><input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} placeholder="Name, industry, or location" maxLength={100} /></div>
        </label>
        <label><span>Status</span><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">All statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
        <button className="company-filter-submit" type="submit"><Filter size={15} /> Apply filters</button>
      </div>
    </form>
    {error ? <section className="company-state company-state-error" role="alert"><ShieldAlert size={22} /><h2>Campaigns unavailable</h2><p>{error}</p></section>
      : loading ? <section className="company-state" role="status">Loading campaigns...</section>
        : result.campaigns.length === 0 ? <section className="company-state"><h2>No campaigns found</h2><p>{canManage ? 'Create a campaign to start activating target accounts.' : 'There are no campaigns available for your workspace.'}</p>{canManage && <Link className="company-primary-button" to="/campaigns/new"><Plus size={15} /> Create campaign</Link>}</section>
          : <>
            <div className="company-table-wrap">
              <table className="company-table campaign-table">
                <thead><tr><th>Campaign</th><th>Audience</th><th>Schedule</th><th>Status</th><th>Accounts</th><th>Enquiries</th><th>Conversions</th><th /></tr></thead>
                <tbody>{result.campaigns.map((campaign) => <tr key={campaign._id}>
                  <td><Link className="company-name-link" to={`/campaigns/${campaign._id}`}><span className="company-row-mark"><Megaphone size={15} /></span><span><strong>{campaign.campaignName}</strong></span></Link></td>
                  <td className="campaign-audience">{[campaign.targetIndustry || 'Any industry', campaign.targetLocation || 'Any location'].join(' · ')}</td>
                  <td className="campaign-date-range">{formatDate(campaign.startDate)}<small>to {formatDate(campaign.endDate)}</small></td>
                  <td><span className={`campaign-status-badge campaign-status-${campaign.status?.toLowerCase()}`}>{campaign.status}</span>{campaign.isArchived && <small className="campaign-archived-label">Archived</small>}</td>
                  <td><strong className="campaign-count">{campaign.targetedCompanyCount || 0}</strong></td>
                  <td><strong className="campaign-count">{campaign.enquiryCount || 0}</strong></td>
                  <td><div className="campaign-table-progress"><strong>{campaign.conversionCount || 0}<small> / {campaign.conversionTarget}</small></strong><div className="campaign-progress-track"><span style={{ width: `${progressPercent(campaign)}%` }} /></div></div></td>
                  <td><Link className="company-icon-action" to={`/campaigns/${campaign._id}`} aria-label={`View ${campaign.campaignName}`}><Eye size={15} /></Link></td>
                </tr>)}</tbody>
              </table>
            </div>
            <div className="company-pagination">
              <span>{result.pagination.total} campaigns</span>
              <div><button className="company-secondary-button company-page-button" type="button" disabled={page <= 1 || loading} onClick={() => changePage(page - 1)}>Previous</button><span>Page {page} of {Math.max(result.pagination.pages, 1)}</span><button className="company-secondary-button company-page-button" type="button" disabled={page >= result.pagination.pages || loading} onClick={() => changePage(page + 1)}>Next</button></div>
            </div>
          </>}
  </div>;
}
