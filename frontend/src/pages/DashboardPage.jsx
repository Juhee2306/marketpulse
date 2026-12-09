import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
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
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import ChartPanel from '../components/ChartPanel.jsx';
import { getDashboardAnalytics } from '../api/analytics.js';
import {
  dashboardMetrics,
  formatCount,
  formatUpdatedAt,
  hasAnalyticsData,
} from '../data/dashboardAnalytics.js';

const metricIcons = {
  blue: Building2,
  cyan: Target,
  green: CircleDollarSign,
  amber: UsersRound,
};

const intentColors = {
  'Low Intent': '#667688',
  'Medium Intent': '#e8ad58',
  'High Intent': '#45c6e8',
};

const stageColors = {
  New: '#57697c',
  Contacted: '#4b8ac4',
  Qualified: '#43b6d2',
  Proposal: '#5bc49e',
  Negotiation: '#9acb74',
  Converted: '#53d59d',
  Lost: '#bd6b72',
};

const eventLabels = {
  HOMEPAGE_VISIT: 'Visited homepage',
  PRODUCT_PAGE_VISIT: 'Visited product page',
  PRICING_PAGE_VISIT: 'Visited pricing page',
  BROCHURE_DOWNLOAD: 'Downloaded brochure',
  CONTACT_FORM_SUBMISSION: 'Submitted contact form',
};

const tooltipStyle = {
  backgroundColor: '#111922',
  border: '1px solid rgba(147, 174, 196, .16)',
  borderRadius: '8px',
  color: '#eaf2f8',
  fontSize: '12px',
};

const countFormatter = new Intl.NumberFormat('en-IN');

function formatActivityTime(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function Metric({ metric }) {
  const Icon = metricIcons[metric.kind];
  return (
    <article className={`metric metric-${metric.kind}`}>
      <div className="metric-topline">
        <span className="metric-label">{metric.label}</span>
        <span className="metric-icon"><Icon size={16} strokeWidth={1.8} /></span>
      </div>
      <div className="metric-value-row">
        <strong className={metric.unavailable ? 'metric-value-unavailable' : ''}>{metric.value}</strong>
      </div>
      <div className="metric-detail">{metric.detail}</div>
    </article>
  );
}

function SectionHeader({ generatedAt }) {
  return (
    <div className="dashboard-heading">
      <div>
        <span className="eyebrow"><span className="eyebrow-line" /> REVENUE OVERVIEW</span>
        <h1>Signals worth acting on.</h1>
        <p>A focused view of account intent, pipeline movement, and campaign outcomes.</p>
      </div>
      <div className="dashboard-context">
        <span className="context-icon"><Activity size={17} /></span>
        <span>
          <strong>Workspace analytics</strong>
          <small>{generatedAt ? `Updated ${formatUpdatedAt(generatedAt)}` : 'Live data unavailable'}</small>
        </span>
      </div>
    </div>
  );
}

function ChartEmpty({ message }) {
  return <div className="chart-empty-state" role="status">{message}</div>;
}

export function IntentTrendChart({ data }) {
  const hasActivity = data.some((item) => item.eventCount > 0);
  return (
    <ChartPanel
      title="Buying intent activity"
      subtitle="TRACKED COMPANY EVENTS"
      label="LIVE"
      className="trend-panel"
      action={<span className="chart-period"><Clock3 size={12} />Last 30 days</span>}
    >
      {hasActivity ? (
        <div className="chart-canvas trend-canvas">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4bc8e8" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#4bc8e8" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(156, 179, 197, .10)" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => value.slice(5)}
                tick={{ fill: '#78899a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickMargin={12}
                interval={4}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#78899a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: '#9badbc', paddingBottom: 5 }}
                formatter={(value) => [`${value} events`, 'Tracked activity']}
              />
              <Area
                type="monotone"
                dataKey="eventCount"
                name="Tracked activity"
                stroke="#55cce9"
                strokeWidth={2.5}
                fill="url(#activityFill)"
                activeDot={{ r: 4, fill: '#55cce9', stroke: '#091018', strokeWidth: 2 }}
                isAnimationActive
                animationDuration={800}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : <ChartEmpty message="No company activity was recorded in the last 30 days." />}
      <div className="chart-footnote">
        <span>Activity events for visible, non-archived companies</span>
        <span>Daily totals · UTC</span>
      </div>
    </ChartPanel>
  );
}

export function IntentDistribution({ data }) {
  const chartData = data.map((item) => ({
    name: item.classification,
    value: item.count,
    color: intentColors[item.classification],
  }));
  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <ChartPanel title="Intent distribution" subtitle="ACTIVE ACCOUNT MIX" label="LIVE" className="distribution-panel">
      {total > 0 ? (
        <div className="distribution-content">
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="69%"
                  outerRadius="91%"
                  paddingAngle={3}
                  stroke="none"
                  isAnimationActive
                  animationDuration={700}
                >
                  {chartData.map((item) => <Cell key={item.name} fill={item.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} companies`, '']} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <strong>{countFormatter.format(total)}</strong>
              <span>companies</span>
            </div>
          </div>
          <div className="distribution-legend">
            {chartData.map((item) => (
              <div className="distribution-row" key={item.name}>
                <span className="distribution-name"><i style={{ backgroundColor: item.color }} />{item.name}</span>
                <strong>{countFormatter.format(item.value)}</strong>
                <small>{Math.round((item.value / total) * 100)}%</small>
              </div>
            ))}
          </div>
        </div>
      ) : <ChartEmpty message="No active companies are available for intent classification." />}
      <div className="chart-footnote">
        <span>Low 0–39 · Medium 40–69 · High 70–100</span>
        <span>Non-archived companies</span>
      </div>
    </ChartPanel>
  );
}

export function PipelineChart({ data, available, totalLeads }) {
  const chartData = data || [];
  return (
    <ChartPanel
      title="Lead pipeline"
      subtitle="STAGE DISTRIBUTION"
      label="LIVE"
      className="pipeline-panel"
      action={<span className="pipeline-total">{formatCount(totalLeads)} <small>leads</small></span>}
    >
      {!available ? (
        <ChartEmpty message="Lead analytics are unavailable for this role." />
      ) : chartData.length > 0 ? (
        <div className="chart-canvas pipeline-canvas">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData.map((item) => ({
                stage: item.status,
                leads: item.count,
                color: stageColors[item.status] || '#718394',
              }))}
              layout="vertical"
              margin={{ top: 4, right: 30, left: 0, bottom: 0 }}
              barCategoryGap={10}
            >
              <CartesianGrid stroke="rgba(156, 179, 197, .08)" horizontal={false} />
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="stage"
                width={82}
                tick={{ fill: '#9aabba', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,.025)' }}
                contentStyle={tooltipStyle}
                formatter={(value) => [`${value} leads`, 'Stage total']}
              />
              <Bar dataKey="leads" radius={[0, 4, 4, 0]} maxBarSize={15} isAnimationActive animationDuration={650}>
                {chartData.map((item) => <Cell key={item.status} fill={stageColors[item.status] || '#718394'} />)}
                <LabelList dataKey="leads" position="right" fill="#c6d1da" fontSize={10} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : <ChartEmpty message="No leads are available for this view." />}
      <div className="chart-footnote">
        <span>All documented lead statuses</span>
        <span>Archived companies excluded</span>
      </div>
    </ChartPanel>
  );
}

export function CampaignChart({ data, available }) {
  const campaigns = data || [];
  return (
    <ChartPanel title="Campaign performance" subtitle="LEAD OUTCOMES" label="LIVE" className="campaign-panel">
      {!available ? (
        <ChartEmpty message="Campaign analytics are unavailable for this role." />
      ) : campaigns.length > 0 ? (
        <div className="chart-canvas campaign-canvas">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={campaigns} margin={{ top: 10, right: 2, left: -24, bottom: 0 }} barGap={5}>
              <CartesianGrid stroke="rgba(156, 179, 197, .09)" vertical={false} />
              <XAxis
                dataKey="campaignName"
                tick={{ fill: '#8999a8', fontSize: 9 }}
                axisLine={false}
                tickLine={false}
                tickMargin={9}
                interval={0}
                tickFormatter={(value) => value.length > 14 ? `${value.slice(0, 12)}…` : value}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#78899a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickMargin={7}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(value) => value}
                formatter={(value, name) => [`${value} leads`, name]}
              />
              <Legend
                verticalAlign="top"
                align="right"
                height={28}
                iconType="circle"
                iconSize={7}
                formatter={(value) => <span className="rechart-legend">{value}</span>}
              />
              <Bar dataKey="enquiryCount" name="Enquiries" fill="#344657" radius={[3, 3, 0, 0]} maxBarSize={22} />
              <Bar dataKey="conversionCount" name="Conversions" fill="#4fc6e5" radius={[3, 3, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : <ChartEmpty message="No non-archived campaigns are available." />}
      <div className="chart-footnote">
        <span>Counts come from Leads linked to each campaign</span>
        <span>Up to 6 · archived campaigns excluded</span>
      </div>
    </ChartPanel>
  );
}

function accountInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'CO';
}

export function HighIntentAccounts({ data }) {
  return (
    <ChartPanel
      title="Accounts to watch"
      subtitle="HIGH-INTENT COMPANIES"
      label="LIVE"
      className="accounts-panel"
      action={<Link className="text-link" to="/companies">View accounts <ArrowRight size={13} /></Link>}
    >
      {data.length > 0 ? (
        <div className="account-list">
          {data.map((account, index) => (
            <Link className="account-row" key={account._id} to={`/companies/${account._id}`}>
              <span className={`account-initials account-initials-${(index % 4) + 1}`}>
                {accountInitials(account.companyName)}
              </span>
              <span className="account-copy">
                <strong>{account.companyName}</strong>
                <span>{account.industry}</span>
                <small>{account.location}</small>
              </span>
              <span className="account-score">
                <strong>{account.intentScore}</strong>
                <span>INTENT</span>
              </span>
            </Link>
          ))}
        </div>
      ) : <ChartEmpty message="No high-intent companies are available." />}
      <div className="accounts-footnote">
        <span><Flame size={14} /> Ranked by current intent score</span>
        <span>TOP 5</span>
      </div>
    </ChartPanel>
  );
}

function activityType(eventType) {
  return eventType === 'CONTACT_FORM_SUBMISSION' ? 'lead' : 'intent';
}

export function RecentActivity({ data }) {
  return (
    <ChartPanel
      title="Recent account activity"
      subtitle="SIGNAL FEED"
      label="LIVE"
      className="activity-panel"
      action={<Link className="text-link" to="/intent">Buying intent <ArrowRight size={13} /></Link>}
    >
      {data.length > 0 ? (
        <div className="activity-list">
          {data.map((item) => {
            const type = activityType(item.eventType);
            const Icon = type === 'lead' ? UsersRound : Flame;
            return (
              <Link
                className="activity-row"
                key={item._id}
                to={`/companies/${item.company._id}`}
              >
                <span className={`activity-icon activity-${type}`}><Icon size={15} /></span>
                <span className="activity-copy">
                  <strong>{item.company.companyName}</strong>
                  <span>{eventLabels[item.eventType] || item.eventType}</span>
                  <small>{item.visitedPage} · {formatActivityTime(item.timestamp)}</small>
                </span>
              </Link>
            );
          })}
        </div>
      ) : <ChartEmpty message="No activity is available for visible companies." />}
      <div className="activity-footnote">
        <span>Latest company-linked activity records</span>
        <span>Most recent first</span>
      </div>
    </ChartPanel>
  );
}

function DashboardError({ message, onRetry }) {
  return (
    <div className="dashboard-page">
      <SectionHeader />
      <div className="dashboard-error-state" role="alert">
        <strong>Dashboard analytics could not be loaded.</strong>
        <span>{message}</span>
        <button className="dashboard-retry-button" type="button" onClick={onRetry}>Try again</button>
      </div>
    </div>
  );
}

export default function DashboardPage() {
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
      <div className="dashboard-page">
        <div className="dashboard-state" role="status">Loading live workspace analytics...</div>
      </div>
    );
  }

  if (status === 'error') return <DashboardError message={errorMessage} onRetry={retry} />;

  const metrics = dashboardMetrics(dashboard);
  const noData = !hasAnalyticsData(dashboard);

  return (
    <div className="dashboard-page">
      <SectionHeader generatedAt={dashboard.generatedAt} />

      {noData && (
        <div className="dashboard-empty-state" role="status">
          No analytics data yet. Dashboard metrics will populate as companies, contacts, leads, campaigns, and activity are recorded.
        </div>
      )}

      <section className="metric-grid" aria-label="Live key performance indicators">
        {metrics.map((metric) => <Metric metric={metric} key={metric.label} />)}
      </section>

      <div className="dashboard-grid dashboard-grid-primary">
        <IntentTrendChart data={dashboard.activityTrend} />
        <IntentDistribution data={dashboard.intentDistribution} />
      </div>

      <div className="dashboard-grid dashboard-grid-secondary">
        <PipelineChart
          data={dashboard.leadStatusDistribution}
          available={dashboard.availability.leadAnalytics}
          totalLeads={dashboard.metrics.totalLeads}
        />
        <CampaignChart
          data={dashboard.campaignPerformance}
          available={dashboard.availability.campaignAnalytics}
        />
      </div>

      <div className="dashboard-grid dashboard-grid-secondary">
        <HighIntentAccounts data={dashboard.highIntentCompanies} />
        <RecentActivity data={dashboard.recentActivity} />
      </div>

      <div className="dashboard-disclaimer">
        <span>Data scope</span>
        <span>Aggregates exclude archived records and follow your role's company visibility.</span>
      </div>
    </div>
  );
}
