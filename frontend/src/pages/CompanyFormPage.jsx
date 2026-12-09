import { useEffect, useState } from 'react';
import { ArrowLeft, Building2, Save, ShieldAlert } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  createCompany,
  getCompany,
  getSalesRepresentatives,
  updateCompany,
} from '../api/companies.js';
import { useAuth } from '../auth/useAuth.js';

const blankForm = {
  companyName: '',
  website: '',
  industry: '',
  location: '',
  employeeCount: '0',
  annualRevenue: '0',
  companySize: 'Small',
  status: 'Prospect',
  assignedTo: '',
};

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

function getAssigneeId(assignedTo) {
  return typeof assignedTo === 'object' && assignedTo ? String(assignedTo._id) : String(assignedTo || '');
}

export default function CompanyFormPage() {
  const { companyId } = useParams();
  const isEditing = Boolean(companyId);
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = ['Admin', 'Sales Manager'].includes(user?.role);
  const [form, setForm] = useState(blankForm);
  const [companyState, setCompanyState] = useState({ key: '', value: null });
  const companyKey = companyId || 'new';
  const company = companyState.key === companyKey ? companyState.value : null;
  const [representatives, setRepresentatives] = useState([]);
  const loadKey = `${companyId || 'new'}:${user?.role || ''}`;
  const [loadedKey, setLoadedKey] = useState('');
  const loading = loadedKey !== loadKey;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const requests = [
      canManage ? getSalesRepresentatives() : Promise.resolve([]),
      isEditing ? getCompany(companyId) : Promise.resolve(null),
    ];

    Promise.all(requests)
      .then(([salesReps, loadedCompany]) => {
        if (!active) return;
        setError('');
        setRepresentatives(salesReps);
        setCompanyState({ key: companyKey, value: loadedCompany });
        if (loadedCompany) {
          setForm({
            companyName: loadedCompany.companyName || '',
            website: loadedCompany.website || '',
            industry: loadedCompany.industry || '',
            location: loadedCompany.location || '',
            employeeCount: String(loadedCompany.employeeCount ?? 0),
            annualRevenue: String(loadedCompany.annualRevenue ?? 0),
            companySize: loadedCompany.companySize || 'Small',
            status: loadedCompany.status || 'Prospect',
            assignedTo: getAssigneeId(loadedCompany.assignedTo),
          });
          if (loadedCompany.isArchived) {
            setError('Archived companies cannot be edited. Restore the company first.');
          }
        } else {
          setForm(blankForm);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getErrorMessage(requestError, 'Company details could not be loaded.'));
          if (!isEditing) setForm(blankForm);
        }
      })
      .finally(() => {
        if (active) setLoadedKey(loadKey);
      });

    return () => {
      active = false;
    };
  }, [canManage, companyId, companyKey, isEditing, loadKey]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submitForm(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      companyName: form.companyName.trim(),
      website: form.website.trim(),
      industry: form.industry.trim(),
      location: form.location.trim(),
      employeeCount: Number(form.employeeCount),
      annualRevenue: Number(form.annualRevenue),
      companySize: form.companySize,
      status: form.status,
    };
    const currentAssigneeId = getAssigneeId(company?.assignedTo);
    if (!isEditing || form.assignedTo !== currentAssigneeId) {
      payload.assignedTo = form.assignedTo || null;
    }

    try {
      const savedCompany = isEditing
        ? await updateCompany(companyId, payload)
        : await createCompany(payload);
      navigate(`/companies/${savedCompany._id}`, {
        replace: true,
        state: { notice: isEditing ? 'Company changes saved.' : 'Company created.' },
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Company could not be saved.'));
    } finally {
      setSaving(false);
    }
  }

  if (!canManage) {
    return (
      <section className="company-state company-state-error" role="alert">
        <ShieldAlert size={22} />
        <h2>Permission required</h2>
        <p>Your role does not allow creating or editing company records.</p>
        <Link className="company-secondary-button" to="/companies">Back to companies</Link>
      </section>
    );
  }

  if (!loading && isEditing && (!company || company.isArchived)) {
    return (
      <section className="company-state company-state-error" role="alert">
        <ShieldAlert size={22} />
        <h2>{company?.isArchived ? 'Archived company' : 'Company unavailable'}</h2>
        <p>{error || 'This company cannot be edited.'}</p>
        <Link className="company-secondary-button" to={company ? `/companies/${companyId}` : '/companies'}>
          {company ? 'View company' : 'Back to companies'}
        </Link>
      </section>
    );
  }

  return (
    <div className="company-form-page">
      <Link className="company-back-link" to={isEditing ? `/companies/${companyId}` : '/companies'}>
        <ArrowLeft size={15} /> {isEditing ? 'Back to company' : 'All companies'}
      </Link>
      <div className="page-heading">
        <div>
          <span className="eyebrow"><span className="eyebrow-line" /> ACCOUNT INTELLIGENCE</span>
          <h1>{isEditing ? 'Edit company' : 'Add a company'}</h1>
          <p>{isEditing ? 'Keep account details accurate for your revenue team.' : 'Create a company profile for account research and buying signals.'}</p>
        </div>
        <span className="company-form-reference"><Building2 size={15} /> Company profile</span>
      </div>

      {loading ? (
        <section className="company-state" role="status"><span className="loading-mark" /> Loading company form...</section>
      ) : (
        <form className="company-form-panel" onSubmit={submitForm}>
          {error && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{error}</div>}
          <div className="company-form-section-title">
            <span>01</span>
            <div><h2>Company identity</h2><p>Core firmographic information for this account.</p></div>
          </div>
          <div className="company-form-grid">
            <label className="company-form-span-two">
              <span>Company name <i>*</i></span>
              <input name="companyName" value={form.companyName} onChange={updateField} required maxLength={150} autoComplete="organization" />
            </label>
            <label>
              <span>Website</span>
              <input name="website" value={form.website} onChange={updateField} placeholder="https://example.com" inputMode="url" />
            </label>
            <label>
              <span>Industry <i>*</i></span>
              <input name="industry" value={form.industry} onChange={updateField} required placeholder="e.g. Jewellery" />
            </label>
            <label>
              <span>Location <i>*</i></span>
              <input name="location" value={form.location} onChange={updateField} required placeholder="City, country" />
            </label>
            <label>
              <span>Company size <i>*</i></span>
              <select name="companySize" value={form.companySize} onChange={updateField} required>
                <option value="Small">Small</option>
                <option value="Medium">Medium</option>
                <option value="Large">Large</option>
              </select>
            </label>
          </div>

          <div className="company-form-section-title">
            <span>02</span>
            <div><h2>Business profile</h2><p>Optional scale and revenue context. Revenue values are in INR.</p></div>
          </div>
          <div className="company-form-grid">
            <label>
              <span>Employee count</span>
              <input name="employeeCount" type="number" min="0" step="1" value={form.employeeCount} onChange={updateField} />
            </label>
            <label>
              <span>Annual revenue (INR)</span>
              <input name="annualRevenue" type="number" min="0" step="any" value={form.annualRevenue} onChange={updateField} />
            </label>
            <label>
              <span>Account status</span>
              <select name="status" value={form.status} onChange={updateField}>
                <option value="Prospect">Prospect</option>
                <option value="Customer">Customer</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>
            <label>
              <span>Assigned representative</span>
              <select name="assignedTo" value={form.assignedTo} onChange={updateField}>
                <option value="">Unassigned</option>
                {company?.assignedTo && !representatives.some((rep) => String(rep._id) === form.assignedTo) && (
                  <option value={form.assignedTo} disabled>
                    {company.assignedTo.name || 'Current assignee'} (not active)
                  </option>
                )}
                {representatives.map((representative) => (
                  <option key={representative._id} value={representative._id}>
                    {representative.name} · {representative.email}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="company-intent-readonly">
            <span className="company-intent-readonly-mark">i</span>
            <p>Buying intent score and classification are calculated by MarketPulse and cannot be changed in this form.</p>
          </div>
          <div className="company-form-actions">
            <Link className="company-secondary-button" to={isEditing ? `/companies/${companyId}` : '/companies'}>Cancel</Link>
            <button className="company-primary-button" type="submit" disabled={saving}>
              <Save size={15} /> {saving ? 'Saving...' : isEditing ? 'Save changes' : 'Create company'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
