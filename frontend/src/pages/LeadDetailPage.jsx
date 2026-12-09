import { useEffect, useState } from 'react';
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Edit3, MessageSquareText, ShieldAlert, UserRound } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { getLead } from '../api/leads.js';
import { useAuth } from '../auth/useAuth.js';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export default function LeadDetailPage() {
  const { leadId } = useParams();
  const { user } = useAuth();
  const [lead, setLead] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getLead(leadId).then((record) => { if (active) { setLead(record); setError(''); } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Lead could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [leadId]);

  if (loading) return <section className="company-state" role="status">Loading lead profile...</section>;
  if (error || !lead) return <section className="company-state company-state-error" role="alert"><ShieldAlert size={22} /><h2>Lead unavailable</h2><p>{error || 'Lead not found.'}</p><Link className="company-secondary-button" to="/leads"><ArrowLeft size={15} /> Back to leads</Link></section>;

  return <div className="company-detail-page">
    <Link className="company-back-link" to="/leads"><ArrowLeft size={15} /> All leads</Link>
    <section className="company-detail-hero"><div className="company-detail-identity"><span className="company-detail-mark"><BriefcaseBusiness size={24} /></span><div><span className="eyebrow"><span className="eyebrow-line" /> LEAD PROFILE</span><h1>{lead.title}</h1><p>{lead.company?.companyName || 'Company'} <span>·</span> {lead.status}</p></div></div>{['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role) && <div className="company-detail-actions"><Link className="company-secondary-button" to={`/leads/${leadId}/edit`}><Edit3 size={15} /> Edit lead</Link></div>}</section>
    <section className="company-detail-overview">
      <article className="company-score-panel"><div className="company-score-heading"><div><span className="eyebrow">ESTIMATED VALUE</span><h2>Pipeline value (INR)</h2></div><span className="company-score-value lead-value">{currency.format(lead.estimatedValue || 0)}</span></div><div className="company-score-footer"><span className={`lead-status-badge lead-status-${lead.status.toLowerCase()}`}>{lead.status}</span><span>{lead.nextFollowUpDate ? `Follow up ${new Date(lead.nextFollowUpDate).toLocaleDateString('en-IN')}` : 'No follow-up scheduled'}</span></div></article>
      <article className="company-profile-panel"><span className="eyebrow">OPPORTUNITY DETAILS</span><div className="company-detail-facts"><div><span>Company</span><strong>{lead.company?.companyName || '—'}</strong></div><div><span>Contact</span><strong>{lead.contact ? `${lead.contact.firstName} ${lead.contact.lastName}` : 'Not linked'}</strong></div><div><span>Representative</span><strong>{lead.assignedTo?.name || 'Unassigned'}</strong></div><div><span>Campaign</span><strong>{lead.campaign?.campaignName || 'Not linked'}</strong></div><div><span>Source</span><strong>{lead.source || 'Manual'}</strong></div></div></article>
    </section>
    <section className="company-detail-lower">
      <article className="company-detail-card"><div className="company-detail-card-heading"><MessageSquareText size={16} /><h2>Notes</h2></div>{lead.notes?.length ? <div className="lead-note-list">{lead.notes.slice().reverse().map((note) => <div className="lead-note" key={note._id}><p>{note.text}</p><small>{note.createdAt ? new Date(note.createdAt).toLocaleString('en-IN') : 'Date not recorded'}</small></div>)}</div> : <p className="company-muted-copy">No notes have been added to this lead.</p>}</article>
      <article className="company-detail-card"><div className="company-detail-card-heading"><UserRound size={16} /><h2>Relationship</h2></div>{lead.contact ? <div className="company-owner"><span className="company-owner-avatar">{lead.contact.firstName?.slice(0, 1) || 'C'}</span><span><strong>{lead.contact.firstName} {lead.contact.lastName}</strong><small>{lead.contact.email || 'No email recorded'}</small></span></div> : <p className="company-muted-copy">No primary contact is linked.</p>}{lead.company?._id && <Link className="company-text-button" to={`/companies/${lead.company._id}`}>View company profile</Link>}{lead.contact?._id && <Link className="company-text-button" to={`/contacts/${lead.contact._id}`}>View contact profile</Link>}{lead.createdAt && <p className="company-muted-copy"><CalendarDays size={13} /> Added {new Date(lead.createdAt).toLocaleDateString('en-IN')}</p>}</article>
    </section>
  </div>;
}
