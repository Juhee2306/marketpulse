import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { archiveCompany, listCompanies, restoreCompany } from '../api/companies.js';
import { useAuth } from '../auth/useAuth.js';

const PAGE_LIMIT = 12;

const initialFilters = {
  search: '',
  industry: '',
  location: '',
  companySize: '',
  status: '',
  intentClassification: '',
  sortBy: 'intentScore',
  sortOrder: 'desc',
};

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

function IntentIndicator({ company }) {
  const score = Math.max(0, Math.min(100, Number(company.intentScore) || 0));
  const intentClass = company.intentClassification === 'High Intent'
    ? 'high'
    : company.intentClassification === 'Medium Intent'
      ? 'medium'
      : 'low';

  return (
    <div className={`company-intent company-intent-${intentClass}`}>
      <div className="company-intent-copy">
        <strong>{score}</strong>
        <span>{company.intentClassification}</span>
      </div>
      <span className="company-intent-track" aria-label={`Intent score ${score} out of 100`}>
        <span style={{ width: `${score}%` }} />
      </span>
    </div>
  );
}

function getAssigneeName(assignedTo) {
  if (!assignedTo) return 'Unassigned';
  return typeof assignedTo === 'object' ? assignedTo.name || 'Assigned' : 'Assigned';
}

export default function CompaniesPage() {
  const { user } = useAuth();
  const canManage = ['Admin', 'Sales Manager'].includes(user?.role);
  const canRestore = user?.role === 'Admin';
  const [filters, setFilters] = useState(initialFilters);
  const [draft, setDraft] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [showArchived, setShowArchived] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ companies: [], pagination: { total: 0, pages: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionId, setActionId] = useState('');

  useEffect(() => {
    let active = true;

    const params = {
      page,
      limit: PAGE_LIMIT,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
      ...(filters.search ? { search: filters.search } : {}),
      ...(filters.industry ? { industry: filters.industry } : {}),
      ...(filters.location ? { location: filters.location } : {}),
      ...(filters.companySize ? { companySize: filters.companySize } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.intentClassification ? { intentClassification: filters.intentClassification } : {}),
      ...(showArchived ? { archived: 'true' } : {}),
    };

    listCompanies(params)
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, 'Companies could not be loaded. Try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, page, showArchived, refreshKey]);

  function applyFilters(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setPage(1);
    setFilters({ ...draft });
    setNotice('');
  }

  function updateDraft(event) {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
  }

  function changeSort(sortBy) {
    setLoading(true);
    setError('');
    const nextOrder = filters.sortBy === sortBy && filters.sortOrder === 'asc' ? 'desc' : 'asc';
    const nextFilters = { ...filters, sortBy, sortOrder: nextOrder };
    setFilters(nextFilters);
    setDraft((current) => ({ ...current, sortBy, sortOrder: nextOrder }));
    setPage(1);
  }

  async function handleArchive(company) {
    if (!window.confirm(`Archive ${company.companyName}? It will be hidden from active company lists.`)) return;
    setActionId(String(company._id));
    setActionError('');
    setNotice('');
    try {
      await archiveCompany(company._id);
      setNotice(`${company.companyName} was archived.`);
      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Company could not be archived.'));
    } finally {
      setActionId('');
    }
  }

  async function handleRestore(company) {
    setActionId(String(company._id));
    setActionError('');
    setNotice('');
    try {
      await restoreCompany(company._id);
      setNotice(`${company.companyName} was restored.`);
      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Company could not be restored.'));
    } finally {
      setActionId('');
    }
  }

  function resetFilters() {
    setLoading(true);
    setError('');
    setDraft(initialFilters);
    setFilters(initialFilters);
    setPage(1);
  }

  const { companies, pagination } = result;
  const sortIcon = filters.sortOrder === 'asc' ? ArrowUp : ArrowDown;
  const SortIcon = sortIcon;

  return (
    <div className="companies-page">
      <div className="page-heading companies-heading">
        <div>
          <span className="eyebrow"><span className="eyebrow-line" /> ACCOUNT INTELLIGENCE</span>
          <h1>Companies</h1>
          <p>Understand account fit, ownership, and buying intent across your market.</p>
        </div>
        {canManage && (
          <Link className="company-primary-button" to="/companies/new">
            <Plus size={16} /> Add company
          </Link>
        )}
      </div>

      <div className="companies-overview-line">
        <div className="companies-total">
          <Building2 size={16} />
          <span><strong>{pagination.total}</strong> {showArchived ? 'archived accounts' : 'active accounts'}</span>
        </div>
        <span className="companies-live-label"><span /> Live company records</span>
      </div>

      {canRestore && (
        <div className="company-list-mode" role="group" aria-label="Company archive view">
          <button
            type="button"
            className={!showArchived ? 'company-mode-active' : ''}
            aria-pressed={!showArchived}
            onClick={() => {
            setLoading(true);
            setError('');
              setShowArchived(false);
              setPage(1);
              setNotice('');
            }}
          >
            Active
          </button>
          <button
            type="button"
            className={showArchived ? 'company-mode-active' : ''}
            aria-pressed={showArchived}
            onClick={() => {
              setLoading(true);
              setError('');
              setShowArchived(true);
              setPage(1);
              setNotice('');
            }}
          >
            Archived
          </button>
        </div>
      )}

      <form className="company-filter-panel" onSubmit={applyFilters}>
        <div className="company-filter-title">
          <span><SlidersHorizontal size={15} /> Refine accounts</span>
          <button type="button" className="company-text-button" onClick={resetFilters}>Reset filters</button>
        </div>
        <div className="company-filter-grid">
          <label className="company-search-field">
            <span>Search</span>
            <div className="company-input-with-icon">
              <Search size={16} />
              <input
                name="search"
                value={draft.search}
                onChange={updateDraft}
                placeholder="Company, industry, or location"
                maxLength={100}
              />
            </div>
          </label>
          <label>
            <span>Industry</span>
            <input name="industry" value={draft.industry} onChange={updateDraft} placeholder="Any industry" maxLength={100} />
          </label>
          <label>
            <span>Location</span>
            <input name="location" value={draft.location} onChange={updateDraft} placeholder="Any location" maxLength={100} />
          </label>
          <label>
            <span>Company size</span>
            <select name="companySize" value={draft.companySize} onChange={updateDraft}>
              <option value="">All sizes</option>
              <option value="Small">Small</option>
              <option value="Medium">Medium</option>
              <option value="Large">Large</option>
            </select>
          </label>
          <label>
            <span>Account status</span>
            <select name="status" value={draft.status} onChange={updateDraft}>
              <option value="">All statuses</option>
              <option value="Prospect">Prospect</option>
              <option value="Customer">Customer</option>
              <option value="Inactive">Inactive</option>
            </select>
          </label>
          <label>
            <span>Buying intent</span>
            <select name="intentClassification" value={draft.intentClassification} onChange={updateDraft}>
              <option value="">All intent levels</option>
              <option value="High Intent">High intent</option>
              <option value="Medium Intent">Medium intent</option>
              <option value="Low Intent">Low intent</option>
            </select>
          </label>
          <label>
            <span>Sort by</span>
            <select name="sortBy" value={draft.sortBy} onChange={updateDraft}>
              <option value="intentScore">Intent score</option>
              <option value="annualRevenue">Annual revenue</option>
              <option value="companyName">Company name</option>
              <option value="createdAt">Date added</option>
            </select>
          </label>
          <button className="company-filter-submit" type="submit"><Filter size={15} /> Apply filters</button>
        </div>
      </form>

      {(notice || actionError) && (
        <div className={`company-feedback ${actionError ? 'company-feedback-error' : ''}`} role={actionError ? 'alert' : 'status'}>
          {actionError ? <ShieldAlert size={16} /> : <RotateCcw size={15} />}
          <span>{actionError || notice}</span>
          {actionError && <button type="button" onClick={() => setActionError('')} aria-label="Dismiss error">×</button>}
        </div>
      )}

      {error ? (
        <section className="company-state company-state-error" role="alert">
          <ShieldAlert size={22} />
          <h2>Company data unavailable</h2>
          <p>{error}</p>
          <button
            className="company-secondary-button"
            type="button"
            onClick={() => {
              setLoading(true);
              setError('');
              setRefreshKey((current) => current + 1);
            }}
          >
            Try again
          </button>
        </section>
      ) : loading ? (
        <section className="company-state" role="status"><span className="loading-mark" /> Loading company records...</section>
      ) : companies.length === 0 ? (
        <section className="company-state">
          <span className="company-empty-icon"><Building2 size={22} /></span>
          <h2>{showArchived ? 'No archived companies' : 'No accounts match this view'}</h2>
          <p>{showArchived ? 'Archived accounts will appear here.' : 'Try adjusting the filters or add a company to start building your account view.'}</p>
          {canManage && !showArchived && (
            <Link className="company-primary-button" to="/companies/new"><Plus size={16} /> Add company</Link>
          )}
        </section>
      ) : (
        <>
          <div className="company-table-wrap">
            <table className="company-table">
              <thead>
                <tr>
                  <th><button type="button" onClick={() => changeSort('companyName')}>Company {filters.sortBy === 'companyName' && <SortIcon size={12} />}</button></th>
                  <th>Account profile</th>
                  <th><button type="button" onClick={() => changeSort('intentScore')}>Buying intent {filters.sortBy === 'intentScore' && <SortIcon size={12} />}</button></th>
                  <th><button type="button" onClick={() => changeSort('annualRevenue')}>Annual revenue {filters.sortBy === 'annualRevenue' && <SortIcon size={12} />}</button></th>
                  <th>Assigned representative</th>
                  <th><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {companies.map((company) => (
                  <tr key={company._id}>
                    <td>
                      <Link className="company-name-link" to={`/companies/${company._id}`}>
                        <span className="company-row-mark"><Building2 size={16} /></span>
                        <span><strong>{company.companyName}</strong><small>{company.website || 'Website not provided'}</small></span>
                      </Link>
                    </td>
                    <td className="company-profile-cell">
                      <span>{company.industry}</span>
                      <small><MapPin size={12} /> {company.location}</small>
                      <small>{company.companySize} · {Number(company.employeeCount || 0).toLocaleString('en-IN')} employees</small>
                    </td>
                    <td><IntentIndicator company={company} /></td>
                    <td className="company-revenue">{formatRevenue(company.annualRevenue)}</td>
                    <td className="company-assignee">
                      <span>{getAssigneeName(company.assignedTo)}</span>
                      {company.assignedTo?.email && <small>{company.assignedTo.email}</small>}
                    </td>
                    <td>
                      <div className="company-row-actions">
                        <Link className="company-icon-action" to={`/companies/${company._id}`} aria-label={`View ${company.companyName}`} title="View company">
                          <Eye size={15} />
                        </Link>
                        {canManage && !showArchived && (
                          <>
                            <Link className="company-icon-action" to={`/companies/${company._id}/edit`} aria-label={`Edit ${company.companyName}`} title="Edit company">
                              <SlidersHorizontal size={15} />
                            </Link>
                            <button
                              className="company-icon-action company-action-danger"
                              type="button"
                              onClick={() => handleArchive(company)}
                              disabled={actionId === String(company._id)}
                              aria-label={`Archive ${company.companyName}`}
                              title="Archive company"
                            >
                              <RotateCcw size={15} />
                            </button>
                          </>
                        )}
                        {canRestore && showArchived && (
                          <button
                            className="company-icon-action"
                            type="button"
                            onClick={() => handleRestore(company)}
                            disabled={actionId === String(company._id)}
                            aria-label={`Restore ${company.companyName}`}
                            title="Restore company"
                          >
                            <RotateCcw size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="company-pagination">
            <span>Showing <strong>{Math.min((page - 1) * PAGE_LIMIT + 1, pagination.total)}–{Math.min(page * PAGE_LIMIT, pagination.total)}</strong> of <strong>{pagination.total}</strong></span>
            <div>
              <button
                type="button"
                className="company-secondary-button company-page-button"
                disabled={page <= 1 || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current - 1);
                }}
              >
                <ChevronLeft size={15} /> Previous
              </button>
              <span>Page {page} of {Math.max(pagination.pages, 1)}</span>
              <button
                type="button"
                className="company-secondary-button company-page-button"
                disabled={page >= pagination.pages || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current + 1);
                }}
              >
                Next <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
