import { useEffect, useState } from 'react';
import { BriefcaseBusiness, Eye, Filter, Plus, Search, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listLeads } from '../api/leads.js';
import { listCompanies, getSalesRepresentatives } from '../api/companies.js';
import { useAuth } from '../auth/useAuth.js';

const STATUSES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Converted', 'Lost'];
const EMPTY_RESULT = { leads: [], pagination: { total: 0, pages: 0 } };
const ERROR_TEXT = (error) => error.response?.data?.message || 'Leads could not be loaded.';
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export default function LeadsPage() {
  const { user } = useAuth();
  const canCreate = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);
  const [draft, setDraft] = useState({ search: '', status: '', company: '', assignedTo: '' });
  const [filters, setFilters] = useState(draft);
  const [companies, setCompanies] = useState([]);
  const [reps, setReps] = useState([]);
  const [result, setResult] = useState(EMPTY_RESULT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    Promise.all([
      listCompanies({ limit: 100, sortBy: 'companyName', sortOrder: 'asc' }),
      ['Admin', 'Sales Manager'].includes(user?.role) ? getSalesRepresentatives() : Promise.resolve([]),
    ]).then(([companyData, representatives]) => {
      if (active) { setCompanies(companyData.companies); setReps(representatives); setOptionsError(''); }
    }).catch((requestError) => { if (active) { setCompanies([]); setReps([]); setOptionsError(ERROR_TEXT(requestError)); } });
    return () => { active = false; };
  }, [user?.role]);

  useEffect(() => {
    let active = true;
    listLeads({ page, limit: 12, ...filters })
      .then((data) => { if (active) { setResult(data); setError(''); } })
      .catch((requestError) => { if (active) setError(ERROR_TEXT(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters, page]);

  function apply(event) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setFilters({ ...draft });
  }

  function changePage(nextPage) {
    setLoading(true);
    setPage(nextPage);
  }

  return <div className="sales-module">
    <div className="page-heading companies-heading">
      <div><span className="eyebrow"><span className="eyebrow-line" /> REVENUE PIPELINE</span><h1>Leads</h1><p>Track opportunities, owners, follow-up notes, and estimated value.</p></div>
      {canCreate && <Link className="company-primary-button" to="/leads/new"><Plus size={16} /> Add lead</Link>}
    </div>
    <div className="companies-overview-line"><div className="companies-total"><BriefcaseBusiness size={16} /><span><strong>{result.pagination.total}</strong> leads</span></div><span className="companies-live-label"><span /> Pipeline values in INR</span></div>
    <form className="company-filter-panel" onSubmit={apply}>
      <div className="company-filter-title"><span><SlidersHorizontal size={15} /> Refine pipeline</span><button type="button" className="company-text-button" onClick={() => { const clean = { search: '', status: '', company: '', assignedTo: '' }; setLoading(true); setDraft(clean); setFilters(clean); setPage(1); }}>Reset filters</button></div>
      <div className="company-filter-grid">
        <label><span>Search title</span><div className="company-input-with-icon"><Search size={16} /><input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} placeholder="Lead or opportunity" maxLength={100} /></div></label>
        <label><span>Status</span><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">All statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label><span>Company</span><select value={draft.company} onChange={(event) => setDraft({ ...draft, company: event.target.value })}><option value="">All companies</option>{companies.map((company) => <option key={company._id} value={company._id}>{company.companyName}</option>)}</select></label>
        {reps.length > 0 && <label><span>Representative</span><select value={draft.assignedTo} onChange={(event) => setDraft({ ...draft, assignedTo: event.target.value })}><option value="">All representatives</option>{reps.map((rep) => <option key={rep._id} value={rep._id}>{rep.name}</option>)}</select></label>}
        <button className="company-filter-submit" type="submit"><Filter size={15} /> Apply filters</button>
      </div>
    </form>
    {optionsError && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />Filter options could not be loaded: {optionsError}</div>}
    {error ? <section className="company-state company-state-error" role="alert"><ShieldAlert size={22} /><h2>Leads unavailable</h2><p>{error}</p></section> : loading ? <section className="company-state" role="status">Loading leads...</section> : result.leads.length === 0 ? <section className="company-state"><h2>No leads found</h2><p>Create an opportunity to start tracking your sales pipeline.</p>{canCreate && <Link className="company-primary-button" to="/leads/new"><Plus size={15} /> Add lead</Link>}</section> : <>
      <div className="company-table-wrap"><table className="company-table"><thead><tr><th>Opportunity</th><th>Company / contact</th><th>Status</th><th>Representative</th><th>Estimated value (INR)</th><th /></tr></thead><tbody>
        {result.leads.map((lead) => <tr key={lead._id}>
          <td><Link className="company-name-link" to={`/leads/${lead._id}`}><span className="company-row-mark"><BriefcaseBusiness size={15} /></span><span><strong>{lead.title}</strong></span></Link></td>
          <td className="company-assignee"><span>{lead.company?.companyName || '—'}</span><small>{lead.contact ? `${lead.contact.firstName} ${lead.contact.lastName}` : 'No contact linked'}</small></td>
          <td><span className={`lead-status-badge lead-status-${lead.status?.toLowerCase()}`}>{lead.status}</span></td>
          <td>{lead.assignedTo?.name || 'Unassigned'}</td><td className="company-revenue">{currency.format(lead.estimatedValue || 0)}</td>
          <td><div className="company-row-actions"><Link className="company-icon-action" to={`/leads/${lead._id}`} aria-label={`View ${lead.title}`}><Eye size={15} /></Link>{canCreate && <Link className="company-icon-action" to={`/leads/${lead._id}/edit`} aria-label={`Edit ${lead.title}`}><SlidersHorizontal size={15} /></Link>}</div></td>
        </tr>)}
      </tbody></table></div>
      <div className="company-pagination"><span>{result.pagination.total} leads</span><div><button className="company-secondary-button company-page-button" type="button" disabled={page <= 1 || loading} onClick={() => changePage(page - 1)}>Previous</button><span>Page {page} of {Math.max(result.pagination.pages, 1)}</span><button className="company-secondary-button company-page-button" type="button" disabled={page >= result.pagination.pages || loading} onClick={() => changePage(page + 1)}>Next</button></div></div>
    </>}
  </div>;
}
