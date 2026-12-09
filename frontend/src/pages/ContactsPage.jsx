import { useEffect, useState } from 'react';
import { ContactRound, Eye, Filter, Plus, Search, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listContacts } from '../api/contacts.js';
import { listCompanies } from '../api/companies.js';
import { useAuth } from '../auth/useAuth.js';

const EMPTY_RESULT = { contacts: [], pagination: { total: 0, pages: 0 } };
const ERROR_TEXT = (error) => error.response?.data?.message || 'Contacts could not be loaded.';

export default function ContactsPage() {
  const { user } = useAuth();
  const canCreate = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);
  const [draft, setDraft] = useState({ search: '', company: '' });
  const [filters, setFilters] = useState(draft);
  const [companies, setCompanies] = useState([]);
  const [result, setResult] = useState(EMPTY_RESULT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    listCompanies({ limit: 100, sortBy: 'companyName', sortOrder: 'asc' })
      .then((data) => { if (active) { setCompanies(data.companies); setOptionsError(''); } })
      .catch((requestError) => { if (active) { setCompanies([]); setOptionsError(ERROR_TEXT(requestError)); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    listContacts({ page, limit: 12, ...filters })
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

  return (
    <div className="sales-module">
      <div className="page-heading companies-heading">
        <div><span className="eyebrow"><span className="eyebrow-line" /> PEOPLE BEHIND THE ACCOUNT</span><h1>Contacts</h1><p>Keep company relationships and contact details connected.</p></div>
        {canCreate && <Link className="company-primary-button" to="/contacts/new"><Plus size={16} /> Add contact</Link>}
      </div>
      <div className="companies-overview-line"><div className="companies-total"><ContactRound size={16} /><span><strong>{result.pagination.total}</strong> contacts</span></div><span className="companies-live-label"><span /> Live records</span></div>
      <form className="company-filter-panel" onSubmit={apply}>
        <div className="company-filter-title"><span><SlidersHorizontal size={15} /> Find contacts</span><button type="button" className="company-text-button" onClick={() => { setLoading(true); setDraft({ search: '', company: '' }); setFilters({ search: '', company: '' }); setPage(1); }}>Reset filters</button></div>
        <div className="company-filter-grid">
          <label><span>Search</span><div className="company-input-with-icon"><Search size={16} /><input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} placeholder="Name, email, designation" maxLength={100} /></div></label>
          <label><span>Company</span><select value={draft.company} onChange={(event) => setDraft({ ...draft, company: event.target.value })}><option value="">All companies</option>{companies.map((company) => <option key={company._id} value={company._id}>{company.companyName}</option>)}</select></label>
          <button className="company-filter-submit" type="submit"><Filter size={15} /> Apply filters</button>
        </div>
      </form>
      {optionsError && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />Company filter options could not be loaded: {optionsError}</div>}
      {error ? <section className="company-state company-state-error" role="alert"><ShieldAlert size={22} /><h2>Contacts unavailable</h2><p>{error}</p></section> : loading ? <section className="company-state" role="status">Loading contacts...</section> : result.contacts.length === 0 ? <section className="company-state"><h2>No contacts found</h2><p>Create a contact and associate them with a company.</p>{canCreate && <Link className="company-primary-button" to="/contacts/new"><Plus size={15} /> Add contact</Link>}</section> : <>
        <div className="company-table-wrap"><table className="company-table"><thead><tr><th>Contact</th><th>Company</th><th>Designation</th><th>Email / phone</th><th /></tr></thead><tbody>
          {result.contacts.map((contact) => <tr key={contact._id}>
            <td><Link className="company-name-link" to={`/contacts/${contact._id}`}><span className="company-row-mark"><ContactRound size={15} /></span><span><strong>{contact.firstName} {contact.lastName}</strong></span></Link></td>
            <td>{contact.company?.companyName || '—'}</td><td>{contact.designation || '—'}</td><td className="company-assignee"><span>{contact.email || '—'}</span><small>{contact.phone || ''}</small></td>
            <td><div className="company-row-actions"><Link className="company-icon-action" to={`/contacts/${contact._id}`} aria-label={`View ${contact.firstName} ${contact.lastName}`}><Eye size={15} /></Link>{canCreate && <Link className="company-icon-action" to={`/contacts/${contact._id}/edit`} aria-label={`Edit ${contact.firstName} ${contact.lastName}`}><SlidersHorizontal size={15} /></Link>}</div></td>
          </tr>)}
        </tbody></table></div>
        <div className="company-pagination"><span>{result.pagination.total} contacts</span><div><button className="company-secondary-button company-page-button" type="button" disabled={page <= 1 || loading} onClick={() => changePage(page - 1)}>Previous</button><span>Page {page} of {Math.max(result.pagination.pages, 1)}</span><button className="company-secondary-button company-page-button" type="button" disabled={page >= result.pagination.pages || loading} onClick={() => changePage(page + 1)}>Next</button></div></div>
      </>}
    </div>
  );
}
