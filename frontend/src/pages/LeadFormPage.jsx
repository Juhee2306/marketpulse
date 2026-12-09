import { useEffect, useState } from 'react';
import { ArrowLeft, BriefcaseBusiness, Save, ShieldAlert } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { listContacts } from '../api/contacts.js';
import { listCompanies, getSalesRepresentatives } from '../api/companies.js';
import { listCampaigns } from '../api/campaigns.js';
import { createLead, getLead, updateLead } from '../api/leads.js';
import { useAuth } from '../auth/useAuth.js';

const STATUSES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Converted', 'Lost'];
const EMPTY = { title: '', company: '', contact: '', campaign: '', assignedTo: '', status: 'New', estimatedValue: '0', nextFollowUpDate: '', note: '' };
const errorText = (error) => error.response?.data?.message || 'Lead could not be saved.';

export default function LeadFormPage() {
  const { leadId } = useParams();
  const editing = Boolean(leadId);
  const { user } = useAuth();
  const navigate = useNavigate();
  const canManage = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);
  const canAssignCampaign = ['Admin', 'Sales Manager'].includes(user?.role);
  const [form, setForm] = useState({ ...EMPTY, assignedTo: user?.role === 'Sales Representative' ? user.id : '' });
  const [initialCampaign, setInitialCampaign] = useState('');
  const [companies, setCompanies] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [reps, setReps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      listCompanies({ limit: 100, sortBy: 'companyName', sortOrder: 'asc' }),
      ['Admin', 'Sales Manager'].includes(user?.role) ? getSalesRepresentatives() : Promise.resolve([]),
      canAssignCampaign ? listCampaigns({ limit: 100 }) : Promise.resolve({ campaigns: [] }),
      editing ? getLead(leadId) : Promise.resolve(null),
    ]).then(([companyData, representatives, campaignData, lead]) => {
      if (!active) return;
      setCompanies(companyData.companies);
      setReps(representatives);
      setCampaigns(campaignData.campaigns);
      if (lead) setForm({
        title: lead.title || '',
        company: lead.company?._id || '',
        contact: lead.contact?._id || '',
        campaign: lead.campaign?._id || '',
        assignedTo: lead.assignedTo?._id || '',
        status: lead.status || 'New',
        estimatedValue: String(lead.estimatedValue ?? 0),
        nextFollowUpDate: lead.nextFollowUpDate ? new Date(lead.nextFollowUpDate).toISOString().slice(0, 10) : '',
        note: '',
      });
      if (lead) setInitialCampaign(lead.campaign?._id || '');
    }).catch((requestError) => { if (active) setError(errorText(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [leadId, editing, user?.role, canAssignCampaign]);

  useEffect(() => {
    let active = true;
    if (!form.company) return () => { active = false; };
    listContacts({ company: form.company, limit: 100 })
      .then((data) => { if (active) setContacts(data.contacts); })
      .catch((requestError) => { if (active) setError(errorText(requestError)); });
    return () => { active = false; };
  }, [form.company]);

  function changeCompany(event) {
    setContacts([]);
    setForm({ ...form, company: event.target.value, contact: '', campaign: '' });
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      title: form.title,
      company: form.company,
      contact: form.contact || null,
      status: form.status,
      estimatedValue: Number(form.estimatedValue),
      assignedTo: user?.role === 'Sales Representative' ? user.id : form.assignedTo || null,
      nextFollowUpDate: form.nextFollowUpDate || null,
      ...(form.note.trim() ? { note: form.note.trim() } : {}),
    };
    if (canAssignCampaign && (!editing || form.campaign !== initialCampaign)) {
      payload.campaign = form.campaign || null;
    }
    try {
      const saved = editing ? await updateLead(leadId, payload) : await createLead(payload);
      navigate(`/leads/${saved._id}`, { replace: true });
    } catch (requestError) { setError(errorText(requestError)); }
    finally { setSaving(false); }
  }

  if (!canManage) return <section className="company-state company-state-error"><ShieldAlert size={22} /><h2>Permission required</h2><p>Your role cannot create or edit leads.</p><Link className="company-secondary-button" to="/leads">Back to leads</Link></section>;

  return <div className="company-form-page">
    <Link className="company-back-link" to={editing ? `/leads/${leadId}` : '/leads'}><ArrowLeft size={15} /> {editing ? 'Back to lead' : 'All leads'}</Link>
    <div className="page-heading"><div><span className="eyebrow"><span className="eyebrow-line" /> REVENUE PIPELINE</span><h1>{editing ? 'Edit lead' : 'Add a lead'}</h1><p>Connect an opportunity to a company and manage its next steps.</p></div><span className="company-form-reference"><BriefcaseBusiness size={15} /> Lead record</span></div>
    {loading ? <section className="company-state" role="status">Loading lead form...</section> : <form className="company-form-panel" onSubmit={submit}>
      {error && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{error}</div>}
      <div className="company-form-section-title"><span>01</span><div><h2>Opportunity</h2><p>Core sales pipeline information. All estimated values are in INR.</p></div></div>
      <div className="company-form-grid">
        <label className="company-form-span-two"><span>Lead title <i>*</i></span><input required maxLength={150} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Jewellery ERP rollout" /></label>
        <label><span>Company <i>*</i></span><select required value={form.company} onChange={changeCompany}><option value="">Select a company</option>{companies.map((company) => <option key={company._id} value={company._id}>{company.companyName}</option>)}</select></label>
        <label><span>Contact</span><select value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} disabled={!form.company}><option value="">No contact linked</option>{contacts.map((contact) => <option key={contact._id} value={contact._id}>{contact.firstName} {contact.lastName}{contact.email ? ` · ${contact.email}` : ''}</option>)}</select></label>
        {canAssignCampaign && <label><span>Campaign attribution</span><select value={form.campaign} onChange={(event) => setForm({ ...form, campaign: event.target.value })}><option value="">No campaign</option>{campaigns.map((campaign) => <option key={campaign._id} value={campaign._id}>{campaign.campaignName} · {campaign.status}</option>)}</select></label>}
        <label><span>Status <i>*</i></span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label><span>Estimated value (INR)</span><input type="number" min="0" step="any" value={form.estimatedValue} onChange={(event) => setForm({ ...form, estimatedValue: event.target.value })} /></label>
        <label><span>Assigned representative</span>{user?.role === 'Sales Representative' ? <input value={`${user.name} (you)`} readOnly /> : <select value={form.assignedTo} onChange={(event) => setForm({ ...form, assignedTo: event.target.value })}><option value="">Unassigned</option>{reps.map((rep) => <option key={rep._id} value={rep._id}>{rep.name} · {rep.email}</option>)}</select>}</label>
        <label><span>Next follow-up date</span><input type="date" value={form.nextFollowUpDate} onChange={(event) => setForm({ ...form, nextFollowUpDate: event.target.value })} /></label>
        <label className="company-form-span-two"><span>{editing ? 'Add note to history' : 'Initial note'}</span><textarea rows="4" maxLength={2000} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Record context or the next conversation..." /></label>
      </div>
      <div className="company-form-actions"><Link className="company-secondary-button" to={editing ? `/leads/${leadId}` : '/leads'}>Cancel</Link><button className="company-primary-button" type="submit" disabled={saving}><Save size={15} /> {saving ? 'Saving...' : editing ? 'Save changes' : 'Create lead'}</button></div>
    </form>}
  </div>;
}
