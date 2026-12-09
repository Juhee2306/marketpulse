import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Edit3,
  MapPin,
  Megaphone,
  Plus,
  ShieldAlert,
  Target,
  Trash2,
  UsersRound,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addCampaignCompany,
  archiveCampaign,
  getCampaign,
  removeCampaignCompany,
} from '../api/campaigns.js';
import { listCompanies } from '../api/companies.js';
import { useAuth } from '../auth/useAuth.js';

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function isEligible(company, campaign) {
  const matches = (left, right) => !right || left?.trim().toLowerCase() === right.trim().toLowerCase();
  return !company.isArchived
    && matches(company.industry, campaign.targetIndustry)
    && matches(company.location, campaign.targetLocation)
    && (!campaign.targetCompanySizes?.length || campaign.targetCompanySizes.includes(company.companySize))
    && Number(company.intentScore || 0) >= Number(campaign.minimumIntentScore || 0);
}

export default function CampaignDetailPage() {
  const { campaignId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = ['Admin', 'Marketing Manager'].includes(user?.role);
  const canManageTargets = ['Admin', 'Marketing Manager', 'Sales Manager'].includes(user?.role);
  const [campaign, setCampaign] = useState(null);
  const [loadedId, setLoadedId] = useState('');
  const loading = loadedId !== campaignId;
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [companySearch, setCompanySearch] = useState('');
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [companiesLoading, setCompaniesLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getCampaign(campaignId)
      .then((record) => {
        if (active) {
          setCampaign(record);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, 'Campaign could not be loaded.'));
      })
      .finally(() => {
        if (active) setLoadedId(campaignId);
      });
    return () => {
      active = false;
    };
  }, [campaignId]);

  useEffect(() => {
    if (!canManageTargets || !campaign || campaign.isArchived) return undefined;
    let active = true;
    listCompanies({ limit: 100, search: companySearch, sortBy: 'companyName', sortOrder: 'asc' })
      .then((data) => {
        if (active) setCompanies(data.companies);
      })
      .catch((requestError) => {
        if (active) setActionError(getErrorMessage(requestError, 'Eligible companies could not be loaded.'));
      })
      .finally(() => {
        if (active) setCompaniesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [campaign, canManageTargets, companySearch]);

  const targetedIds = useMemo(() => new Set(
    campaign?.targetCompanies?.map((record) => String(record.company?._id || record.company)) || []
  ), [campaign]);
  const eligibleCompanies = companies.filter((company) => (
    !targetedIds.has(String(company._id)) && campaign && isEligible(company, campaign)
  ));
  const conversionProgress = campaign?.conversionTarget
    ? Math.min(100, (campaign.conversionCount / campaign.conversionTarget) * 100)
    : 0;

  async function addCompany(event) {
    event.preventDefault();
    if (!selectedCompany) return;
    setBusy(true);
    setActionError('');
    try {
      setCampaign(await addCampaignCompany(campaignId, selectedCompany));
      setSelectedCompany('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Company could not be added.'));
    } finally {
      setBusy(false);
    }
  }

  async function removeCompany(companyId) {
    setBusy(true);
    setActionError('');
    try {
      setCampaign(await removeCampaignCompany(campaignId, companyId));
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Company could not be removed.'));
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    setBusy(true);
    setActionError('');
    try {
      await archiveCampaign(campaignId);
      navigate('/campaigns', { replace: true });
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Campaign could not be archived.'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <section className="company-state" role="status">Loading campaign profile...</section>;
  if (error || !campaign) return <section className="company-state company-state-error" role="alert"><ShieldAlert size={22} /><h2>Campaign unavailable</h2><p>{error || 'Campaign not found.'}</p><Link className="company-secondary-button" to="/campaigns"><ArrowLeft size={15} /> Back to campaigns</Link></section>;

  return <div className="company-detail-page">
    <Link className="company-back-link" to="/campaigns"><ArrowLeft size={15} /> All campaigns</Link>
    {campaign.isArchived && <div className="company-archive-notice"><ShieldAlert size={15} />This campaign is archived and hidden from normal campaign lists.</div>}
    <section className="company-detail-hero">
      <div className="company-detail-identity"><span className="company-detail-mark"><Megaphone size={24} /></span><div><span className="eyebrow"><span className="eyebrow-line" /> CAMPAIGN PROFILE</span><h1>{campaign.campaignName}</h1><p>{campaign.targetIndustry || 'All industries'} <span>·</span> {campaign.targetLocation || 'All locations'}</p></div></div>
      <div className="company-detail-actions">
        <span className={`campaign-status-badge campaign-status-${campaign.status?.toLowerCase()}`}>{campaign.status}</span>
        {canManage && !campaign.isArchived && <><Link className="company-secondary-button" to={`/campaigns/${campaignId}/edit`}><Edit3 size={15} /> Edit campaign</Link><button className="company-secondary-button company-button-danger" type="button" onClick={archive} disabled={busy}><Trash2 size={15} /> Archive</button></>}
      </div>
    </section>
    {actionError && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{actionError}</div>}
    {campaign.description && <p className="campaign-description">{campaign.description}</p>}
    <section className="campaign-metric-grid">
      <article className="campaign-metric-card"><span><Building2 size={15} /> TARGETED ACCOUNTS</span><strong>{campaign.targetedCompanyCount || 0}</strong><small>Companies in this audience</small></article>
      <article className="campaign-metric-card"><span><UsersRound size={15} /> ENQUIRIES</span><strong>{campaign.enquiryCount || 0}</strong><small>Leads linked to this campaign</small></article>
      <article className="campaign-metric-card"><span><Target size={15} /> CONVERSIONS</span><strong>{campaign.conversionCount || 0}<small> / {campaign.conversionTarget} target</small></strong><div className="campaign-progress-track"><span style={{ width: `${conversionProgress}%` }} /></div></article>
      <article className="campaign-metric-card"><span><CalendarDays size={15} /> CAMPAIGN WINDOW</span><strong className="campaign-window">{formatDate(campaign.startDate)}</strong><small>through {formatDate(campaign.endDate)}</small></article>
    </section>
    <section className="campaign-audience-summary">
      <div><span><MapPin size={14} /> TARGETING RULES</span><p>{campaign.targetIndustry || 'Any industry'} · {campaign.targetLocation || 'Any location'} · {campaign.targetCompanySizes?.length ? campaign.targetCompanySizes.join(', ') : 'Any size'} · Minimum intent {campaign.minimumIntentScore || 0}</p></div>
      <div className="campaign-conversion-progress"><span>CONVERSION TARGET PROGRESS</span><div><span className="campaign-progress-track"><i style={{ width: `${conversionProgress}%` }} /></span><strong>{campaign.conversionTarget ? `${Math.round((campaign.conversionCount / campaign.conversionTarget) * 100)}%` : 'No target'}</strong></div></div>
    </section>
    <section className="campaign-target-section">
      <div className="campaign-section-heading"><div><span className="eyebrow">ACCOUNT AUDIENCE</span><h2>Target companies</h2><p>Only active companies matching the campaign criteria can be added.</p></div><span className="campaign-target-count">{campaign.targetedCompanyCount || 0} accounts</span></div>
      {canManageTargets && !campaign.isArchived && <form className="campaign-add-target" onSubmit={addCompany}>
        <label htmlFor="campaign-company-search">Find an eligible company</label>
        <input id="campaign-company-search" value={companySearch} onChange={(event) => { setCompaniesLoading(true); setCompanySearch(event.target.value); }} placeholder="Search company, industry, or location" maxLength={100} />
        <select value={selectedCompany} onChange={(event) => setSelectedCompany(event.target.value)} disabled={companiesLoading || eligibleCompanies.length === 0}>
          <option value="">{companiesLoading ? 'Loading companies...' : eligibleCompanies.length ? 'Select an eligible company' : 'No matching companies available'}</option>
          {eligibleCompanies.map((company) => <option key={company._id} value={company._id}>{company.companyName} · {company.industry} · {company.intentScore} intent</option>)}
        </select>
        <button className="company-primary-button" type="submit" disabled={busy || !selectedCompany}><Plus size={15} /> Add target</button>
      </form>}
      {campaign.targetCompanies?.length ? <div className="campaign-target-list">{campaign.targetCompanies.map((record) => {
        const company = record.company;
        const companyId = String(company?._id || company || '');
        return <article className="campaign-target-row" key={record._id}>
          <span className="company-row-mark"><Building2 size={15} /></span>
          <div className="campaign-target-company"><Link to={companyId ? `/companies/${companyId}` : '#'}>{company?.companyName || 'Company unavailable'}</Link><small>{company ? `${company.industry} · ${company.location} · ${company.companySize} · ${company.intentScore} intent` : 'Company record unavailable'}</small></div>
          {company?.isArchived && <span className="campaign-archived-label">Company archived</span>}
          {canManageTargets && !campaign.isArchived && companyId && <button className="company-icon-action campaign-remove-target" type="button" disabled={busy} onClick={() => removeCompany(companyId)} aria-label={`Remove ${company.companyName} from campaign`}><Trash2 size={15} /></button>}
        </article>;
      })}</div> : <div className="company-state campaign-empty-targets"><h3>No target companies yet</h3><p>Use the targeting rules to select matching companies for this campaign.</p></div>}
    </section>
  </div>;
}
