import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Building2,
  CircleDollarSign,
  Clock3,
  Flame,
  Target,
  UsersRound,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import { getDashboardAnalytics } from '../api/analytics.js';
import { formatCount, formatUpdatedAt, hasAnalyticsData } from '../data/dashboardAnalytics.js';
import { getAnalyticsPresentation } from '../data/analyticsPresentation.js';
import './analytics.css';

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const rateFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const tooltipStyle = {
  backgroundColor: '#0c141d',
  border: '1px solid rgba(97, 185, 218, .24)',
  borderRadius: '9px',
  color: '#edf6fb',
  fontSize: '12px',
};
const intentColors = {
  'Low Intent': '#63758a',
  'Medium Intent': '#e5ad5c',
  'High Intent': '#48cbe8',
};
const statusColors = {
  New: '#5797e3',
  Contacted: '#52b9dc',
  Qualified: '#5bd0c0',
  Proposal: '#9acb74',
  Negotiation: '#d8bc68',
  Converted: '#58d29c',
  Lost: '#bd6b72',
};

function formatCurrency(value) {
  return value === null || value === undefined ? 'Unavailable' : currencyFormatter.format(value);
}

function formatRate(value) {
  return value === null || value === undefined ? 'Unavailable' : `${rateFormatter.format(value)}%`;
}

function AnalyticsHeader({ generatedAt }) {
  return (
    <header className="revenue-header">
      <div>
        <span className="revenue-eyebrow"><i /> REVENUE INTELLIGENCE &amp; PERFORMANCE</span>
        <h1>Know what is moving revenue.</h1>
        <p>Role-scoped account signals, pipeline health, and campaign outcomes from your live workspace.</p>
      </div>
      <div className="revenue-live">
        <span className="revenue-live-indicator" />
        <span>
          <strong>Live analytics</strong>
          <small>{generatedAt ? `Refreshed ${formatUpdatedAt(generatedAt)}` : 'Refresh time unavailable'}</small>
        </span>
      </div>
    </header>
  );
}

function MetricTile({ label, value, detail, icon: Icon, tone }) {
  return (
    <article className={`revenue-metric revenue-metric-${tone}`}>
      <span className="revenue-metric-icon"><Icon size={16} /></span>
      <span className="revenue-metric-label">{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function AnalyticsPanel({ eyebrow, title, action, className = '', children }) {
  return (
    <section className={`revenue-panel ${className}`}>
      <div className="revenue-panel-heading">
        <div>
          <span className="revenue-panel-eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        {action && <span className="revenue-panel-action">{action}</span>}
      </div>
      {children}
    </section>
  );
}

function Unavailable({ title, children }) {
  return (
    <div className="revenue-unavailable" role="status">
      <span className="revenue-unavailable-icon"><BarChart3 size={17} /></span>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}

function IntentBreakdown({ data }) {
  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <AnalyticsPanel
      eyebrow="ACCOUNT QUALITY"
      title="Buying intent mix"
      className="intent-panel"
      action="CURRENT CLASSIFICATION"
    >
      {total > 0 ? (
        <>
          <div className="intent-donut-layout">
            <div className="intent-donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data} dataKey="count" nameKey="classification" innerRadius="70%" outerRadius="94%" paddingAngle={3} stroke="none">
                    {data.map((item) => <Cell key={item.classification} fill={intentColors[item.classification] || '#718394'} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${formatCount(value)} companies`, 'Accounts']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="intent-donut-center"><strong>{formatCount(total)}</strong><span>accounts</span></div>
            </div>
            <div className="intent-legend">
              {data.map((item) => {
                const share = (item.count / total) * 100;
                return (
                  <div className="intent-legend-row" key={item.classification}>
                    <span className="intent-legend-name"><i style={{ backgroundColor: intentColors[item.classification] || '#718394' }} />{item.classification}</span>
                    <strong>{formatCount(item.count)}</strong>
                    <small>{rateFormatter.format(share)}%</small>
                    <span className="intent-share-track"><i style={{ width: `${share}%`, backgroundColor: intentColors[item.classification] || '#718394' }} /></span>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="revenue-panel-note">Current company classifications only. Historical intent-class changes are not included in the analytics response.</p>
        </>
      ) : <div className="revenue-empty">No active account classifications are available.</div>}
    </AnalyticsPanel>
  );
}

function ActivityTrend({ data, periodDays }) {
  const hasActivity = data.some((item) => item.eventCount > 0);

  return (
    <AnalyticsPanel
      eyebrow="SIGNAL VELOCITY"
      title="Observed company activity"
      className="activity-trend-panel"
      action={<><Clock3 size={13} /> LAST {periodDays} DAYS</>}
    >
      {hasActivity ? (
        <div className="revenue-chart revenue-activity-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueActivityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4bc8e8" stopOpacity={0.3} />
                  <stop offset="96%" stopColor="#4bc8e8" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(156, 179, 197, .10)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={(value) => value.slice(5)} tick={{ fill: '#8193a3', fontSize: 10 }} axisLine={false} tickLine={false} tickMargin={11} interval={4} />
              <YAxis allowDecimals={false} tick={{ fill: '#8193a3', fontSize: 10 }} axisLine={false} tickLine={false} tickMargin={8} />
              <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#a9bdcb', paddingBottom: 5 }} formatter={(value) => [`${formatCount(value)} events`, 'Company activity']} />
              <Area type="monotone" dataKey="eventCount" name="Company activity" stroke="#57cdec" strokeWidth={2.5} fill="url(#revenueActivityFill)" activeDot={{ r: 4, fill: '#57cdec', stroke: '#091018', strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : <div className="revenue-empty revenue-chart-empty">No company activity was recorded in this period.</div>}
      <p className="revenue-panel-note">Daily tracked events for visible, non-archived companies. This is activity volume, not a historical intent-score series.</p>
    </AnalyticsPanel>
  );
}

function LeadPipeline({ available, stages: stageData, metrics }) {
  const stages = stageData || [];
  const hasLeads = stages.some((item) => item.count > 0);

  return (
    <AnalyticsPanel
      eyebrow="REVENUE PIPELINE"
      title="Lead stage distribution"
      className="pipeline-panel"
      action={available ? `${formatCount(metrics.totalLeads)} LEADS` : 'ROLE RESTRICTED'}
    >
      {!available ? (
        <Unavailable title="Pipeline analytics unavailable">Lead and conversion data is not available for this role.</Unavailable>
      ) : (
        <>
          {hasLeads ? (
            <div className="revenue-chart revenue-pipeline-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stages} layout="vertical" margin={{ top: 5, right: 34, left: 0, bottom: 2 }} barCategoryGap={9}>
                  <CartesianGrid stroke="rgba(156, 179, 197, .08)" horizontal={false} />
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="status" width={86} tick={{ fill: '#a0b1bf', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'rgba(255,255,255,.025)' }} contentStyle={tooltipStyle} formatter={(value) => [`${formatCount(value)} leads`, 'Stage total']} />
                  <Bar dataKey="count" radius={[0, 5, 5, 0]} maxBarSize={17}>
                    {stages.map((item) => <Cell key={item.status} fill={statusColors[item.status] || '#718394'} />)}
                    <LabelList dataKey="count" position="right" fill="#c6d1da" fontSize={10} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="revenue-empty revenue-chart-empty">No leads are available for this view.</div>}
          <div className="pipeline-conversion-strip">
            <div><span>Converted leads</span><strong>{formatCount(metrics.convertedLeads)}</strong></div>
            <div><span>Lead conversion rate</span><strong>{formatRate(metrics.conversionRate)}</strong></div>
            <div><span>Open pipeline value</span><strong>{formatCurrency(metrics.openPipelineValue)}</strong></div>
          </div>
        </>
      )}
    </AnalyticsPanel>
  );
}

function CampaignEffectiveness({ available, campaigns: campaignRows }) {
  const campaigns = campaignRows || [];

  return (
    <AnalyticsPanel
      eyebrow="MARKETING EFFICIENCY"
      title="Campaign effectiveness"
      className="campaign-effectiveness-panel"
      action={available ? 'ENQUIRIES VS. CONVERSIONS' : 'ROLE RESTRICTED'}
    >
      {!available ? (
        <Unavailable title="Campaign analytics unavailable">Campaign performance is not provided for this role.</Unavailable>
      ) : campaigns.length > 0 ? (
        <>
          <div className="revenue-chart revenue-campaign-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={campaigns} margin={{ top: 9, right: 12, left: -18, bottom: 0 }} barGap={5}>
                <CartesianGrid stroke="rgba(156, 179, 197, .09)" vertical={false} />
                <XAxis dataKey="campaignName" tick={{ fill: '#8fa0ae', fontSize: 9 }} axisLine={false} tickLine={false} tickMargin={10} interval={0} tickFormatter={(value) => value.length > 16 ? `${value.slice(0, 14)}…` : value} />
                <YAxis allowDecimals={false} tick={{ fill: '#8193a3', fontSize: 10 }} axisLine={false} tickLine={false} tickMargin={7} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [`${formatCount(value)} leads`, name]} />
                <Bar dataKey="enquiryCount" name="Enquiries" fill="#34779d" radius={[4, 4, 0, 0]} maxBarSize={25} />
                <Bar dataKey="conversionCount" name="Conversions" fill="#53c9e8" radius={[4, 4, 0, 0]} maxBarSize={25} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="campaign-results" role="table" aria-label="Campaign outcomes">
            <div className="campaign-result-row campaign-result-head" role="row">
              <span role="columnheader">Campaign</span><span role="columnheader">Enquiries</span><span role="columnheader">Converted</span><span role="columnheader">Conversion rate</span>
            </div>
            {campaigns.map((campaign) => (
              <div className="campaign-result-row" role="row" key={campaign.campaignId}>
                <span role="cell"><strong>{campaign.campaignName}</strong><small>{campaign.status}</small></span>
                <span role="cell">{formatCount(campaign.enquiryCount)}</span>
                <span role="cell">{formatCount(campaign.conversionCount)}</span>
                <span role="cell">{formatRate(campaign.conversionRate)}</span>
              </div>
            ))}
          </div>
          <p className="revenue-panel-note">Campaign outcomes are derived from linked Leads. The API returns up to six campaigns.</p>
        </>
      ) : <div className="revenue-empty revenue-chart-empty">No non-archived campaigns are available.</div>}
    </AnalyticsPanel>
  );
}

function AccountSegmentation({ companies }) {
  return (
    <>
      <AnalyticsPanel
        eyebrow="ACCOUNT PRIORITY"
        title="High-intent accounts"
        className="account-segment-panel"
        action={<><Flame size={13} /> UP TO 5 ACCOUNTS</>}
      >
        {companies.length > 0 ? (
          <div className="priority-account-list">
            {companies.map((company, index) => (
              <Link className="priority-account" to={`/companies/${company._id}`} key={company._id}>
                <span className={`priority-account-rank rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span>
                <span className="priority-account-copy">
                  <strong>{company.companyName}</strong>
                  <small>{[company.industry, company.location].filter(Boolean).join(' · ') || 'Account details unavailable'}</small>
                </span>
                <span className="priority-account-score"><strong>{formatCount(company.intentScore)}</strong><small>INTENT</small></span>
                <ArrowUpRight size={14} className="priority-account-arrow" />
              </Link>
            ))}
          </div>
        ) : <div className="revenue-empty">No high-intent accounts are available.</div>}
      </AnalyticsPanel>

      <AnalyticsPanel
        eyebrow="PORTFOLIO COVERAGE"
        title="Company segmentation"
        className="segment-unavailable-panel"
      >
        <Unavailable title="Breakdown unavailable">The current API response includes only the top high-intent accounts. Full industry, location, and company-size distributions are not available.</Unavailable>
      </AnalyticsPanel>
    </>
  );
}

export function AnalyticsWorkspace({ dashboard }) {
  const view = getAnalyticsPresentation(dashboard);
  const { metrics } = view;
  const noData = !hasAnalyticsData(dashboard);
  const leadAvailable = view.leadAnalyticsAvailable;

  return (
    <main className="analytics-workspace">
      <AnalyticsHeader generatedAt={dashboard.generatedAt} />

      {noData && (
        <div className="revenue-empty-banner" role="status">
          No analytics data yet. Visualizations will populate as visible companies, leads, campaigns, and activity are recorded.
        </div>
      )}

      <section className="analytics-overview" aria-label="Current performance snapshot">
        <div className="analytics-kpi-cluster">
          <div className="analytics-section-label"><span>01</span> CURRENT SNAPSHOT</div>
          <div className="analytics-kpi-grid">
            <MetricTile
              label="Open pipeline"
              value={formatCurrency(metrics.openPipelineValue)}
              detail={leadAvailable ? 'INR · excludes converted and lost' : 'Unavailable for your role'}
              icon={CircleDollarSign}
              tone="cyan"
            />
            <MetricTile
              label="Lead conversion"
              value={formatRate(metrics.conversionRate)}
              detail={leadAvailable ? `${formatCount(metrics.convertedLeads)} converted leads` : 'Unavailable for your role'}
              icon={Target}
              tone="blue"
            />
            <MetricTile
              label="Active accounts"
              value={formatCount(metrics.activeCompanies)}
              detail="Visible · non-archived companies"
              icon={Building2}
              tone="violet"
            />
          </div>
        </div>
        <aside className="kpi-history-honesty">
          <span className="history-icon"><Activity size={17} /></span>
          <div>
            <span className="analytics-section-label">PERFORMANCE TRENDS</span>
            <strong>Historical KPI trend unavailable</strong>
            <p>The API returns current KPI totals, not dated KPI snapshots. No period-over-period change is inferred.</p>
          </div>
        </aside>
      </section>

      <div className="analytics-section-label analytics-section-label-spaced"><span>02</span> INTENT INTELLIGENCE</div>
      <section className="analytics-grid analytics-grid-intelligence" aria-label="Buying intent and company activity">
        <IntentBreakdown data={view.intentDistribution} />
        <ActivityTrend data={view.activityTrend} periodDays={view.periodDays} />
      </section>

      <div className="analytics-section-label analytics-section-label-spaced"><span>03</span> PIPELINE &amp; ACQUISITION</div>
      <section className="analytics-grid analytics-grid-pipeline" aria-label="Lead pipeline and campaign performance">
        <LeadPipeline available={view.leadAnalyticsAvailable} stages={view.leadStages} metrics={metrics} />
        <CampaignEffectiveness available={view.campaignAnalyticsAvailable} campaigns={view.campaigns} />
      </section>

      <div className="analytics-section-label analytics-section-label-spaced"><span>04</span> ACCOUNT SEGMENTATION</div>
      <section className="analytics-grid analytics-grid-accounts" aria-label="Account priority and segmentation">
        <AccountSegmentation companies={view.highIntentAccounts} />
      </section>

      <footer className="analytics-scope-note">
        <span><UsersRound size={14} /> ROLE-SCOPED RESULTS</span>
        <span>Company visibility and unavailable role data follow the existing analytics API permissions.</span>
        {!view.campaignAnalyticsAvailable && <span className="scope-notice">Campaign analytics unavailable</span>}
      </footer>
    </main>
  );
}

function AnalyticsError({ message, onRetry }) {
  return (
    <main className="analytics-workspace">
      <AnalyticsHeader />
      <div className="analytics-state analytics-state-error" role="alert">
        <span className="analytics-state-icon"><Activity size={20} /></span>
        <h2>Analytics could not be loaded</h2>
        <p>{message}</p>
        <button type="button" className="analytics-retry" onClick={onRetry}>Retry analytics</button>
      </div>
    </main>
  );
}

export default function AnalyticsPage() {
  const [dashboard, setDashboard] = useState(null);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getDashboardAnalytics({ signal: controller.signal })
      .then((result) => {
        setDashboard(result);
        setStatus('success');
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setErrorMessage(error.response?.data?.message || 'Check your connection and try again.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [reloadKey]);

  function retry() {
    setStatus('loading');
    setReloadKey((key) => key + 1);
  }

  if (status === 'loading') {
    return (
      <main className="analytics-workspace">
        <AnalyticsHeader />
        <div className="analytics-state" role="status">
          <span className="analytics-loading-orb" />
          <strong>Gathering revenue signals</strong>
          <span>Loading role-scoped workspace analytics…</span>
        </div>
      </main>
    );
  }

  if (status === 'error') return <AnalyticsError message={errorMessage} onRetry={retry} />;

  return <AnalyticsWorkspace dashboard={dashboard} />;
}
