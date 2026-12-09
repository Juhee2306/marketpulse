const Activity = require('../models/Activity');
const Company = require('../models/Company');
const companyService = require('./companyService');

const EVENT_POINTS = Object.freeze({
  HOMEPAGE_VISIT: 5,
  PRODUCT_PAGE_VISIT: 10,
  PRICING_PAGE_VISIT: 20,
  BROCHURE_DOWNLOAD: 15,
  CONTACT_FORM_SUBMISSION: 30,
});
const REPEAT_VISIT_POINTS = 10;
const REPEAT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SCORE = 100;
const MAX_ACTIVITY_PAGE_SIZE = 100;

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

function validateString(value, field, maximumLength) {
  if (typeof value !== 'string') throw httpError(400, `${field} must be a string.`);
  const result = value.trim();
  if (!result || result.length > maximumLength) {
    throw httpError(400, `${field} must contain 1 to ${maximumLength} characters.`);
  }
  return result;
}

function isObjectId(value) {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function validateEventInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw httpError(400, 'An activity event object is required.');
  }
  const allowedFields = new Set([
    'eventId',
    'companyId',
    'visitorId',
    'sessionId',
    'eventType',
    'visitedPage',
  ]);
  const unsupportedField = Object.keys(input).find((field) => !allowedFields.has(field));
  if (unsupportedField) throw httpError(400, `Unsupported activity field: ${unsupportedField}.`);

  const eventId = validateString(input.eventId, 'eventId', 128);
  const sessionId = validateString(input.sessionId, 'sessionId', 128);
  const eventType = validateString(input.eventType, 'eventType', 40);
  if (!Object.hasOwn(EVENT_POINTS, eventType)) throw httpError(400, 'Invalid activity event type.');

  let companyId = null;
  if (input.companyId !== undefined && input.companyId !== null && input.companyId !== '') {
    if (!isObjectId(input.companyId)) throw httpError(400, 'companyId must be a valid company ID.');
    companyId = input.companyId;
  }

  let visitorId = null;
  if (input.visitorId !== undefined && input.visitorId !== null && input.visitorId !== '') {
    visitorId = validateString(input.visitorId, 'visitorId', 128);
  }
  if (!companyId && !visitorId) throw httpError(400, 'companyId or visitorId is required.');

  return {
    eventId,
    companyId,
    visitorId,
    sessionId,
    eventType,
    visitedPage: validateString(input.visitedPage, 'visitedPage', 512),
  };
}

function calculateIntentScore(currentScore, points) {
  return Math.min(MAX_SCORE, Math.max(0, currentScore) + points);
}

function classifyIntentScore(score) {
  if (score < 40) return 'Low Intent';
  if (score < 70) return 'Medium Intent';
  return 'High Intent';
}

async function applyScorePoints(companyId, points, repeatBonusAt = null) {
  const cutoff = repeatBonusAt ? new Date(repeatBonusAt.getTime() - REPEAT_WINDOW_MS) : null;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const company = await database(() => Company.findOne({
      _id: companyId,
      isArchived: false,
    })
      .select('+lastRepeatVisitBonusAt')
      .lean());

    if (!company) throw httpError(404, 'Company not found.');

    if (
      repeatBonusAt &&
      company.lastRepeatVisitBonusAt &&
      new Date(company.lastRepeatVisitBonusAt).getTime() >= cutoff.getTime()
    ) {
      return null;
    }

    const currentScore = Number.isFinite(company.intentScore) ? company.intentScore : 0;
    const nextScore = calculateIntentScore(currentScore, points);
    const conditions = [
      currentScore === 0
        ? { $or: [{ intentScore: 0 }, { intentScore: { $exists: false } }] }
        : { intentScore: currentScore },
    ];

    if (repeatBonusAt) {
      conditions.push({
        $or: [
          { lastRepeatVisitBonusAt: { $exists: false } },
          { lastRepeatVisitBonusAt: null },
          { lastRepeatVisitBonusAt: { $lt: cutoff } },
        ],
      });
    }

    const updated = await database(() => Company.findOneAndUpdate(
      { _id: companyId, isArchived: false, $and: conditions },
      {
        $set: {
          intentScore: nextScore,
          intentClassification: classifyIntentScore(nextScore),
          ...(repeatBonusAt ? { lastRepeatVisitBonusAt: repeatBonusAt } : {}),
        },
      },
      { new: true, runValidators: true, context: 'query' }
    ).lean());

    if (updated) return updated;
  }

  throw httpError(503, 'Company intent score could not be updated due to concurrent changes. Retry the event.');
}

async function recordActivity(input, user) {
  const event = validateEventInput(input);
  let company = null;
  if (event.companyId) {
    company = await companyService.getCompanyById(event.companyId, user);
    if (company.isArchived) throw httpError(404, 'Company not found.');
  }

  let activity;
  try {
    activity = await database(() => Activity.create({
      eventId: event.eventId,
      company: company?._id || null,
      visitorId: event.visitorId,
      sessionId: event.sessionId,
      eventType: event.eventType,
      visitedPage: event.visitedPage,
      timestamp: new Date(),
      scorePoints: 0,
      metadata: {},
    }));
  } catch (error) {
    if (error.code === 11000) return { duplicate: true, activity: null, company };
    throw error;
  }

  if (!company) {
    return { duplicate: false, activity, company: null };
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - REPEAT_WINDOW_MS);
  const sessions = await database(() => Activity.distinct('sessionId', {
    company: company._id,
    timestamp: { $gte: cutoff, $lte: now },
  }));
  const basePoints = EVENT_POINTS[event.eventType];
  const repeatBonusAt = sessions.length >= 2 ? now : null;
  let updatedCompany;
  let repeatBonusApplied = false;

  if (repeatBonusAt) {
    updatedCompany = await applyScorePoints(
      company._id,
      basePoints + REPEAT_VISIT_POINTS,
      repeatBonusAt
    );
    repeatBonusApplied = Boolean(updatedCompany);
  }
  if (!updatedCompany) {
    updatedCompany = await applyScorePoints(company._id, basePoints);
  }

  const scoredActivity = await database(() => Activity.findOneAndUpdate(
    { eventId: event.eventId },
    {
      $set: {
        scorePoints: basePoints + (repeatBonusApplied ? REPEAT_VISIT_POINTS : 0),
        metadata: repeatBonusApplied ? { repeatVisitBonus: true } : {},
      },
    },
    { new: true, runValidators: true, context: 'query' }
  ).lean());
  if (!scoredActivity) throw new Error('Recorded activity could not be updated with its calculated score.');

  return {
    duplicate: false,
    activity: scoredActivity,
    company: updatedCompany,
    repeatBonusApplied,
  };
}

async function listCompanyActivities(companyId, query, user) {
  const unsupported = Object.keys(query).find((key) => !['companyId', 'limit'].includes(key));
  if (unsupported) throw httpError(400, `Unsupported query parameter: ${unsupported}.`);
  if (!isObjectId(companyId)) throw httpError(400, 'companyId must be a valid company ID.');

  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_ACTIVITY_PAGE_SIZE) {
    throw httpError(400, `limit must be between 1 and ${MAX_ACTIVITY_PAGE_SIZE}.`);
  }

  const company = await companyService.getCompanyById(companyId, user);
  const activities = await database(() => Activity.find({ company: company._id })
    .sort({ timestamp: -1, _id: -1 })
    .limit(limit)
    .lean());
  return { activities };
}

module.exports = {
  EVENT_POINTS,
  REPEAT_VISIT_POINTS,
  REPEAT_WINDOW_MS,
  validateEventInput,
  calculateIntentScore,
  classifyIntentScore,
  applyScorePoints,
  recordActivity,
  listCompanyActivities,
};
