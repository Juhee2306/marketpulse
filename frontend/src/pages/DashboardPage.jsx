import {
  Activity,
  ArrowRight,
  ArrowUpRight,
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
import { dashboardData } from '../data/dashboard.js';

const metricIcons = {
  blue: Building2,
  cyan: Target,
  green: CircleDollarSign,
  amber: UsersRound,
};

const activityIcons = {
  intent: Flame,
  lead: UsersRound,
  campaign: Target,
  task: Clock3,
};

const tooltipStyle = {
  backgroundColor: '#111922',
  border: '1px solid rgba(147, 174, 196, .16)',
  borderRadius: '8px',
  color: '#eaf2f8',
  fontSize: '12px',
};

function Metric({ metric }) {
  const Icon = metricIcons[metric.kind];
  return (
    <article className={`metric metric-${metric.kind}`}>
      <div className="metric-topline">
        <span className="metric-label">{metric.label}</span>
        <span className="metric-icon"><Icon size={16} strokeWidth={1.8} /></span>
      </div>
      <div className="metric-value-row">
        <strong>{metric.value}</strong>
        <span className="metric-change"><ArrowUpRight size={13} /> {metric.change}</span>
      </div>
      <div className="metric-detail">{metric.detail}</div>
    </article>
  );
}

function SectionHeader() {
  return (
    <div className="dashboard-heading">
      <div>
        <span className="eyebrow"><span className="eyebrow-line" /> REVENUE OVERVIEW</span>
        <h1>Signals worth acting on.</h1>
        <p>A focused view of account intent, pipeline movement, and campaign reach.</p>
      </div>
      <div className="dashboard-context">
        <span className="context-icon"><Activity size={17} /></span>
        <span>
          <strong>Workspace snapshot</strong>
          <small>Illustrative 12-week view</small>
        </span>
      </div>
    </div>
  );
}

function IntentTrendChart() {
  return (
    <ChartPanel
      title="Buying intent trend"
      subtitle="SIGNAL MOMENTUM"
      className="trend-panel"
      action={<span className="chart-period"><Clock3 size={12} />12-week sample</span>}
    >
      <div className="trend-legend">
        <span><i className="legend-dot legend-current" /> Current period</span>
        <span><i className="legend-dot legend-previous" /> Previous period</span>
        <span className="trend-lift"><ArrowUpRight size={14} /> 26% lift</span>
      </div>
      <div className="chart-canvas trend-canvas">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={dashboardData.intentTrend} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="intentFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4bc8e8" stopOpacity={0.24} />
                <stop offset="95%" stopColor="#4bc8e8" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(156, 179, 197, .10)" vertical={false} />
            <XAxis
              dataKey="week"
              tick={{ fill: '#78899a', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickMargin={12}
              interval={1}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fill: '#78899a', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickMargin={8}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: '#9badbc', paddingBottom: 5 }}
              formatter={(value, name) => [`${value} pts`, name === 'score' ? 'Current' : 'Previous']}
            />
            <Area
              type="monotone"
              dataKey="previous"
              stroke="#708193"
              strokeWidth={1.5}
              strokeDasharray="4 5"
              fill="transparent"
              activeDot={false}
              isAnimationActive
              animationDuration={700}
            />
            <Area
              type="monotone"
              dataKey="score"
              stroke="#55cce9"
              strokeWidth={2.5}
              fill="url(#intentFill)"
              activeDot={{ r: 4, fill: '#55cce9', stroke: '#091018', strokeWidth: 2 }}
              isAnimationActive
              animationDuration={800}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-footnote">
        <span>Average account intent index</span>
        <span>Scaled 0–100 · sample data</span>
      </div>
    </ChartPanel>
  );
}

function IntentDistribution() {
  const total = dashboardData.intentDistribution.reduce((sum, item) => sum + item.value, 0);

  return (
    <ChartPanel title="Intent distribution" subtitle="ACCOUNT MIX" className="distribution-panel">
      <div className="distribution-content">
        <div className="donut-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={dashboardData.intentDistribution}
                dataKey="value"
                nameKey="name"
                innerRadius="69%"
                outerRadius="91%"
                paddingAngle={3}
                stroke="none"
                isAnimationActive
                animationDuration={700}
              >
                {dashboardData.intentDistribution.map((item) => (
                  <Cell key={item.name} fill={item.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} accounts`, '']} />
            </PieChart>
          </ResponsiveContainer>
          <div className="donut-center">
            <strong>{total.toLocaleString()}</strong>
            <span>accounts</span>
          </div>
        </div>
        <div className="distribution-legend">
          {dashboardData.intentDistribution.map((item) => (
            <div className="distribution-row" key={item.name}>
              <span className="distribution-name"><i style={{ backgroundColor: item.color }} />{item.name}</span>
              <strong>{item.value.toLocaleString()}</strong>
              <small>{Math.round((item.value / total) * 100)}%</small>
            </div>
          ))}
        </div>
      </div>
      <div className="distribution-insight">
        <ArrowUpRight size={15} />
        <span>High-intent share is up <strong>4.2 pts</strong> in this sample period.</span>
      </div>
    </ChartPanel>
  );
}

function PipelineChart() {
  return (
    <ChartPanel
      title="Lead pipeline"
      subtitle="STAGE DISTRIBUTION"
      className="pipeline-panel"
      action={<span className="pipeline-total">287 <small>sample leads</small></span>}
    >
      <div className="chart-canvas pipeline-canvas">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={dashboardData.leadPipeline}
            layout="vertical"
            margin={{ top: 4, right: 30, left: 0, bottom: 0 }}
            barCategoryGap={10}
          >
            <CartesianGrid stroke="rgba(156, 179, 197, .08)" horizontal={false} />
            <XAxis type="number" hide />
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
              {dashboardData.leadPipeline.map((item) => (
                <Cell key={item.stage} fill={item.color} />
              ))}
              <LabelList dataKey="leads" position="right" fill="#c6d1da" fontSize={10} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-footnote">
        <span>Current documented lead stages</span>
        <span>Illustrative distribution</span>
      </div>
    </ChartPanel>
  );
}

function CampaignChart() {
  return (
    <ChartPanel title="Campaign performance" subtitle="TARGET REACH" className="campaign-panel">
      <div className="chart-canvas campaign-canvas">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={dashboardData.campaigns} margin={{ top: 10, right: 2, left: -24, bottom: 0 }} barGap={5}>
            <CartesianGrid stroke="rgba(156, 179, 197, .09)" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: '#8999a8', fontSize: 9 }}
              axisLine={false}
              tickLine={false}
              tickMargin={9}
              interval={0}
            />
            <YAxis
              tick={{ fill: '#78899a', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickMargin={7}
            />
            <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [`${value} companies`, name]} />
            <Legend
              verticalAlign="top"
              align="right"
              height={28}
              iconType="circle"
              iconSize={7}
              formatter={(value) => <span className="rechart-legend">{value}</span>}
            />
            <Bar dataKey="target" name="Target audience" fill="#344657" radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Bar dataKey="reached" name="Engaged accounts" fill="#4fc6e5" radius={[3, 3, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-footnote">
        <span>Target audience vs. engaged accounts</span>
        <span>Sample campaign data</span>
      </div>
    </ChartPanel>
  );
}

function HighIntentAccounts() {
  return (
    <ChartPanel
      title="Accounts to watch"
      subtitle="HIGH-INTENT SIGNALS"
      className="accounts-panel"
      action={<Link className="text-link" to="/companies">View accounts <ArrowRight size={13} /></Link>}
    >
      <div className="account-list">
        {dashboardData.accounts.map((account, index) => (
          <article className="account-row" key={account.name}>
            <span className={`account-initials account-initials-${index + 1}`}>{account.initials}</span>
            <div className="account-copy">
              <strong>{account.name}</strong>
              <span>{account.industry}</span>
              <small><i />{account.signal}</small>
            </div>
            <div className="account-score">
              <strong>{account.score}</strong>
              <span>INTENT</span>
            </div>
          </article>
        ))}
      </div>
      <div className="accounts-footnote">
        <span><Flame size={14} /> Ranked by sample intent score</span>
        <span>DEMO</span>
      </div>
    </ChartPanel>
  );
}

function RecentActivity() {
  return (
    <ChartPanel
      title="Recent account activity"
      subtitle="SIGNAL FEED"
      className="activity-panel"
      action={<Link className="text-link" to="/notifications">View all <ArrowRight size={13} /></Link>}
    >
      <div className="activity-list">
        {dashboardData.activity.map((item) => {
          const Icon = activityIcons[item.type];
          return (
            <article className="activity-row" key={`${item.company}-${item.action}`}>
              <span className={`activity-icon activity-${item.type}`}><Icon size={15} /></span>
              <div className="activity-copy">
                <strong>{item.company}</strong>
                <span>{item.action}</span>
                <small>{item.detail}</small>
              </div>
            </article>
          );
        })}
      </div>
      <div className="activity-footnote">
        <span>Sample timeline · not connected to live activity</span>
        <span>12:00 UTC</span>
      </div>
    </ChartPanel>
  );
}

export default function DashboardPage() {
  return (
    <div className="dashboard-page">
      <SectionHeader />

      <div className="demo-notice">
        <span className="demo-notice-dot" />
        <strong>DEMO DATA</strong>
        <span>Illustrative sample values only — not live MongoDB data or production analytics.</span>
      </div>

      <section className="metric-grid" aria-label="Sample key performance indicators">
        {dashboardData.metrics.map((metric) => <Metric metric={metric} key={metric.label} />)}
      </section>

      <div className="dashboard-grid dashboard-grid-primary">
        <IntentTrendChart />
        <IntentDistribution />
      </div>

      <div className="dashboard-grid dashboard-grid-secondary">
        <PipelineChart />
        <CampaignChart />
      </div>

      <div className="dashboard-grid dashboard-grid-secondary">
        <HighIntentAccounts />
        <RecentActivity />
      </div>

      <div className="dashboard-disclaimer">
        <span>Sample interface</span>
        <span>Charts and account details are static demo data. Business APIs are not connected in this milestone.</span>
      </div>
    </div>
  );
}
