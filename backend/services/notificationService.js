const Notification = require('../models/Notification');

const PAGE_DEFAULT = 1;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 100;

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function database(operation) {
  return Promise.resolve()
    .then(operation)
    .catch((error) => {
      if (error.status) throw error;
      if (['ValidationError', 'CastError'].includes(error.name)) {
        throw httpError(400, error.message);
      }
      throw error;
    });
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

function populateReferences(query) {
  return query
    .populate('relatedCompany', 'companyName')
    .populate('relatedLead', 'title status')
    .populate('relatedTask', 'title status dueDate')
    .populate('relatedCampaign', 'campaignName status');
}

function validateNotificationQuery(query) {
  const allowedFields = new Set(['page', 'limit', 'unreadOnly']);
  const unsupported = Object.keys(query).find((field) => !allowedFields.has(field));
  if (unsupported) throw httpError(400, `Unsupported query parameter: ${unsupported}.`);

  const page = query.page === undefined
    ? PAGE_DEFAULT
    : parseInteger(query.page, 'page', 1);
  const limit = query.limit === undefined
    ? LIMIT_DEFAULT
    : parseInteger(query.limit, 'limit', 1, LIMIT_MAX);
  if (query.unreadOnly !== undefined && !['true', 'false'].includes(query.unreadOnly)) {
    throw httpError(400, 'unreadOnly must be true or false.');
  }
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) throw httpError(400, 'page and limit exceed the supported range.');

  return {
    page,
    limit,
    skip,
    unreadOnly: query.unreadOnly === 'true',
  };
}

function validId(value) {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function assertNotificationId(value) {
  if (!validId(value)) throw httpError(400, 'A valid notification ID is required.');
}

async function createNotification(notification) {
  return database(() => Notification.create(notification));
}

async function listNotifications(query, user) {
  const options = validateNotificationQuery(query);
  const filter = { recipient: user._id };
  if (options.unreadOnly) filter.isRead = false;

  const [notifications, total, unreadCount] = await Promise.all([
    database(() => populateReferences(Notification.find(filter))
      .sort({ createdAt: -1, _id: -1 })
      .skip(options.skip)
      .limit(options.limit)
      .lean()),
    database(() => Notification.countDocuments(filter)),
    database(() => Notification.countDocuments({ recipient: user._id, isRead: false })),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      pages: Math.ceil(total / options.limit),
    },
  };
}

async function getUnreadCount(user) {
  const unreadCount = await database(() => Notification.countDocuments({
    recipient: user._id,
    isRead: false,
  }));
  return { unreadCount };
}

async function markNotificationRead(id, user) {
  assertNotificationId(id);
  const filter = { _id: id, recipient: user._id };
  const current = await database(() => populateReferences(Notification.findOne(filter)).lean());
  if (!current) throw httpError(404, 'Notification not found.');
  if (current.isRead) return current;

  const notification = await database(() => populateReferences(Notification.findOneAndUpdate(
    { ...filter, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true, runValidators: true }
  )).lean());
  if (notification) return notification;

  const latest = await database(() => populateReferences(Notification.findOne(filter)).lean());
  if (!latest) throw httpError(404, 'Notification not found.');
  return latest;
}

async function markAllNotificationsRead(user) {
  const result = await database(() => Notification.updateMany(
    { recipient: user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  ));
  return { modifiedCount: result.modifiedCount ?? result.nModified ?? 0 };
}

module.exports = {
  createNotification,
  listNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  validateNotificationQuery,
};
