const mongoose = require('mongoose');
const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Company = require('../models/Company');
const Lead = require('../models/Lead');
const { CAMPAIGN_STATUSES } = require('../models/Campaign');
const { COMPANY_SIZES } = require('../models/Company');

const LIST_LIMIT_MAX = 100;
const EDITABLE_FIELDS = new Set([
  'campaignName',
  'description',
  'targetIndustry',
  'targetLocation',
  'targetCompanySizes',
  'minimumIntentScore',
  'conversionTarget',
  'startDate',
  'endDate',
  'status',
]);
const FILTER_FIELDS = new Set(['page', 'limit', 'search', 'status']);
const TARGETING_FIELDS = new Set([
  'targetIndustry',
  'targetLocation',
  'targetCompanySizes',
  'minimumIntentScore',
]);
const CAMPAIGN_READ_ROLES = ['Admin', 'Marketing Manager', 'Sales Manager'];
const CAMPAIGN_MANAGE_ROLES = ['Admin', 'Marketing Manager'];
const TARGET_MANAGE_ROLES = ['Admin', 'Marketing Manager', 'Sales Manager'];

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normalizeDatabaseError(error) {
  if (error.status) return error;
  if (['ValidationError', 'CastError'].includes(error.name)) {
    return httpError(400, error.message);
  }
  return error;
}

async function database(operation) {
  try {
    return await operation();
  } catch (error) {
    throw normalizeDatabaseError(error);
  }
}

function assertRole(user, roles) {
  if (!user || !roles.includes(user.role)) {
    throw httpError(403, 'You do not have permission to perform this action.');
  }
}

function validId(value, label) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw httpError(400, `${label} must be a valid ID.`);
  }
}

function stringValue(value, label, maximum, { allowEmpty = false } = {}) {
  if (typeof value !== 'string') throw httpError(400, `${label} must be a string.`);
  const trimmed = value.trim();
  if (!allowEmpty && !trimmed) throw httpError(400, `${label} cannot be empty.`);
  if (trimmed.length > maximum) {
    throw httpError(400, `${label} cannot exceed ${maximum} characters.`);
  }
  return trimmed;
}

function dateValue(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw httpError(400, `${label} must use YYYY-MM-DD format.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw httpError(400, `${label} must be a valid calendar date.`);
  }
  return date;
}

function assertDateRange(startDate, endDate) {
  if (startDate && endDate && endDate < startDate) {
    throw httpError(400, 'endDate must be on or after startDate.');
  }
}

function validateCampaignInput(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw httpError(400, 'A campaign object is required.');
  }
  const fields = Object.keys(input);
  const unsupported = fields.find((field) => !EDITABLE_FIELDS.has(field));
  if (unsupported) throw httpError(400, `Unsupported campaign field: ${unsupported}.`);
  if (partial && fields.length === 0) throw httpError(400, 'At least one campaign field is required.');

  const data = {};
  for (const field of fields) {
    const value = input[field];
    if (field === 'campaignName') {
      data[field] = stringValue(value, field, 150);
    } else if (field === 'description') {
      data[field] = stringValue(value, field, 5000, { allowEmpty: true });
    } else if (field === 'targetIndustry' || field === 'targetLocation') {
      data[field] = stringValue(value, field, 100, { allowEmpty: true });
    } else if (field === 'targetCompanySizes') {
      if (!Array.isArray(value) || value.some((size) => !COMPANY_SIZES.includes(size))) {
        throw httpError(400, 'targetCompanySizes must contain only Small, Medium, or Large.');
      }
      if (new Set(value).size !== value.length) {
        throw httpError(400, 'targetCompanySizes cannot contain duplicates.');
      }
      data[field] = value;
    } else if (field === 'minimumIntentScore') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
        throw httpError(400, 'minimumIntentScore must be a number from 0 to 100.');
      }
      data[field] = value;
    } else if (field === 'conversionTarget') {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
        throw httpError(400, 'conversionTarget must be a non-negative whole number.');
      }
      data[field] = value;
    } else if (field === 'startDate' || field === 'endDate') {
      data[field] = dateValue(value, field);
    } else if (field === 'status') {
      if (!CAMPAIGN_STATUSES.includes(value)) {
        throw httpError(400, `status must be ${CAMPAIGN_STATUSES.join(', ')}.`);
      }
      data[field] = value;
    }
  }

  if (!partial) {
    for (const required of ['campaignName', 'conversionTarget', 'startDate', 'endDate']) {
      if (!Object.hasOwn(data, required)) throw httpError(400, `${required} is required.`);
    }
  }
  assertDateRange(data.startDate, data.endDate);
  return data;
}

function validateTargetCompanyInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw httpError(400, 'A target company object is required.');
  }
  const unsupportedField = Object.keys(input).find((field) => field !== 'companyId');
  if (unsupportedField) throw httpError(400, `Unsupported target company field: ${unsupportedField}.`);
  validId(input.companyId, 'company');
  return input.companyId;
}

function validateListQuery(query) {
  const unsupported = Object.keys(query).find((field) => !FILTER_FIELDS.has(field));
  if (unsupported) throw httpError(400, `Unsupported query parameter: ${unsupported}.`);

  const parsePositiveInteger = (value, label, fallback, maximum = Number.MAX_SAFE_INTEGER) => {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
      throw httpError(400, `${label} must be a positive integer.`);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
      throw httpError(400, `${label} must be between 1 and ${maximum}.`);
    }
    return parsed;
  };

  const page = parsePositiveInteger(query.page, 'page', 1);
  const limit = parsePositiveInteger(query.limit, 'limit', 12, LIST_LIMIT_MAX);
  const filter = { isArchived: false };
  if (query.status !== undefined) {
    if (!CAMPAIGN_STATUSES.includes(query.status)) throw httpError(400, 'Invalid campaign status filter.');
    filter.status = query.status;
  }
  if (query.search !== undefined) {
    const search = stringValue(query.search, 'search', 100, { allowEmpty: true });
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const expression = new RegExp(escaped, 'i');
      filter.$or = [
        { campaignName: expression },
        { targetIndustry: expression },
        { targetLocation: expression },
      ];
    }
  }
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) throw httpError(400, 'page and limit exceed the supported range.');
  return { filter, page, limit, skip };
}

function normalizeForMatch(value) {
  return typeof value === 'string' ? value.trim().toLocaleLowerCase() : '';
}

function isCompanyEligible(company, campaign) {
  if (!company || company.isArchived) return false;
  if (
    campaign.targetIndustry &&
    normalizeForMatch(company.industry) !== normalizeForMatch(campaign.targetIndustry)
  ) return false;
  if (
    campaign.targetLocation &&
    normalizeForMatch(company.location) !== normalizeForMatch(campaign.targetLocation)
  ) return false;
  if (
    Array.isArray(campaign.targetCompanySizes) &&
    campaign.targetCompanySizes.length > 0 &&
    !campaign.targetCompanySizes.includes(company.companySize)
  ) return false;
  return Number(company.intentScore || 0) >= Number(campaign.minimumIntentScore || 0);
}

async function campaignStats(campaignIds) {
  if (campaignIds.length === 0) return new Map();
  const [targetGroups, leadGroups] = await Promise.all([
    database(() => CampaignAccount.aggregate([
      { $match: { campaign: { $in: campaignIds } } },
      { $group: { _id: '$campaign', targetedCompanyCount: { $sum: 1 } } },
    ])),
    database(() => Lead.aggregate([
      { $match: { campaign: { $in: campaignIds } } },
      {
        $group: {
          _id: '$campaign',
          enquiryCount: { $sum: 1 },
          conversionCount: {
            $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
          },
        },
      },
    ])),
  ]);
  const stats = new Map();
  for (const id of campaignIds) {
    stats.set(String(id), {
      targetedCompanyCount: 0,
      enquiryCount: 0,
      conversionCount: 0,
    });
  }
  for (const row of targetGroups) {
    stats.get(String(row._id)).targetedCompanyCount = row.targetedCompanyCount;
  }
  for (const row of leadGroups) {
    const campaign = stats.get(String(row._id));
    if (campaign) {
      campaign.enquiryCount = row.enquiryCount;
      campaign.conversionCount = row.conversionCount;
    }
  }
  for (const value of stats.values()) {
    value.conversionRate = value.enquiryCount
      ? (value.conversionCount / value.enquiryCount) * 100
      : 0;
  }
  return stats;
}

async function listCampaigns(query, user) {
  assertRole(user, CAMPAIGN_READ_ROLES);
  const { filter, page, limit, skip } = validateListQuery(query);
  const [campaigns, total] = await database(() => Promise.all([
    Campaign.find(filter)
      .sort({ updatedAt: -1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Campaign.countDocuments(filter),
  ]));
  const stats = await campaignStats(campaigns.map((campaign) => campaign._id));
  return {
    campaigns: campaigns.map((campaign) => ({
      ...campaign,
      ...(stats.get(String(campaign._id)) || {}),
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

async function getCampaignRecord(id, { activeOnly = false } = {}) {
  validId(id, 'campaign');
  const filter = activeOnly ? { _id: id, isArchived: false } : { _id: id };
  const campaign = await database(() => Campaign.findOne(filter).lean());
  if (!campaign) throw httpError(404, 'Campaign not found.');
  return campaign;
}

async function getCampaign(id, user) {
  assertRole(user, CAMPAIGN_READ_ROLES);
  const campaign = await getCampaignRecord(id);
  const [targetCompanies, stats] = await Promise.all([
    database(() => CampaignAccount.find({ campaign: campaign._id })
      .sort({ createdAt: -1, _id: 1 })
      .populate('company', 'companyName industry location companySize intentScore isArchived')
      .populate('addedBy', 'name')
      .lean()),
    campaignStats([campaign._id]),
  ]);
  return {
    ...campaign,
    ...(stats.get(String(campaign._id)) || {}),
    targetCompanies,
  };
}

async function createCampaign(input, user) {
  assertRole(user, CAMPAIGN_MANAGE_ROLES);
  const data = validateCampaignInput(input);
  const campaign = await database(() => Campaign.create({
    ...data,
    createdBy: user._id,
  }));
  return getCampaign(String(campaign._id), user);
}

async function assertExistingTargetsEligible(campaignId, criteria) {
  const associations = await database(() => CampaignAccount.find({ campaign: campaignId })
    .populate('company', 'industry location companySize intentScore isArchived')
    .lean());
  if (associations.some((association) => !isCompanyEligible(association.company, criteria))) {
    throw httpError(
      409,
      'Remove companies that no longer match the new targeting criteria before saving.'
    );
  }
}

async function updateCampaign(id, input, user) {
  assertRole(user, CAMPAIGN_MANAGE_ROLES);
  const current = await getCampaignRecord(id, { activeOnly: true });
  const data = validateCampaignInput(input, true);
  const next = { ...current, ...data };
  assertDateRange(new Date(next.startDate), new Date(next.endDate));
  if (Object.keys(data).some((field) => TARGETING_FIELDS.has(field))) {
    await assertExistingTargetsEligible(current._id, next);
  }
  const campaign = await database(() => Campaign.findOneAndUpdate(
    { _id: current._id, isArchived: false },
    { $set: data },
    { new: true, runValidators: true, context: 'query' }
  ).lean());
  if (!campaign) throw httpError(404, 'Campaign not found.');
  return getCampaign(String(campaign._id), user);
}

async function archiveCampaign(id, user) {
  assertRole(user, CAMPAIGN_MANAGE_ROLES);
  validId(id, 'campaign');
  const campaign = await database(() => Campaign.findOneAndUpdate(
    { _id: id, isArchived: false },
    { $set: { isArchived: true } },
    { new: true, runValidators: true }
  ).lean());
  if (!campaign) throw httpError(404, 'Campaign not found.');
  return campaign;
}

async function addTargetCompany(id, companyId, user) {
  assertRole(user, TARGET_MANAGE_ROLES);
  validId(id, 'campaign');
  const targetCompanyId = validateTargetCompanyInput(companyId);
  const campaign = await getCampaignRecord(id, { activeOnly: true });
  const company = await database(() => Company.findOne({
    _id: targetCompanyId,
    isArchived: false,
  }).lean());
  if (!company) throw httpError(404, 'Active company not found.');
  if (!isCompanyEligible(company, campaign)) {
    throw httpError(400, "Company does not meet this campaign's targeting criteria.");
  }
  const duplicate = await database(() => CampaignAccount.exists({
    campaign: campaign._id,
    company: company._id,
  }));
  if (duplicate) throw httpError(409, 'Company is already targeted by this campaign.');

  try {
    await database(() => CampaignAccount.create({
      campaign: campaign._id,
      company: company._id,
      addedBy: user._id,
    }));
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'Company is already targeted by this campaign.');
    throw error;
  }
  return getCampaign(String(campaign._id), user);
}

async function removeTargetCompany(id, companyId, user) {
  assertRole(user, TARGET_MANAGE_ROLES);
  validId(id, 'campaign');
  validId(companyId, 'company');
  const campaign = await getCampaignRecord(id, { activeOnly: true });
  const removed = await database(() => CampaignAccount.findOneAndDelete({
    campaign: campaign._id,
    company: companyId,
  }));
  if (!removed) throw httpError(404, 'Target company not found in this campaign.');
  return getCampaign(String(campaign._id), user);
}

module.exports = {
  CAMPAIGN_READ_ROLES,
  CAMPAIGN_MANAGE_ROLES,
  TARGET_MANAGE_ROLES,
  validateCampaignInput,
  validateTargetCompanyInput,
  validateListQuery,
  isCompanyEligible,
  campaignStats,
  listCampaigns,
  getCampaign,
  createCampaign,
  updateCampaign,
  archiveCampaign,
  addTargetCompany,
  removeTargetCompany,
};
