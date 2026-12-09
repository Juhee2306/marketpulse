import { useEffect, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Filter, Search, ShieldAlert, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listCompanies } from '../api/companies.js';

const EMPTY_RESULT = { companies: [], pagination: { total: 0, pages: 0 } };
const INTENT_LEVELS = ['Low Intent', 'Medium Intent', 'High Intent'];

function getErrorMessage(error) {
  return error.response?.data?.message || 'Buying intent data could not be loaded.';
}

export default function IntentPage() {
  const [draft, setDraft] = useState({ search: '', intentClassification: '' });
  const [filters, setFilters] = useState(draft);
  const [result, setResult] = useState(EMPTY_RESULT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    listCompanies({
      page,
      limit: 12,
      sortBy: 'intentScore',
      sortOrder: 'desc',
      ...filters,
    })
      .then((data) => {
        if (active) {
          setResult(data);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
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

  function movePage(nextPage) {
    setLoading(true);
    setPage(nextPage);
  }

  return (
    <div className="intent-page">
      <div className="page-heading companies-heading">
        <div>
          <span className="eyebrow"><span className="eyebrow-line" /> ACCOUNT SIGNALS</span>
          <h1>Buying intent</h1>
          <p>Server-scored activity highlights companies showing purchase interest.</p>
        </div>
        <Link className="company-primary-button" to="/demo-erp"><Store size={16} /> Open tracking demo</Link>
      </div>

      <section className="intent-rule-strip" aria-label="Intent scoring rules">
        <div><strong>Low</strong><span>0–39</span></div>
        <div><strong>Medium</strong><span>40–69</span></div>
        <div><strong>High</strong><span>70–100</span></div>
        <p>Scores are calculated on the server, capped at 100, and include a +10 repeat-session bonus at most once in 30 days.</p>
      </section>

      <form className="company-filter-panel" onSubmit={applyFilters}>
        <div className="company-filter-title"><span><Filter size={15} /> Filter account signals</span><button type="button" className="company-text-button" onClick={() => {
          const clean = { search: '', intentClassification: '' };
          setLoading(true);
          setDraft(clean);
          setFilters(clean);
          setPage(1);
        }}>Reset filters</button></div>
        <div className="company-filter-grid">
          <label><span>Search company</span><div className="company-input-with-icon"><Search size={16} /><input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} maxLength={100} placeholder="Company, industry, or location" /></div></label>
          <label><span>Intent level</span><select value={draft.intentClassification} onChange={(event) => setDraft({ ...draft, intentClassification: event.target.value })}><option value="">All levels</option>{INTENT_LEVELS.map((level) => <option key={level}>{level}</option>)}</select></label>
          <button className="company-filter-submit" type="submit"><Filter size={15} /> Apply filters</button>
        </div>
      </form>

      <div className="companies-overview-line">
        <div className="companies-total"><Activity size={16} /><span><strong>{result.pagination.total}</strong> matching accounts</span></div>
        <span className="companies-live-label"><span /> Activity-backed company scores</span>
      </div>

      {error ? (
        <section className="company-state company-state-error" role="alert"><ShieldAlert size={22} /><h2>Intent data unavailable</h2><p>{error}</p></section>
      ) : loading ? (
        <section className="company-state" role="status">Loading buying intent...</section>
      ) : result.companies.length === 0 ? (
        <section className="company-state"><h2>No accounts match these filters</h2><p>Adjust the filters or add companies to the account directory.</p></section>
      ) : (
        <>
          <div className="intent-account-grid">
            {result.companies.map((company) => {
              const score = Math.max(0, Math.min(100, Number(company.intentScore) || 0));
              const level = company.intentClassification?.replace(' Intent', '').toLowerCase() || 'low';
              const ScoreIcon = score >= 70 ? ArrowUp : ArrowDown;
              return (
                <article className={`intent-account-card company-intent-${level}`} key={company._id}>
                  <div className="intent-account-heading">
                    <span className="company-row-mark"><Activity size={16} /></span>
                    <div><Link to={`/companies/${company._id}`}><strong>{company.companyName}</strong></Link><small>{company.industry} · {company.location}</small></div>
                    <span className={`company-intent-badge company-badge-${level}`}>{company.intentClassification}</span>
                  </div>
                  <div className="intent-account-score"><strong>{score}<small>/100</small></strong><span><ScoreIcon size={14} /> Current score</span></div>
                  <div className="company-score-track"><span style={{ width: `${score}%` }} /></div>
                  <div className="intent-account-footer">
                    <span>Updated {company.updatedAt ? new Date(company.updatedAt).toLocaleDateString('en-IN') : 'recently'}</span>
                    <Link to={`/companies/${company._id}`}>View activity</Link>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="company-pagination">
            <span>{result.pagination.total} accounts</span>
            <div>
              <button className="company-secondary-button company-page-button" type="button" disabled={page <= 1 || loading} onClick={() => movePage(page - 1)}><ChevronLeft size={14} /> Previous</button>
              <span>Page {page} of {Math.max(result.pagination.pages, 1)}</span>
              <button className="company-secondary-button company-page-button" type="button" disabled={page >= result.pagination.pages || loading} onClick={() => movePage(page + 1)}>Next <ChevronRight size={14} /></button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
