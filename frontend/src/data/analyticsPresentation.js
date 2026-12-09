export function getAnalyticsPresentation(dashboard) {
  const { availability, metrics } = dashboard;
  return {
    metrics,
    intentDistribution: dashboard.intentDistribution,
    activityTrend: dashboard.activityTrend,
    periodDays: dashboard.periodDays,
    leadAnalyticsAvailable: availability.leadAnalytics,
    leadStages: availability.leadAnalytics ? dashboard.leadStatusDistribution : null,
    campaignAnalyticsAvailable: availability.campaignAnalytics,
    campaigns: availability.campaignAnalytics ? dashboard.campaignPerformance : null,
    highIntentAccounts: dashboard.highIntentCompanies,
    historicalKpiTrendAvailable: false,
    historicalIntentTrendAvailable: false,
    companySegmentationAvailable: false,
  };
}
