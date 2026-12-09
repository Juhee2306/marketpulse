import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAnalyticsPresentation } from '../src/data/analyticsPresentation.js';

function dashboardData(overrides = {}) {
  const metrics = {
    activeCompanies: 3,
    highIntentCompanies: 1,
    mediumIntentCompanies: 1,
    lowIntentCompanies: 1,
    totalContacts: 4,
    totalLeads: 5,
    openPipelineValue: 125000,
    convertedLeads: 1,
    conversionRate: 20,
    activeCampaigns: 2,
  };
  const intentDistribution = [
    { classification: 'Low Intent', count: 1 },
    { classification: 'Medium Intent', count: 1 },
    { classification: 'High Intent', count: 1 },
  ];
  const activityTrend = [{ date: '2026-12-09', eventCount: 3 }];
  const leadStatusDistribution = [{ status: 'New', count: 2 }];
  const campaignPerformance = [{
    campaignId: 'campaign-1',
    campaignName: 'Manufacturing Growth',
    enquiryCount: 4,
    conversionCount: 1,
    conversionRate: 25,
  }];
  const highIntentCompanies = [{
    _id: 'company-1',
    companyName: 'Aurum Works',
    industry: 'Manufacturing',
    location: 'Jaipur',
    intentScore: 80,
  }];

  return {
    periodDays: 30,
    availability: { leadAnalytics: true, campaignAnalytics: true },
    metrics,
    intentDistribution,
    activityTrend,
    leadStatusDistribution,
    campaignPerformance,
    highIntentCompanies,
    ...overrides,
  };
}

describe('Analytics presentation data', () => {
  it('passes through available API dimensions without manufacturing historical series', () => {
    const dashboard = dashboardData();
    const presentation = getAnalyticsPresentation(dashboard);

    assert.strictEqual(presentation.metrics, dashboard.metrics);
    assert.strictEqual(presentation.intentDistribution, dashboard.intentDistribution);
    assert.strictEqual(presentation.activityTrend, dashboard.activityTrend);
    assert.equal(presentation.periodDays, 30);
    assert.strictEqual(presentation.leadStages, dashboard.leadStatusDistribution);
    assert.strictEqual(presentation.campaigns, dashboard.campaignPerformance);
    assert.strictEqual(presentation.highIntentAccounts, dashboard.highIntentCompanies);
    assert.equal(presentation.historicalKpiTrendAvailable, false);
    assert.equal(presentation.historicalIntentTrendAvailable, false);
    assert.equal(presentation.companySegmentationAvailable, false);
  });

  it('does not expose role-restricted lead or campaign breakdowns', () => {
    const dashboard = dashboardData({
      availability: { leadAnalytics: false, campaignAnalytics: false },
      leadStatusDistribution: null,
      campaignPerformance: null,
    });
    const presentation = getAnalyticsPresentation(dashboard);

    assert.equal(presentation.leadAnalyticsAvailable, false);
    assert.equal(presentation.leadStages, null);
    assert.equal(presentation.campaignAnalyticsAvailable, false);
    assert.equal(presentation.campaigns, null);
  });
});
