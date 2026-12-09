const Activity = require('../models/Activity');
const Campaign = require('../models/Campaign');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');

const ACTIVITY_PERIOD_DAYS = 30;
const RECENT_ACTIVITY_LIMIT = 8;
const HIGH_INTENT_COMPANY_LIMIT = 5;
const CAMPAIGN_PERFORMANCE_LIMIT = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

function companyScopeMatch(user, prefix = '') {
  const match = { [`${prefix}isArchived`]: false };
  if (user.role === 'Sales Representative') {
    match[`${prefix}assignedTo`] = user._id;
  }
  return match;
}

function activityPeriod(now) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end.getTime() - (ACTIVITY_PERIOD_DAYS - 1) * DAY_MS);
  return { start, end: new Date(end.getTime() + DAY_MS) };
}

function countById(rows) {
  return new Map(rows.map((row) => [row._id, row.count]));
}

function dayLabels(start) {
  return Array.from({ length: ACTIVITY_PERIOD_DAYS }, (_, index) => {
    const date = new Date(start.getTime() + index * DAY_MS);
    return date.toISOString().slice(0, 10);
  });
}

function companyAnalyticsPipeline(user) {
  return [
    {
      $match: {
        ...companyScopeMatch(user),
        status: { $in: Company.COMPANY_STATUSES.filter((status) => status !== 'Inactive') },
      },
    },
    {
      $facet: {
        totals: [{ $count: 'activeCompanies' }],
        intentDistribution: [
          { $group: { _id: '$intentClassification', count: { $sum: 1 } } },
        ],
        highIntentCompanies: [
          { $match: { intentClassification: 'High Intent' } },
          { $sort: { intentScore: -1, updatedAt: -1, _id: 1 } },
          { $limit: HIGH_INTENT_COMPANY_LIMIT },
          {
            $project: {
              companyName: 1,
              industry: 1,
              location: 1,
              intentScore: 1,
              intentClassification: 1,
            },
          },
        ],
      },
    },
  ];
}

function contactCountPipeline(user) {
  return [
    {
      $lookup: {
        from: Company.collection.name,
        localField: 'company',
        foreignField: '_id',
        as: 'companyRecord',
      },
    },
    { $unwind: '$companyRecord' },
    { $match: companyScopeMatch(user, 'companyRecord.') },
    { $count: 'totalContacts' },
  ];
}

function leadAnalyticsPipeline(user) {
  const initialMatch = user.role === 'Sales Representative'
    ? { assignedTo: user._id }
    : {};

  return [
    { $match: initialMatch },
    {
      $lookup: {
        from: Company.collection.name,
        localField: 'company',
        foreignField: '_id',
        as: 'companyRecord',
      },
    },
    { $unwind: '$companyRecord' },
    { $match: companyScopeMatch(user, 'companyRecord.') },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalLeads: { $sum: 1 },
              convertedLeads: {
                $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
              },
              openPipelineValue: {
                $sum: {
                  $cond: [
                    { $in: ['$status', ['Converted', 'Lost']] },
                    0,
                    { $ifNull: ['$estimatedValue', 0] },
                  ],
                },
              },
            },
          },
        ],
        statusDistribution: [
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ],
      },
    },
  ];
}

function activityTrendPipeline(user, period) {
  return [
    {
      $match: {
        company: { $ne: null },
        timestamp: { $gte: period.start, $lt: period.end },
      },
    },
    {
      $lookup: {
        from: Company.collection.name,
        localField: 'company',
        foreignField: '_id',
        as: 'companyRecord',
      },
    },
    { $unwind: '$companyRecord' },
    { $match: companyScopeMatch(user, 'companyRecord.') },
    {
      $group: {
        _id: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: '$timestamp',
            timezone: 'UTC',
          },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];
}

function recentActivityPipeline(user) {
  return [
    { $match: { company: { $ne: null } } },
    {
      $lookup: {
        from: Company.collection.name,
        localField: 'company',
        foreignField: '_id',
        as: 'companyRecord',
      },
    },
    { $unwind: '$companyRecord' },
    { $match: companyScopeMatch(user, 'companyRecord.') },
    { $sort: { timestamp: -1, _id: -1 } },
    { $limit: RECENT_ACTIVITY_LIMIT },
    {
      $project: {
        eventType: 1,
        visitedPage: 1,
        timestamp: 1,
        company: {
          _id: '$companyRecord._id',
          companyName: '$companyRecord.companyName',
        },
      },
    },
  ];
}

function campaignAnalyticsPipeline() {
  return [
    { $match: { isArchived: false } },
    {
      $facet: {
        activeCampaigns: [
          { $match: { status: 'Active' } },
          { $count: 'count' },
        ],
        performance: [
          { $sort: { updatedAt: -1, _id: 1 } },
          { $limit: CAMPAIGN_PERFORMANCE_LIMIT },
          {
            $lookup: {
              from: Lead.collection.name,
              let: { campaignId: '$_id' },
              pipeline: [
                { $match: { $expr: { $eq: ['$campaign', '$$campaignId'] } } },
                {
                  $lookup: {
                    from: Company.collection.name,
                    localField: 'company',
                    foreignField: '_id',
                    as: 'companyRecord',
                  },
                },
                { $unwind: '$companyRecord' },
                { $match: { 'companyRecord.isArchived': false } },
                {
                  $group: {
                    _id: null,
                    enquiryCount: { $sum: 1 },
                    conversionCount: {
                      $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
                    },
                  },
                },
              ],
              as: 'leadStats',
            },
          },
          {
            $addFields: {
              leadStats: {
                $ifNull: [
                  { $arrayElemAt: ['$leadStats', 0] },
                  { enquiryCount: 0, conversionCount: 0 },
                ],
              },
            },
          },
          {
            $project: {
              campaignId: '$_id',
              campaignName: 1,
              status: 1,
              conversionTarget: 1,
              enquiryCount: '$leadStats.enquiryCount',
              conversionCount: '$leadStats.conversionCount',
              conversionRate: {
                $cond: [
                  { $gt: ['$leadStats.enquiryCount', 0] },
                  {
                    $multiply: [
                      { $divide: ['$leadStats.conversionCount', '$leadStats.enquiryCount'] },
                      100,
                    ],
                  },
                  0,
                ],
              },
            },
          },
        ],
      },
    },
  ];
}

async function getDashboardAnalytics(user, now = new Date()) {
  const { start, end } = activityPeriod(now);
  const canViewLeadAnalytics = user.role !== 'Marketing Manager';
  const canViewCampaignAnalytics = user.role !== 'Sales Representative';

  const [
    companyRows,
    contactRows,
    leadRows,
    activityTrendRows,
    recentActivity,
    campaignRows,
  ] = await Promise.all([
    Company.aggregate(companyAnalyticsPipeline(user)),
    Contact.aggregate(contactCountPipeline(user)),
    canViewLeadAnalytics ? Lead.aggregate(leadAnalyticsPipeline(user)) : Promise.resolve([]),
    Activity.aggregate(activityTrendPipeline(user, { start, end })),
    Activity.aggregate(recentActivityPipeline(user)),
    canViewCampaignAnalytics
      ? Campaign.aggregate(campaignAnalyticsPipeline())
      : Promise.resolve([]),
  ]);

  const companyResult = companyRows[0] || {};
  const companyCounts = countById(companyResult.intentDistribution || []);
  const companyTotals = companyResult.totals?.[0] || {};
  const leadResult = leadRows[0] || {};
  const leadTotals = leadResult.totals?.[0] || {};
  const leadCounts = countById(leadResult.statusDistribution || []);
  const campaignResult = campaignRows[0] || {};
  const activityCounts = countById(activityTrendRows);
  const activityLabels = dayLabels(start);
  const totalLeads = canViewLeadAnalytics ? (leadTotals.totalLeads || 0) : null;
  const convertedLeads = canViewLeadAnalytics ? (leadTotals.convertedLeads || 0) : null;

  return {
    generatedAt: now,
    periodDays: ACTIVITY_PERIOD_DAYS,
    availability: {
      leadAnalytics: canViewLeadAnalytics,
      campaignAnalytics: canViewCampaignAnalytics,
    },
    metrics: {
      activeCompanies: companyTotals.activeCompanies || 0,
      highIntentCompanies: companyCounts.get('High Intent') || 0,
      mediumIntentCompanies: companyCounts.get('Medium Intent') || 0,
      lowIntentCompanies: companyCounts.get('Low Intent') || 0,
      totalContacts: contactRows[0]?.totalContacts || 0,
      totalLeads,
      openPipelineValue: canViewLeadAnalytics ? (leadTotals.openPipelineValue || 0) : null,
      convertedLeads,
      conversionRate: canViewLeadAnalytics && totalLeads
        ? (convertedLeads / totalLeads) * 100
        : (canViewLeadAnalytics ? 0 : null),
      activeCampaigns: canViewCampaignAnalytics
        ? (campaignResult.activeCampaigns?.[0]?.count || 0)
        : null,
    },
    intentDistribution: Company.INTENT_CLASSIFICATIONS.map((classification) => ({
      classification,
      count: companyCounts.get(classification) || 0,
    })),
    leadStatusDistribution: canViewLeadAnalytics
      ? Lead.LEAD_STATUSES.map((status) => ({ status, count: leadCounts.get(status) || 0 }))
      : null,
    activityTrend: activityLabels.map((date) => ({
      date,
      eventCount: activityCounts.get(date) || 0,
    })),
    campaignPerformance: canViewCampaignAnalytics
      ? (campaignResult.performance || [])
      : null,
    highIntentCompanies: companyResult.highIntentCompanies || [],
    recentActivity,
  };
}

module.exports = {
  ACTIVITY_PERIOD_DAYS,
  getDashboardAnalytics,
};
