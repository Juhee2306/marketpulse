import { useEffect, useState } from 'react';
import { ArrowLeft, ContactRound, Edit3, Mail, Phone, ShieldAlert, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteContact, getContact } from '../api/contacts.js';
import { useAuth } from '../auth/useAuth.js';

export default function ContactDetailPage() {
  const { contactId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [contact, setContact] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const canDelete = ['Admin', 'Sales Manager'].includes(user?.role);

  useEffect(() => {
    let active = true;
    getContact(contactId).then((record) => { if (active) { setContact(record); setError(''); } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Contact could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [contactId]);

  async function remove() {
    if (!window.confirm(`Delete ${contact.firstName} ${contact.lastName}?`)) return;
    setBusy(true);
    setError('');
    try { await deleteContact(contactId); navigate('/contacts', { replace: true }); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Contact could not be deleted.'); }
    finally { setBusy(false); }
  }

  if (loading) return <section className="company-state" role="status">Loading contact profile...</section>;
  if (error && !contact) return <section className="company-state company-state-error" role="alert"><ShieldAlert size={22} /><h2>Contact unavailable</h2><p>{error}</p><Link className="company-secondary-button" to="/contacts"><ArrowLeft size={15} /> Back to contacts</Link></section>;

  return <div className="company-detail-page">
    <Link className="company-back-link" to="/contacts"><ArrowLeft size={15} /> All contacts</Link>
    {error && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{error}</div>}
    <section className="company-detail-hero"><div className="company-detail-identity"><span className="company-detail-mark"><ContactRound size={24} /></span><div><span className="eyebrow"><span className="eyebrow-line" /> CONTACT PROFILE</span><h1>{contact.firstName} {contact.lastName}</h1><p>{contact.designation || 'Contact'} <span>·</span> {contact.company?.companyName}</p></div></div>
      <div className="company-detail-actions">{['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role) && <Link className="company-secondary-button" to={`/contacts/${contactId}/edit`}><Edit3 size={15} /> Edit contact</Link>}{canDelete && <button className="company-secondary-button company-button-danger" type="button" disabled={busy} onClick={remove}><Trash2 size={15} /> {busy ? 'Deleting...' : 'Delete'}</button>}</div>
    </section>
    <section className="company-detail-lower">
      <article className="company-detail-card"><div className="company-detail-card-heading"><ContactRound size={16} /><h2>Contact details</h2></div><div className="company-record-dates"><div><span>Email</span><strong><Mail size={14} /> {contact.email || 'Not provided'}</strong></div><div><span>Phone</span><strong><Phone size={14} /> {contact.phone || 'Not provided'}</strong></div><div><span>Designation</span><strong>{contact.designation || 'Not provided'}</strong></div></div></article>
      <article className="company-detail-card"><div className="company-detail-card-heading"><ContactRound size={16} /><h2>Associated company</h2></div><p>{contact.company?.companyName}</p><p className="company-muted-copy">{contact.company?.industry || ''}</p>{contact.company?._id && <Link className="company-text-button" to={`/companies/${contact.company._id}`}>View company profile</Link>}</article>
    </section>
  </div>;
}
