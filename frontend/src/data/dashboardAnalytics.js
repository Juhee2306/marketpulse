const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const countFormatter = new Intl.NumberFormat('en-IN');

export function formatCount(value) {
  return value === null ? 'Unavailable' : countFormatter.format(value);
}

function formatRate(value) {
  return value === null
    ? 'Unavailable'
    : `${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(value)}%`;
}

export function formatUpdatedAt(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function dashboardMetrics(dashboard) {
  const { metrics, availability } = dashboard;
  return [
    {
      label: 'Active companies',
      value: formatCount(metrics.activeCompanies),
      detail: 'Not archived · status is not Inactive',
      kind: 'blue',
    },
    {
      label: 'Total contacts',
      value: formatCount(metrics.totalContacts),
      detail: 'For visible, non-archived companies',
      kind: 'amber',
    },
    {
      label: 'Total leads',
      value: formatCount(metrics.totalLeads),
      detail: availability.leadAnalytics ? 'All documented stages' : 'Unavailable for your role',
      kind: 'cyan',
      unavailable: !availability.leadAnalytics,
    },
    {
      label: 'High-intent companies',
      value: formatCount(metrics.highIntentCompanies),
      detail: 'Current High Intent classification',
      kind: 'cyan',
    },
    {
      label: 'Open pipeline value',
      value: metrics.openPipelineValue === null ? 'Unavailable' : inrFormatter.format(metrics.openPipelineValue),
      detail: availability.leadAnalytics ? 'INR · excludes Converted and Lost' : 'Unavailable for your role',
      kind: 'green',
      unavailable: !availability.leadAnalytics,
    },
    {
      label: 'Active campaigns',
      value: formatCount(metrics.activeCampaigns),
      detail: availability.campaignAnalytics ? 'Not archived · status Active' : 'Unavailable for your role',
      kind: 'blue',
      unavailable: !availability.campaignAnalytics,
    },
    {
      label: 'Converted leads',
      value: formatCount(metrics.convertedLeads),
      detail: availability.leadAnalytics ? 'Visible lead records' : 'Unavailable for your role',
      kind: 'amber',
      unavailable: !availability.leadAnalytics,
    },
    {
      label: 'Lead conversion rate',
      value: formatRate(metrics.conversionRate),
      detail: availability.leadAnalytics ? 'Converted / total visible leads' : 'Unavailable for your role',
      kind: 'green',
      unavailable: !availability.leadAnalytics,
    },
  ];
}

export function hasAnalyticsData(dashboard) {
  const metrics = dashboard.metrics;
  return metrics.activeCompanies > 0 ||
    metrics.totalContacts > 0 ||
    (metrics.totalLeads || 0) > 0 ||
    (metrics.activeCampaigns || 0) > 0 ||
    dashboard.activityTrend.some((item) => item.eventCount > 0) ||
    (dashboard.campaignPerformance?.length || 0) > 0;
}
