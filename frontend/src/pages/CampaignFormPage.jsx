import { useEffect, useState } from 'react';
import { ArrowLeft, Megaphone, Save, ShieldAlert } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createCampaign, getCampaign, updateCampaign } from '../api/campaigns.js';
import { useAuth } from '../auth/useAuth.js';

const SIZES = ['Small', 'Medium', 'Large'];
const STATUSES = ['Draft', 'Active', 'Completed'];
const errorText = (error) => error.response?.data?.message || 'Campaign could not be saved.';

function newForm() {
  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + 30);
  return {
    campaignName: '',
    description: '',
    targetIndustry: '',
    targetLocation: '',
    targetCompanySizes: [],
    minimumIntentScore: '0',
    conversionTarget: '1',
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    status: 'Draft',
  };
}

function dateInput(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

export default function CampaignFormPage() {
  const { campaignId } = useParams();
  const editing = Boolean(campaignId);
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = ['Admin', 'Marketing Manager'].includes(user?.role);
  const [form, setForm] = useState(newForm);
  const [loadedId, setLoadedId] = useState('');
  const loading = editing && loadedId !== campaignId;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [archiveState, setArchiveState] = useState({ id: '', archived: false });
  const campaignArchived = editing && archiveState.id === campaignId && archiveState.archived;

  useEffect(() => {
    if (!editing) return undefined;
    let active = true;
    getCampaign(campaignId)
      .then((campaign) => {
        if (!active) return;
        setForm({
          campaignName: campaign.campaignName || '',
          description: campaign.description || '',
          targetIndustry: campaign.targetIndustry || '',
          targetLocation: campaign.targetLocation || '',
          targetCompanySizes: campaign.targetCompanySizes || [],
          minimumIntentScore: String(campaign.minimumIntentScore ?? 0),
          conversionTarget: String(campaign.conversionTarget ?? 0),
          startDate: dateInput(campaign.startDate),
          endDate: dateInput(campaign.endDate),
          status: campaign.status || 'Draft',
        });
        setArchiveState({ id: campaignId, archived: Boolean(campaign.isArchived) });
        if (campaign.isArchived) {
          setError('Archived campaigns cannot be edited.');
        } else setError('');
      })
      .catch((requestError) => {
        if (active) setError(errorText(requestError));
      })
      .finally(() => {
        if (active) setLoadedId(campaignId);
      });
    return () => {
      active = false;
    };
  }, [campaignId, editing]);

  function changeField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function toggleSize(size) {
    setForm((current) => ({
      ...current,
      targetCompanySizes: current.targetCompanySizes.includes(size)
        ? current.targetCompanySizes.filter((item) => item !== size)
        : [...current.targetCompanySizes, size],
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      campaignName: form.campaignName.trim(),
      description: form.description.trim(),
      targetIndustry: form.targetIndustry.trim(),
      targetLocation: form.targetLocation.trim(),
      targetCompanySizes: form.targetCompanySizes,
      minimumIntentScore: Number(form.minimumIntentScore),
      conversionTarget: Number(form.conversionTarget),
      startDate: form.startDate,
      endDate: form.endDate,
      status: form.status,
    };
    try {
      const saved = editing
        ? await updateCampaign(campaignId, payload)
        : await createCampaign(payload);
      navigate(`/campaigns/${saved._id}`, { replace: true });
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  }

  if (!canManage) return <section className="company-state company-state-error"><ShieldAlert size={22} /><h2>Permission required</h2><p>Your role cannot create or edit campaigns.</p><Link className="company-secondary-button" to="/campaigns">Back to campaigns</Link></section>;

  return <div className="company-form-page">
    <Link className="company-back-link" to={editing ? `/campaigns/${campaignId}` : '/campaigns'}><ArrowLeft size={15} /> {editing ? 'Back to campaign' : 'All campaigns'}</Link>
    <div className="page-heading">
      <div><span className="eyebrow"><span className="eyebrow-line" /> AUDIENCE ACTIVATION</span><h1>{editing ? 'Edit campaign' : 'Create a campaign'}</h1><p>Set the audience criteria and conversion goal for this account-based program.</p></div>
      <span className="company-form-reference"><Megaphone size={15} /> Campaign record</span>
    </div>
    {loading ? <section className="company-state" role="status">Loading campaign form...</section> : <form className="company-form-panel" onSubmit={submit}>
      {error && <div className="company-feedback company-feedback-error" role="alert"><ShieldAlert size={16} />{error}</div>}
      <div className="company-form-section-title"><span>01</span><div><h2>Campaign basics</h2><p>Name the program and set its operating dates and status.</p></div></div>
      <div className="company-form-grid">
        <label className="company-form-span-two"><span>Campaign name <i>*</i></span><input name="campaignName" required maxLength={150} value={form.campaignName} onChange={changeField} placeholder="e.g. West India Manufacturing Expansion" /></label>
        <label className="company-form-span-two"><span>Description</span><textarea name="description" rows="4" maxLength={5000} value={form.description} onChange={changeField} placeholder="Describe the campaign focus and intended outcome..." /></label>
        <label><span>Start date <i>*</i></span><input name="startDate" type="date" required value={form.startDate} onChange={changeField} /></label>
        <label><span>End date <i>*</i></span><input name="endDate" type="date" required min={form.startDate} value={form.endDate} onChange={changeField} /></label>
        <label><span>Status</span><select name="status" value={form.status} onChange={changeField}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label><span>Conversion target <i>*</i></span><input name="conversionTarget" type="number" min="0" step="1" required value={form.conversionTarget} onChange={changeField} /></label>
      </div>
      <div className="company-form-section-title"><span>02</span><div><h2>Target audience</h2><p>Companies must meet these criteria to be added to the campaign.</p></div></div>
      <div className="company-form-grid">
        <label><span>Target industry</span><input name="targetIndustry" maxLength={100} value={form.targetIndustry} onChange={changeField} placeholder="Any industry" /></label>
        <label><span>Target location</span><input name="targetLocation" maxLength={100} value={form.targetLocation} onChange={changeField} placeholder="Any location" /></label>
        <label><span>Minimum intent score</span><input name="minimumIntentScore" type="number" min="0" max="100" step="1" value={form.minimumIntentScore} onChange={changeField} /></label>
        <fieldset className="campaign-size-options">
          <legend>Target company size</legend>
          <div>{SIZES.map((size) => <label key={size}><input type="checkbox" checked={form.targetCompanySizes.includes(size)} onChange={() => toggleSize(size)} /><span>{size}</span></label>)}</div>
          <small>Leave all unchecked to include every company size.</small>
        </fieldset>
      </div>
      <div className="company-form-actions"><Link className="company-secondary-button" to={editing ? `/campaigns/${campaignId}` : '/campaigns'}>Cancel</Link><button className="company-primary-button" type="submit" disabled={saving || campaignArchived}><Save size={15} /> {saving ? 'Saving...' : editing ? 'Save changes' : 'Create campaign'}</button></div>
    </form>}
  </div>;
}
