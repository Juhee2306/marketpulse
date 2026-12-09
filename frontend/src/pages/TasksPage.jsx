import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckSquare, Filter, Plus, Search, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listTasks, updateTask } from '../api/tasks.js';
import { useAuth } from '../auth/useAuth.js';

const STATUSES = ['Pending', 'In Progress', 'Completed'];
const EMPTY_RESULT = { tasks: [], pagination: { total: 0, pages: 0 } };
const errorText = (error) => error.response?.data?.message || 'Tasks could not be loaded.';
const dueDateText = (value) => new Date(value).toLocaleDateString(undefined, {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

export default function TasksPage() {
  const { user } = useAuth();
  const canCreate = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);
  const [draft, setDraft] = useState({ search: '', status: '' });
  const [filters, setFilters] = useState(draft);
  const [result, setResult] = useState(EMPTY_RESULT);
  const [loading, setLoading] = useState(true);
  const [savingTaskId, setSavingTaskId] = useState('');
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  const loadTasks = useCallback(async () => {
    try {
      const data = await listTasks({ page, limit: 12, ...filters });
      setResult(data);
      setError('');
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    let active = true;
    listTasks({ page, limit: 12, ...filters })
      .then((data) => {
        if (active) {
          setResult(data);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(errorText(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [filters, page]);

  async function changeStatus(task, status) {
    setSavingTaskId(task._id);
    setLoading(true);
    setError('');
    try {
      await updateTask(task._id, { status });
      await loadTasks();
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSavingTaskId('');
    }
  }

  function apply(event) {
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

  return <div className="sales-module">
    <div className="page-heading companies-heading">
      <div><span className="eyebrow"><span className="eyebrow-line" /> OPERATIONS</span><h1>Tasks</h1><p>Keep follow-ups, due dates, and ownership visible across your pipeline.</p></div>
      {canCreate && <Link className="company-primary-button" to="/tasks/new"><Plus size={16} /> Add task</Link>}
    </div>
    <div className="companies-overview-line">
      <div className="companies-total"><CheckSquare size={16} /><span><strong>{result.pagination.total}</strong> tasks</span></div>
      <span className="companies-live-label"><span /> Saved task records</span>
    </div>
    <form className="company-filter-panel" onSubmit={apply}>
      <div className="company-filter-title"><span><SlidersHorizontal size={15} /> Refine tasks</span><button type="button" className="company-text-button" onClick={resetFilters}>Reset filters</button></div>
      <div className="company-filter-grid task-filter-grid">
        <label><span>Search tasks</span><div className="company-input-with-icon"><Search size={16} /><input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} placeholder="Title or description" maxLength={100} /></div></label>
        <label><span>Status</span><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">All statuses</option><option value="Overdue">Overdue</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
        <button className="company-filter-submit" type="submit"><Filter size={15} /> Apply filters</button>
      </div>
    </form>

    {error && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{error}</div>}
    {loading ? <section className="company-state" role="status">Loading tasks...</section> : error ? null : result.tasks.length === 0 ? (
      <section className="company-state"><h2>No tasks found</h2><p>Create a follow-up to keep the next action connected to a company or lead.</p>{canCreate && <Link className="company-primary-button" to="/tasks/new"><Plus size={15} /> Add task</Link>}</section>
    ) : <>
      <div className="task-list">
        {result.tasks.map((task) => (
          <article className={`task-card${task.isOverdue ? ' task-card-overdue' : ''}`} key={task._id}>
            <div className="task-card-main">
              <span className="task-card-icon"><CalendarClock size={17} /></span>
              <div className="task-card-copy">
                <Link to={`/tasks/${task._id}/edit`} className="task-card-title">{task.title}</Link>
                <p>{task.description || 'No description provided.'}</p>
                <div className="task-card-links">
                  {task.company && <Link to={`/companies/${task.company._id}`}>{task.company.companyName}</Link>}
                  {task.lead && <Link to={`/leads/${task.lead._id}`}>{task.lead.title}</Link>}
                  {!task.company && !task.lead && <span>No company or lead linked</span>}
                </div>
              </div>
            </div>
            <div className="task-card-meta">
              <span className={`task-status${task.isOverdue ? ' task-status-overdue' : ''}`}>{task.effectiveStatus}</span>
              <span className={`task-due-date${task.isOverdue ? ' task-due-overdue' : ''}`}>Due {dueDateText(task.dueDate)}</span>
              <span className="task-assignee">{task.assignedTo?.name || 'Unknown assignee'}</span>
              <div className="task-row-controls">
                <label className="task-status-control"><span className="sr-only">Update status for {task.title}</span><select value={task.status} disabled={savingTaskId === task._id} onChange={(event) => changeStatus(task, event.target.value)}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
                <Link className="company-secondary-button task-edit-button" to={`/tasks/${task._id}/edit`} aria-label={`Edit ${task.title}`}><SlidersHorizontal size={14} /> Edit</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
      <div className="company-pagination"><span>{result.pagination.total} tasks</span><div><button className="company-secondary-button company-page-button" type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1); }}>Previous</button><span>Page {page} of {Math.max(result.pagination.pages, 1)}</span><button className="company-secondary-button company-page-button" type="button" disabled={page >= result.pagination.pages || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }}>Next</button></div></div>
    </>}
  </div>;
}
