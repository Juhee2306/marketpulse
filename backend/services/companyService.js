const mongoose = require('mongoose');
const Company = require('../models/Company');
const User = require('../models/User');

const PAGE_DEFAULT = 1;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 100;
const SORT_FIELDS = new Set([
  'companyName',
  'industry',
  'location',
  'employeeCount',
  'annualRevenue',
  'intentScore',
  'createdAt',
]);
const QUERY_FIELDS = new Set([
  'page',
  'limit',
  'search',
  'industry',
  'location',
  'companySize',
  'status',
  'intentClassification',
  'assignedTo',
  'minIntentScore',
  'maxIntentScore',
  'sortBy',
  'sortOrder',
  'archived',
]);
const EDITABLE_FIELDS = new Set([
  'companyName',
  'website',
  'industry',
  'location',
  'employeeCount',
  'annualRevenue',
  'companySize',
  'status',
  'assignedTo',
]);

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function requireString(value, name, maximumLength = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== 'string') {
    throw createHttpError(400, `${name} must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maximumLength) {
    throw createHttpError(400, `${name} must be a string of at most ${maximumLength} characters.`);
  }
  return trimmed;
}

function parseInteger(value, name, { minimum = 0, maximum = Number.MAX_SAFE_INTEGER } = {}) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw createHttpError(400, `${name} must be a valid integer.`);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw createHttpError(400, `${name} must be between ${minimum} and ${maximum}.`);
  }
  return parsed;
}

function parseScore(value, name) {
  if (typeof value !== 'string' || !/^\d{1,3}$/.test(value)) {
    throw createHttpError(400, `${name} must be a number from 0 to 100.`);
  }
  const score = Number(value);
  if (score > 100) {
    throw createHttpError(400, `${name} must be a number from 0 to 100.`);
  }
  return score;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isObjectId(value) {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function assertValidObjectId(value) {
  if (!isObjectId(value)) {
    throw createHttpError(400, 'A valid company ID is required.');
  }
}

function normalizeDatabaseError(error) {
  if (error.status) return error;
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return createHttpError(400, error.message);
  }
  return error;
}

async function runDatabaseOperation(operation) {
  try {
    return await operation();
  } catch (error) {
    throw normalizeDatabaseError(error);
  }
}

function buildListOptions(query, user) {
  const invalidFields = Object.keys(query).filter((field) => !QUERY_FIELDS.has(field));
  if (invalidFields.length > 0) {
    throw createHttpError(400, `Unsupported query parameter: ${invalidFields[0]}.`);
  }

  const page = query.page === undefined ? PAGE_DEFAULT : parseInteger(query.page, 'page', { minimum: 1 });
  const limit = query.limit === undefined
    ? LIMIT_DEFAULT
    : parseInteger(query.limit, 'limit', { minimum: 1, maximum: LIMIT_MAX });
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) {
    throw createHttpError(400, 'page and limit exceed the supported pagination range.');
  }
  const filter = {};

  if (query.archived !== undefined && query.archived !== 'true' && query.archived !== 'false') {
    throw createHttpError(400, 'archived must be true or false.');
  }
  if (query.archived === 'true' && user.role !== 'Admin') {
    throw createHttpError(403, 'Only Admins can view archived companies.');
  }
  filter.isArchived = query.archived === 'true';

  if (user.role === 'Sales Representative') {
    filter.assignedTo = user._id;
    if (query.assignedTo !== undefined && query.assignedTo !== String(user._id)) {
      throw createHttpError(403, 'You can only view companies assigned to you.');
    }
  } else if (query.assignedTo !== undefined) {
    if (!isObjectId(query.assignedTo)) {
      throw createHttpError(400, 'assignedTo must be a valid user ID.');
    }
    filter.assignedTo = new mongoose.Types.ObjectId(query.assignedTo);
  }

  if (query.search !== undefined) {
    const search = requireString(query.search, 'search', 100);
    if (search) {
      const expression = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { companyName: expression },
        { industry: expression },
        { location: expression },
      ];
    }
  }

  if (query.industry !== undefined) {
    const industry = requireString(query.industry, 'industry', 100);
    if (industry) filter.industry = new RegExp(`^${escapeRegex(industry)}$`, 'i');
  }
  if (query.location !== undefined) {
    const location = requireString(query.location, 'location', 100);
    if (location) filter.location = new RegExp(`^${escapeRegex(location)}$`, 'i');
  }
  if (query.companySize !== undefined) {
    if (!Company.COMPANY_SIZES.includes(query.companySize)) {
      throw createHttpError(400, 'companySize must be Small, Medium, or Large.');
    }
    filter.companySize = query.companySize;
  }
  if (query.status !== undefined) {
    if (!Company.COMPANY_STATUSES.includes(query.status)) {
      throw createHttpError(400, 'status must be Prospect, Customer, or Inactive.');
    }
    filter.status = query.status;
  }
  if (query.intentClassification !== undefined) {
    if (!Company.INTENT_CLASSIFICATIONS.includes(query.intentClassification)) {
      throw createHttpError(400, 'intentClassification must be Low Intent, Medium Intent, or High Intent.');
    }
    filter.intentClassification = query.intentClassification;
  }
  if (query.minIntentScore !== undefined || query.maxIntentScore !== undefined) {
    const scoreFilter = {};
    if (query.minIntentScore !== undefined) {
      scoreFilter.$gte = parseScore(query.minIntentScore, 'minIntentScore');
    }
    if (query.maxIntentScore !== undefined) {
      scoreFilter.$lte = parseScore(query.maxIntentScore, 'maxIntentScore');
    }
    if (scoreFilter.$gte !== undefined && scoreFilter.$lte !== undefined && scoreFilter.$gte > scoreFilter.$lte) {
      throw createHttpError(400, 'minIntentScore cannot exceed maxIntentScore.');
    }
    filter.intentScore = scoreFilter;
  }

  const sortBy = query.sortBy || 'intentScore';
  if (!SORT_FIELDS.has(sortBy)) {
    throw createHttpError(400, 'sortBy is not supported.');
  }
  const sortOrder = query.sortOrder || (sortBy === 'intentScore' ? 'desc' : 'asc');
  if (sortOrder !== 'asc' && sortOrder !== 'desc') {
    throw createHttpError(400, 'sortOrder must be asc or desc.');
  }

  return {
    filter,
    page,
    limit,
    skip,
    sort: { [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: 1 },
  };
}

function validateCompanyInput(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createHttpError(400, 'A company object is required.');
  }

  const fields = Object.keys(input);
  if (fields.includes('intentScore') || fields.includes('intentClassification')) {
    throw createHttpError(400, 'Intent score and classification are calculated by the system and cannot be changed here.');
  }
  if (fields.includes('isArchived')) {
    throw createHttpError(400, 'Use the archive or restore action to change archive status.');
  }

  const unsupportedField = fields.find((field) => !EDITABLE_FIELDS.has(field));
  if (unsupportedField) {
    throw createHttpError(400, `Unsupported company field: ${unsupportedField}.`);
  }
  if (partial && fields.length === 0) {
    throw createHttpError(400, 'At least one editable company field is required.');
  }

  const data = {};
  for (const field of fields) {
    const value = input[field];
    if (['companyName', 'industry', 'location', 'website'].includes(field)) {
      data[field] = requireString(
        value,
        field,
        field === 'companyName' ? 150 : Number.MAX_SAFE_INTEGER
      );
    } else if (field === 'employeeCount' || field === 'annualRevenue') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw createHttpError(400, `${field} must be a non-negative number.`);
      }
      data[field] = value;
    } else if (field === 'companySize') {
      if (!Company.COMPANY_SIZES.includes(value)) {
        throw createHttpError(400, 'companySize must be Small, Medium, or Large.');
      }
      data[field] = value;
    } else if (field === 'status') {
      if (!Company.COMPANY_STATUSES.includes(value)) {
        throw createHttpError(400, 'status must be Prospect, Customer, or Inactive.');
      }
      data[field] = value;
    } else if (field === 'assignedTo') {
      if (value !== null && !isObjectId(value)) {
        throw createHttpError(400, 'assignedTo must be null or a valid user ID.');
      }
      data[field] = value;
    }
  }
  return data;
}

async function validateAssignee(assignedTo) {
  if (assignedTo === null) return null;

  const user = await runDatabaseOperation(() => User.findById(assignedTo));
  if (!user || user.isActive !== true || user.role !== 'Sales Representative') {
    throw createHttpError(400, 'assignedTo must reference an active Sales Representative.');
  }
  return user._id;
}

async function getPopulatedCompany(id) {
  return Company.findById(id)
    .populate('assignedTo', 'name email role')
    .lean();
}

function assertCompanyVisible(company, user) {
  if (!company) throw createHttpError(404, 'Company not found.');
  if (company.isArchived && user.role !== 'Admin') {
    throw createHttpError(404, 'Company not found.');
  }
  if (
    user.role === 'Sales Representative' &&
    String(company.assignedTo?._id || company.assignedTo) !== String(user._id)
  ) {
    throw createHttpError(404, 'Company not found.');
  }
}

async function listCompanies(query, user) {
  const options = buildListOptions(query, user);
  const [companies, total] = await runDatabaseOperation(() => Promise.all([
    Company.find(options.filter)
      .sort(options.sort)
      .skip(options.skip)
      .limit(options.limit)
      .populate('assignedTo', 'name email role')
      .lean(),
    Company.countDocuments(options.filter),
  ]));

  return {
    companies,
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      pages: Math.ceil(total / options.limit),
    },
  };
}

async function listActiveSalesRepresentatives() {
  return runDatabaseOperation(() => User.find({
    role: 'Sales Representative',
    isActive: true,
  })
    .select('_id name email')
    .sort({ name: 1 })
    .lean());
}

async function getCompanyById(id, user) {
  assertValidObjectId(id);
  const company = await runDatabaseOperation(() => getPopulatedCompany(id));
  assertCompanyVisible(company, user);
  return company;
}

async function createCompany(input) {
  const data = validateCompanyInput(input);
  if (Object.hasOwn(data, 'assignedTo')) {
    data.assignedTo = await validateAssignee(data.assignedTo);
  }

  const created = await runDatabaseOperation(() => Company.create(data));
  return runDatabaseOperation(() => getPopulatedCompany(String(created._id)));
}

async function updateCompany(id, input) {
  assertValidObjectId(id);
  const data = validateCompanyInput(input, true);
  if (Object.hasOwn(data, 'assignedTo')) {
    data.assignedTo = await validateAssignee(data.assignedTo);
  }

  const company = await runDatabaseOperation(() => Company.findOneAndUpdate(
    { _id: id, isArchived: false },
    { $set: data },
    { new: true, runValidators: true, context: 'query' }
  )
    .populate('assignedTo', 'name email role')
    .lean());

  if (!company) throw createHttpError(404, 'Company not found.');
  return company;
}

async function archiveCompany(id) {
  assertValidObjectId(id);
  const company = await runDatabaseOperation(() => Company.findOneAndUpdate(
    { _id: id, isArchived: false },
    { $set: { isArchived: true } },
    { new: true, runValidators: true }
  )
    .populate('assignedTo', 'name email role')
    .lean());

  if (!company) throw createHttpError(404, 'Company not found.');
  return company;
}

async function restoreCompany(id) {
  assertValidObjectId(id);
  const company = await runDatabaseOperation(() => Company.findOneAndUpdate(
    { _id: id, isArchived: true },
    { $set: { isArchived: false } },
    { new: true, runValidators: true }
  )
    .populate('assignedTo', 'name email role')
    .lean());

  if (!company) throw createHttpError(404, 'Archived company not found.');
  return company;
}

module.exports = {
  listCompanies,
  listActiveSalesRepresentatives,
  getCompanyById,
  createCompany,
  updateCompany,
  archiveCompany,
  restoreCompany,
};
