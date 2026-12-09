import { useEffect, useState } from 'react';
import { ArrowLeft, ContactRound, Save, ShieldAlert } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createContact, getContact, updateContact } from '../api/contacts.js';
import { listCompanies } from '../api/companies.js';
import { useAuth } from '../auth/useAuth.js';

const EMPTY = { firstName: '', lastName: '', email: '', phone: '', designation: '', company: '' };
const errorText = (error) => error.response?.data?.message || 'Contact could not be saved.';

export default function ContactFormPage() {
  const { contactId } = useParams();
  const editing = Boolean(contactId);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      listCompanies({ limit: 100, sortBy: 'companyName', sortOrder: 'asc' }),
      editing ? getContact(contactId) : Promise.resolve(null),
    ]).then(([data, contact]) => {
      if (!active) return;
      setCompanies(data.companies);
      if (contact) setForm({
        firstName: contact.firstName || '', lastName: contact.lastName || '',
        email: contact.email || '', phone: contact.phone || '',
        designation: contact.designation || '', company: contact.company?._id || '',
      });
    }).catch((requestError) => { if (active) setError(errorText(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [contactId, editing]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const saved = editing ? await updateContact(contactId, form) : await createContact(form);
      navigate(`/contacts/${saved._id}`, { replace: true });
    } catch (requestError) { setError(errorText(requestError)); }
    finally { setSaving(false); }
  }

  if (!['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role)) {
    return <section className="company-state company-state-error"><ShieldAlert size={22} /><h2>Permission required</h2><p>Your role cannot create or edit contacts.</p><Link className="company-secondary-button" to="/contacts">Back to contacts</Link></section>;
  }

  return <div className="company-form-page">
    <Link className="company-back-link" to={editing ? `/contacts/${contactId}` : '/contacts'}><ArrowLeft size={15} /> {editing ? 'Back to contact' : 'All contacts'}</Link>
    <div className="page-heading"><div><span className="eyebrow"><span className="eyebrow-line" /> PEOPLE BEHIND THE ACCOUNT</span><h1>{editing ? 'Edit contact' : 'Add a contact'}</h1><p>Associate this person with an active company account.</p></div><span className="company-form-reference"><ContactRound size={15} /> Contact profile</span></div>
    {loading ? <section className="company-state" role="status">Loading contact form...</section> : <form className="company-form-panel" onSubmit={submit}>
      {error && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{error}</div>}
      <div className="company-form-section-title"><span>01</span><div><h2>Contact information</h2><p>Basic details for reaching this person.</p></div></div>
      <div className="company-form-grid">
        <label><span>First name <i>*</i></span><input required maxLength={80} value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} autoComplete="given-name" /></label>
        <label><span>Last name <i>*</i></span><input required maxLength={80} value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} autoComplete="family-name" /></label>
        <label><span>Email</span><input type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} autoComplete="email" /></label>
        <label><span>Phone</span><input type="tel" maxLength={150} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} autoComplete="tel" /></label>
        <label><span>Designation</span><input maxLength={150} value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} placeholder="e.g. Sales Director" /></label>
        <label><span>Company <i>*</i></span><select required value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })}><option value="">Select a company</option>{companies.map((company) => <option key={company._id} value={company._id}>{company.companyName}</option>)}</select></label>
      </div>
      <div className="company-form-actions"><Link className="company-secondary-button" to={editing ? `/contacts/${contactId}` : '/contacts'}>Cancel</Link><button className="company-primary-button" type="submit" disabled={saving}><Save size={15} /> {saving ? 'Saving...' : editing ? 'Save changes' : 'Create contact'}</button></div>
    </form>}
  </div>;
}
