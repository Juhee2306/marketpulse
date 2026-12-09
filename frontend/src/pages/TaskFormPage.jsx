import { useEffect, useState } from 'react';
import { ArrowLeft, CheckSquare, Save, ShieldAlert } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { listCompanies, getSalesRepresentatives } from '../api/companies.js';
import { listLeads } from '../api/leads.js';
import { createTask, getTask, updateTask } from '../api/tasks.js';
import { useAuth } from '../auth/useAuth.js';

const STATUSES = ['Pending', 'In Progress', 'Completed'];
const EMPTY = { title: '', description: '', assignedTo: '', company: '', lead: '', dueDate: '', status: 'Pending' };
const errorText = (error) => error.response?.data?.message || 'Task could not be saved.';

export default function TaskFormPage() {
  const { taskId } = useParams();
  const editing = Boolean(taskId);
  const { user } = useAuth();
  const navigate = useNavigate();
  const canManage = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);
  const canAssign = ['Admin', 'Sales Manager'].includes(user?.role);
  const [form, setForm] = useState({ ...EMPTY, assignedTo: user?.role === 'Sales Representative' ? user.id : '' });
  const [companies, setCompanies] = useState([]);
  const [leads, setLeads] = useState([]);
  const [reps, setReps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      listCompanies({ limit: 100, sortBy: 'companyName', sortOrder: 'asc' }),
      canAssign ? getSalesRepresentatives() : Promise.resolve([]),
      editing ? getTask(taskId) : Promise.resolve(null),
    ]).then(([companyData, representatives, task]) => {
      if (!active) return;
      setCompanies(companyData.companies);
      setReps(representatives);
      if (task) setForm({
        title: task.title || '',
        description: task.description || '',
        assignedTo: task.assignedTo?._id || '',
        company: task.company?._id || '',
        lead: task.lead?._id || '',
        dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : '',
        status: task.status || 'Pending',
      });
    }).catch((requestError) => { if (active) setError(errorText(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [taskId, editing, canAssign, user?.role, user?.id]);

  useEffect(() => {
    let active = true;
    if (!form.company) return () => { active = false; };
    listLeads({ company: form.company, limit: 100 })
      .then((data) => { if (active) setLeads(data.leads); })
      .catch((requestError) => { if (active) setError(errorText(requestError)); });
    return () => { active = false; };
  }, [form.company]);

  function changeCompany(event) {
    setForm({ ...form, company: event.target.value, lead: '' });
  }

  function changeLead(event) {
    const leadId = event.target.value;
    const selected = leads.find((lead) => lead._id === leadId);
    setForm({ ...form, lead: leadId, company: selected?.company?._id || form.company });
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      title: form.title,
      description: form.description,
      assignedTo: user?.role === 'Sales Representative' ? user.id : form.assignedTo,
      company: form.company || null,
      lead: form.lead || null,
      dueDate: form.dueDate,
      status: form.status,
    };
    try {
      const saved = editing ? await updateTask(taskId, payload) : await createTask(payload);
      navigate('/tasks', { replace: true, state: { savedTaskId: saved._id } });
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  }

  if (!canManage) return <section className="company-state company-state-error"><ShieldAlert size={22} /><h2>Permission required</h2><p>Your role cannot create or edit tasks.</p><Link className="company-secondary-button" to="/tasks">Back to tasks</Link></section>;

  return <div className="company-form-page">
    <Link className="company-back-link" to="/tasks"><ArrowLeft size={15} /> All tasks</Link>
    <div className="page-heading"><div><span className="eyebrow"><span className="eyebrow-line" /> OPERATIONS</span><h1>{editing ? 'Edit task' : 'Add a task'}</h1><p>Assign a clear next action and connect it to the relevant account or lead.</p></div><span className="company-form-reference"><CheckSquare size={15} /> Task record</span></div>
    {loading ? <section className="company-state" role="status">Loading task form...</section> : <form className="company-form-panel" onSubmit={submit}>
      {error && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{error}</div>}
      <div className="company-form-section-title"><span>01</span><div><h2>Follow-up details</h2><p>Set an owner, due date, and optional company or lead relationship.</p></div></div>
      <div className="company-form-grid">
        <label className="company-form-span-two"><span>Task title <i>*</i></span><input required maxLength={150} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Schedule a product walkthrough" /></label>
        <label className="company-form-span-two"><span>Description</span><textarea rows="4" maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Add context for the next action..." /></label>
        <label><span>Assigned to <i>*</i></span>{user?.role === 'Sales Representative' ? <input value={`${user.name} (you)`} readOnly /> : <select required value={form.assignedTo} onChange={(event) => setForm({ ...form, assignedTo: event.target.value })}><option value="">Select an assignee</option>{reps.map((rep) => <option key={rep._id} value={rep._id}>{rep.name} · {rep.email}</option>)}</select>}</label>
        <label><span>Due date <i>*</i></span><input required type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label>
        <label><span>Company</span><select value={form.company} onChange={changeCompany}><option value="">No company linked</option>{companies.map((company) => <option key={company._id} value={company._id}>{company.companyName}</option>)}</select></label>
        <label><span>Lead</span><select value={form.lead} onChange={changeLead} disabled={!form.company}><option value="">No lead linked</option>{leads.filter((lead) => String(lead.company?._id || lead.company) === form.company).map((lead) => <option key={lead._id} value={lead._id}>{lead.title}</option>)}</select></label>
        {editing && <label><span>Status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>}
      </div>
      <div className="company-form-actions"><Link className="company-secondary-button" to="/tasks">Cancel</Link><button className="company-primary-button" type="submit" disabled={saving}><Save size={15} /> {saving ? 'Saving...' : editing ? 'Save changes' : 'Create task'}</button></div>
    </form>}
  </div>;
}
