const mongoose = require('mongoose');
const Task = require('../models/Task');
const User = require('../models/User');
const companyService = require('./companyService');
const contactLeadService = require('./contactLeadService');
const notificationService = require('./notificationService');

const TASK_ROLES = ['Admin', 'Sales Manager', 'Sales Representative'];
const ASSIGNEE_ROLES = ['Admin', 'Sales Manager', 'Sales Representative'];
const PAGE_DEFAULT = 1;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 100;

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

function assertRole(user) {
  if (!TASK_ROLES.includes(user.role)) {
    throw httpError(403, 'Your role cannot access task records.');
  }
}

function validId(value) {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function referenceId(value) {
  return value && typeof value === 'object' ? String(value._id || '') : String(value || '');
}

function requireString(value, name, maximumLength, { allowEmpty = false } = {}) {
  if (typeof value !== 'string') throw httpError(400, `${name} must be a string.`);
  const result = value.trim();
  if ((!allowEmpty && !result) || result.length > maximumLength) {
    throw httpError(400, `${name} must contain ${allowEmpty ? 'at most' : '1 to'} ${maximumLength} characters.`);
  }
  return result;
}

function dateOnlyToEndOfDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw httpError(400, 'dueDate must be a valid YYYY-MM-DD date.');
  }
  const date = new Date(`${value}T23:59:59.999Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw httpError(400, 'dueDate must be a valid calendar date.');
  }
  return date;
}

function validateTaskInput(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw httpError(400, 'A task object is required.');
  }
  const allowedFields = new Set([
    'title',
    'description',
    'assignedTo',
    'company',
    'lead',
    'dueDate',
    'status',
  ]);
  const unsupported = Object.keys(input).find((field) => !allowedFields.has(field));
  if (unsupported) throw httpError(400, `Unsupported task field: ${unsupported}.`);
  if (!partial && !Object.hasOwn(input, 'title')) throw httpError(400, 'title is required.');
  if (!partial && !Object.hasOwn(input, 'dueDate')) throw httpError(400, 'dueDate is required.');
  if (!partial && !Object.hasOwn(input, 'assignedTo')) throw httpError(400, 'assignedTo is required.');
  if (partial && Object.keys(input).length === 0) throw httpError(400, 'At least one task change is required.');

  const data = {};
  if (Object.hasOwn(input, 'title')) data.title = requireString(input.title, 'title', 150);
  if (Object.hasOwn(input, 'description')) {
    data.description = requireString(input.description, 'description', 2000, { allowEmpty: true });
  }
  if (Object.hasOwn(input, 'assignedTo')) {
    if (!validId(input.assignedTo)) throw httpError(400, 'assignedTo must be a valid user ID.');
    data.assignedTo = new mongoose.Types.ObjectId(input.assignedTo);
  }
  for (const field of ['company', 'lead']) {
    if (!Object.hasOwn(input, field)) continue;
    const value = input[field];
    if (value === null || value === '') {
      data[field] = null;
    } else if (validId(value)) {
      data[field] = new mongoose.Types.ObjectId(value);
    } else {
      throw httpError(400, `${field} must be null or a valid ID.`);
    }
  }
  if (Object.hasOwn(input, 'dueDate')) data.dueDate = dateOnlyToEndOfDay(input.dueDate);
  if (Object.hasOwn(input, 'status')) {
    if (!Task.TASK_STATUSES.includes(input.status)) {
      throw httpError(400, 'status must be Pending, In Progress, or Completed.');
    }
    data.status = input.status;
  }
  return data;
}

function parseInteger(value, name, minimum, maximum = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw httpError(400, `${name} must be a valid integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw httpError(400, `${name} must be between ${minimum} and ${maximum}.`);
  }
  return parsed;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateListQuery(query, user, now = new Date()) {
  const allowedFields = new Set([
    'page',
    'limit',
    'search',
    'status',
    'assignedTo',
    'company',
    'lead',
  ]);
  const unsupported = Object.keys(query).find((field) => !allowedFields.has(field));
  if (unsupported) throw httpError(400, `Unsupported query parameter: ${unsupported}.`);

  const page = query.page === undefined ? PAGE_DEFAULT : parseInteger(query.page, 'page', 1);
  const limit = query.limit === undefined
    ? LIMIT_DEFAULT
    : parseInteger(query.limit, 'limit', 1, LIMIT_MAX);
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) throw httpError(400, 'page and limit exceed the supported range.');

  const filter = {};
  if (user.role === 'Sales Representative') {
    filter.assignedTo = user._id;
    if (query.assignedTo && query.assignedTo !== String(user._id)) {
      throw httpError(403, 'You can only view tasks assigned to you.');
    }
  } else if (query.assignedTo) {
    if (!validId(query.assignedTo)) throw httpError(400, 'assignedTo must be a valid user ID.');
    filter.assignedTo = new mongoose.Types.ObjectId(query.assignedTo);
  }

  const status = typeof query.status === 'string' ? query.status.trim() : query.status;
  if (status !== undefined && status !== '') {
    if (status === 'Overdue') {
      filter.status = { $ne: 'Completed' };
      filter.dueDate = { $lt: now };
    } else if (Task.TASK_STATUSES.includes(status)) {
      filter.status = status;
    } else {
      throw httpError(400, 'Invalid task status.');
    }
  }
  for (const field of ['company', 'lead']) {
    if (query[field] !== undefined) {
      if (!validId(query[field])) throw httpError(400, `${field} must be a valid ID.`);
      filter[field] = new mongoose.Types.ObjectId(query[field]);
    }
  }
  if (query.search !== undefined) {
    const search = requireString(query.search, 'search', 100, { allowEmpty: true });
    if (search) {
      const expression = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: expression }, { description: expression }];
    }
  }
  return { filter, page, limit, skip };
}

function serializeTask(task, now = new Date()) {
  const isOverdue = task.status !== 'Completed' &&
    task.dueDate &&
    new Date(task.dueDate).getTime() < now.getTime();
  return {
    ...task,
    isOverdue: Boolean(isOverdue),
    effectiveStatus: isOverdue ? 'Overdue' : task.status,
  };
}

function populateTask(query) {
  return query
    .populate('assignedTo', 'name email role')
    .populate('company', 'companyName assignedTo isArchived')
    .populate('lead', 'title status company');
}

async function assertAssignee(assignedTo) {
  const assignee = await database(() => User.findById(assignedTo)
    .select('_id name email role isActive')
    .lean());
  if (!assignee || assignee.isActive !== true || !ASSIGNEE_ROLES.includes(assignee.role)) {
    throw httpError(400, 'assignedTo must reference an active Admin, Sales Manager, or Sales Representative.');
  }
  return assignee._id;
}

async function validateTaskRelations(data, user, current = null) {
  let companyId = Object.hasOwn(data, 'company')
    ? referenceId(data.company)
    : referenceId(current?.company);
  const leadId = Object.hasOwn(data, 'lead')
    ? referenceId(data.lead)
    : referenceId(current?.lead);
  let lead = null;

  if (leadId) {
    lead = await contactLeadService.getLead(leadId, user);
    const leadCompanyId = referenceId(lead.company);
    if (companyId && companyId !== leadCompanyId) {
      throw httpError(400, 'company must match the selected lead company.');
    }
    if (!companyId) {
      data.company = new mongoose.Types.ObjectId(leadCompanyId);
      companyId = leadCompanyId;
    }
  }

  if (companyId) {
    const company = await companyService.getCompanyById(companyId, user);
    if (company.isArchived) throw httpError(400, 'company must reference a non-archived company.');
    if (lead && referenceId(lead.company) !== String(company._id)) {
      throw httpError(400, 'company must match the selected lead company.');
    }
  }
}

async function getTaskRecord(id, user) {
  if (!validId(id)) throw httpError(400, 'A valid task ID is required.');
  const filter = { _id: id };
  if (user.role === 'Sales Representative') filter.assignedTo = user._id;
  const task = await database(() => populateTask(Task.findOne(filter)).lean());
  if (!task) throw httpError(404, 'Task not found.');
  if (
    user.role === 'Sales Representative' &&
    task.company &&
    (task.company.isArchived || referenceId(task.company.assignedTo) !== String(user._id))
  ) {
    throw httpError(404, 'Task not found.');
  }
  return task;
}

async function notifyTaskAssignment(task, user) {
  const recipient = referenceId(task.assignedTo);
  if (!recipient || recipient === String(user._id)) return;
  const companyId = referenceId(task.company);
  const leadId = referenceId(task.lead);
  await notificationService.createNotification({
    recipient,
    type: 'TASK_ASSIGNED',
    title: 'Task assigned to you',
    message: `"${task.title}" is due ${new Date(task.dueDate).toISOString().slice(0, 10)}.`,
    relatedCompany: companyId || null,
    relatedLead: leadId || null,
    relatedTask: task._id,
  });
}

async function listTasks(query, user) {
  assertRole(user);
  const options = validateListQuery(query, user);
  const [tasks, total] = await database(() => Promise.all([
    populateTask(Task.find(options.filter)
      .sort({ dueDate: 1, _id: 1 })
      .skip(options.skip)
      .limit(options.limit)).lean(),
    Task.countDocuments(options.filter),
  ]));
  const now = new Date();
  return {
    tasks: tasks.map((task) => serializeTask(task, now)),
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      pages: Math.ceil(total / options.limit),
    },
  };
}

async function getTask(id, user) {
  assertRole(user);
  return serializeTask(await getTaskRecord(id, user));
}

async function createTask(input, user) {
  assertRole(user);
  const data = validateTaskInput(input);
  if (user.role === 'Sales Representative') {
    if (String(data.assignedTo) !== String(user._id)) {
      throw httpError(403, 'Sales Representatives can only assign tasks to themselves.');
    }
    data.assignedTo = user._id;
  } else {
    data.assignedTo = await assertAssignee(String(data.assignedTo));
  }
  await validateTaskRelations(data, user);
  data.createdBy = user._id;
  data.completedAt = data.status === 'Completed' ? new Date() : null;

  const created = await database(() => Task.create(data));
  const task = await getTask(String(created._id), user);
  await notifyTaskAssignment(task, user);
  return task;
}

async function updateTask(id, input, user) {
  assertRole(user);
  const current = await getTaskRecord(id, user);
  const data = validateTaskInput(input, true);

  if (Object.hasOwn(data, 'assignedTo')) {
    if (user.role === 'Sales Representative' && String(data.assignedTo) !== String(user._id)) {
      throw httpError(403, 'Sales Representatives can only assign tasks to themselves.');
    }
    data.assignedTo = user.role === 'Sales Representative'
      ? user._id
      : await assertAssignee(String(data.assignedTo));
  }
  await validateTaskRelations(data, user, current);
  if (Object.hasOwn(data, 'status')) {
    data.completedAt = data.status === 'Completed'
      ? (current.completedAt || new Date())
      : null;
  }

  const filter = { _id: id };
  if (user.role === 'Sales Representative') filter.assignedTo = user._id;
  const updated = await database(() => populateTask(Task.findOneAndUpdate(
    filter,
    { $set: data },
    { new: true, runValidators: true, context: 'query' }
  )).lean());
  if (!updated) throw httpError(404, 'Task not found.');

  const oldAssignee = referenceId(current.assignedTo);
  const newAssignee = referenceId(updated.assignedTo);
  if (newAssignee && newAssignee !== oldAssignee) {
    await notifyTaskAssignment(updated, user);
  }
  return serializeTask(updated);
}

module.exports = {
  listTasks,
  getTask,
  createTask,
  updateTask,
  validateTaskInput,
  validateListQuery,
  serializeTask,
};
