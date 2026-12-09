const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const Lead = require('../models/Lead');
const User = require('../models/User');
const notificationService = require('./notificationService');
const { LEAD_STATUSES } = require('../models/Lead');

const LIMIT_MAX = 100;
const CONTACT_FIELDS = new Set(['firstName', 'lastName', 'email', 'phone', 'designation', 'company']);
const LEAD_FIELDS = new Set([
  'title',
  'company',
  'contact',
  'campaign',
  'assignedTo',
  'status',
  'estimatedValue',
  'source',
  'nextFollowUpDate',
  'note',
]);

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normalizeError(error) {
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
    throw normalizeError(error);
  }
}

function validId(value, label) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw httpError(400, `${label} must be a valid ID.`);
  }
}

function stringValue(value, label, maximum = 500) {
  if (typeof value !== 'string') throw httpError(400, `${label} must be a string.`);
  const trimmed = value.trim();
  if (trimmed.length > maximum) throw httpError(400, `${label} cannot exceed ${maximum} characters.`);
  return trimmed;
}

function pagination(query) {
  const rawPage = query.page === undefined ? '1' : query.page;
  const rawLimit = query.limit === undefined ? '20' : query.limit;
  if (typeof rawPage !== 'string' || !/^\d+$/.test(rawPage)) {
    throw httpError(400, 'page must be a positive integer.');
  }
  if (typeof rawLimit !== 'string' || !/^\d+$/.test(rawLimit)) {
    throw httpError(400, `limit must be between 1 and ${LIMIT_MAX}.`);
  }
  const page = Number(rawPage);
  const limit = Number(rawLimit);
  if (!Number.isSafeInteger(page) || page < 1) throw httpError(400, 'page must be a positive integer.');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > LIMIT_MAX) {
    throw httpError(400, `limit must be between 1 and ${LIMIT_MAX}.`);
  }
  return { page, limit, skip: (page - 1) * limit };
}

function safeSearch(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function assertCompany(companyId, user) {
  validId(companyId, 'company');
  const company = await database(() => Company.findOne({ _id: companyId, isArchived: false }).lean());
  if (!company) throw httpError(400, 'Company must reference an active company.');
  if (user.role === 'Sales Representative' && String(company.assignedTo) !== String(user._id)) {
    throw httpError(403, 'You can only manage records for companies assigned to you.');
  }
  return company;
}

async function assertRepresentative(userId) {
  if (userId === null) return null;
  validId(userId, 'assignedTo');
  const representative = await database(() => User.findById(userId));
  if (!representative || representative.isActive !== true || representative.role !== 'Sales Representative') {
    throw httpError(400, 'assignedTo must reference an active Sales Representative.');
  }
  return representative._id;
}

function validateContactInput(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw httpError(400, 'A contact object is required.');
  }
  const fields = Object.keys(input);
  const unsupported = fields.find((field) => !CONTACT_FIELDS.has(field));
  if (unsupported) throw httpError(400, `Unsupported contact field: ${unsupported}.`);
  if (partial && fields.length === 0) throw httpError(400, 'At least one contact field is required.');
  const data = {};
  for (const field of fields) {
    if (field === 'company') {
      if (typeof input[field] !== 'string') throw httpError(400, 'company must be a valid ID.');
      data.company = input[field];
    } else {
      const max = field === 'firstName' || field === 'lastName' ? 80 : field === 'email' ? 254 : 150;
      data[field] = stringValue(input[field], field, max);
    }
  }
  if (!partial) {
    for (const required of ['firstName', 'lastName', 'company']) {
      if (!data[required]) throw httpError(400, `${required} is required.`);
    }
  }
  return data;
}

function validateLeadInput(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw httpError(400, 'A lead object is required.');
  }
  const fields = Object.keys(input);
  const unsupported = fields.find((field) => !LEAD_FIELDS.has(field));
  if (unsupported) throw httpError(400, `Unsupported lead field: ${unsupported}.`);
  if (partial && fields.length === 0) throw httpError(400, 'At least one lead field is required.');
  const data = {};
  for (const field of fields) {
    const value = input[field];
    if (['title', 'source', 'note'].includes(field)) {
      data[field] = stringValue(value, field, field === 'title' ? 150 : field === 'note' ? 2000 : 100);
      if (field === 'note' && !data.note) throw httpError(400, 'note cannot be empty.');
    } else if (field === 'company' || field === 'contact' || field === 'campaign' || field === 'assignedTo') {
      if ((field === 'contact' || field === 'campaign') && (value === null || value === '')) data[field] = null;
      else if (field === 'assignedTo' && (value === null || value === '')) data.assignedTo = null;
      else {
        if (typeof value !== 'string') throw httpError(400, `${field} must be null or a valid ID.`);
        validId(value, field);
        data[field] = value;
      }
    } else if (field === 'status') {
      if (!LEAD_STATUSES.includes(value)) throw httpError(400, 'Invalid lead status.');
      data.status = value;
    } else if (field === 'estimatedValue') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw httpError(400, 'estimatedValue must be a non-negative INR amount.');
      }
      data.estimatedValue = value;
    } else if (field === 'nextFollowUpDate') {
      if (value === null || value === '') data.nextFollowUpDate = null;
      else if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
        throw httpError(400, 'nextFollowUpDate must be a valid date.');
      } else data.nextFollowUpDate = new Date(value);
    }
  }
  if (!partial && (!data.title || !data.company)) {
    throw httpError(400, 'title and company are required.');
  }
  return data;
}

function assertRole(user, roles) {
  if (!roles.includes(user.role)) throw httpError(403, 'You do not have permission to perform this action.');
}

async function listContacts(query, user) {
  const { page, limit, skip } = pagination(query);
  const allowed = new Set(['page', 'limit', 'search', 'company']);
  const unsupported = Object.keys(query).find((key) => !allowed.has(key));
  if (unsupported) throw httpError(400, `Unsupported query parameter: ${unsupported}.`);
  const filter = {};
  if (query.company) {
    validId(query.company, 'company');
    filter.company = query.company;
  }
  if (user.role === 'Sales Representative') {
    const companies = await database(() => Company.find({
      assignedTo: user._id,
      isArchived: false,
    }).select('_id').lean());
    const ownedIds = companies.map((company) => company._id);
    if (filter.company && !ownedIds.some((id) => String(id) === String(filter.company))) {
      throw httpError(403, 'You can only view contacts for companies assigned to you.');
    }
    filter.company = filter.company || { $in: ownedIds };
  }
  if (query.search !== undefined) {
    const search = stringValue(query.search, 'search', 100);
    if (search) {
      const expression = new RegExp(safeSearch(search), 'i');
      filter.$or = [{ firstName: expression }, { lastName: expression }, { email: expression }, { designation: expression }];
    }
  }
  const [contacts, total] = await database(() => Promise.all([
    Contact.find(filter).sort({ lastName: 1, firstName: 1 }).skip(skip).limit(limit)
      .populate('company', 'companyName industry').lean(),
    Contact.countDocuments(filter),
  ]));
  return { contacts, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function getContact(id, user) {
  validId(id, 'contact');
  const contact = await database(() => Contact.findById(id).populate('company', 'companyName industry assignedTo isArchived').lean());
  if (!contact || contact.company?.isArchived) throw httpError(404, 'Contact not found.');
  if (user.role === 'Sales Representative' && String(contact.company.assignedTo?._id || contact.company.assignedTo) !== String(user._id)) {
    throw httpError(404, 'Contact not found.');
  }
  return contact;
}

async function createContact(input, user) {
  assertRole(user, ['Admin', 'Sales Manager', 'Sales Representative']);
  const data = validateContactInput(input);
  const company = await assertCompany(data.company, user);
  data.company = company._id;
  const contact = await database(() => Contact.create(data));
  return getContact(String(contact._id), user);
}

async function updateContact(id, input, user) {
  assertRole(user, ['Admin', 'Sales Manager', 'Sales Representative']);
  const current = await getContact(id, user);
  const data = validateContactInput(input, true);
  if (data.company) {
    const company = await assertCompany(data.company, user);
    data.company = company._id;
  }
  const contact = await database(() => Contact.findByIdAndUpdate(id, { $set: data }, {
    new: true, runValidators: true, context: 'query',
  }).populate('company', 'companyName industry assignedTo isArchived').lean());
  if (!contact) throw httpError(404, 'Contact not found.');
  if (user.role === 'Sales Representative' && String(contact.company.assignedTo?._id || contact.company.assignedTo) !== String(user._id)) {
    throw httpError(403, 'You can only manage contacts for companies assigned to you.');
  }
  return contact;
}

async function deleteContact(id, user) {
  assertRole(user, ['Admin', 'Sales Manager']);
  validId(id, 'contact');
  const contact = await database(() => Contact.findById(id));
  if (!contact) throw httpError(404, 'Contact not found.');
  if (await database(() => Lead.exists({ contact: id }))) {
    throw httpError(409, 'This contact is referenced by a lead and cannot be deleted.');
  }
  await database(() => Contact.findByIdAndDelete(id));
  return { _id: id };
}

function leadFilter(query, user) {
  const allowed = new Set(['page', 'limit', 'search', 'status', 'company', 'assignedTo']);
  const unsupported = Object.keys(query).find((key) => !allowed.has(key));
  if (unsupported) throw httpError(400, `Unsupported query parameter: ${unsupported}.`);
  const filter = {};
  if (query.status) {
    if (!LEAD_STATUSES.includes(query.status)) throw httpError(400, 'Invalid lead status.');
    filter.status = query.status;
  }
  if (query.company) {
    validId(query.company, 'company');
    filter.company = query.company;
  }
  if (user.role === 'Sales Representative') {
    filter.assignedTo = user._id;
    if (query.assignedTo && query.assignedTo !== String(user._id)) {
      throw httpError(403, 'You can only view leads assigned to you.');
    }
  } else if (query.assignedTo) {
    validId(query.assignedTo, 'assignedTo');
    filter.assignedTo = query.assignedTo;
  }
  if (query.search !== undefined) {
    const search = stringValue(query.search, 'search', 100);
    if (search) filter.title = new RegExp(safeSearch(search), 'i');
  }
  return filter;
}

async function listLeads(query, user) {
  const { page, limit, skip } = pagination(query);
  const filter = leadFilter(query, user);
  const [leads, total] = await database(() => Promise.all([
    Lead.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit)
      .populate('company', 'companyName industry')
      .populate('contact', 'firstName lastName email')
      .populate('campaign', 'campaignName status isArchived')
      .populate('assignedTo', 'name email role').lean(),
    Lead.countDocuments(filter),
  ]));
  return { leads, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function getLead(id, user) {
  validId(id, 'lead');
  const lead = await database(() => Lead.findById(id)
    .populate('company', 'companyName industry assignedTo isArchived')
    .populate('contact', 'firstName lastName email')
    .populate('campaign', 'campaignName status isArchived')
    .populate('assignedTo', 'name email role').lean());
  if (!lead || lead.company?.isArchived) throw httpError(404, 'Lead not found.');
  if (user.role === 'Sales Representative' && String(lead.assignedTo?._id || lead.assignedTo) !== String(user._id)) {
    throw httpError(404, 'Lead not found.');
  }
  return lead;
}

async function validateLeadRelations(data, user, current) {
  const companyId = data.company || String(current?.company?._id || current?.company || '');
  const company = await assertCompany(companyId, user);
  if (data.contact !== undefined && data.contact !== null) {
    const contact = await database(() => Contact.findById(data.contact).lean());
    if (!contact || String(contact.company) !== String(company._id)) {
      throw httpError(400, 'contact must belong to the selected company.');
    }
  } else if (!Object.hasOwn(data, 'contact') && current?.contact) {
    const existingContactId = String(current.contact._id || current.contact);
    const contact = await database(() => Contact.findById(existingContactId).lean());
    if (!contact || String(contact.company) !== String(company._id)) {
      throw httpError(400, 'contact must belong to the selected company.');
    }
  }
  if (user.role === 'Sales Representative') {
    if (data.assignedTo !== undefined && String(data.assignedTo) !== String(user._id)) {
      throw httpError(403, 'Sales Representatives can only assign leads to themselves.');
    }
    data.assignedTo = user._id;
  } else if (Object.hasOwn(data, 'assignedTo')) {
    data.assignedTo = await assertRepresentative(data.assignedTo);
  }
  if (Object.hasOwn(data, 'campaign')) {
    if (user.role === 'Sales Representative') {
      throw httpError(403, 'Sales Representatives cannot assign leads to campaigns.');
    }
    if (data.campaign !== null) {
      const campaign = await database(() => Campaign.findOne({
        _id: data.campaign,
        isArchived: false,
      }).lean());
      if (!campaign) throw httpError(400, 'campaign must reference an active campaign.');
      data.campaign = campaign._id;
    }
  }
  data.company = company._id;
}

async function createLead(input, user) {
  assertRole(user, ['Admin', 'Sales Manager', 'Sales Representative']);
  const data = validateLeadInput(input);
  const note = data.note;
  delete data.note;
  await validateLeadRelations(data, user);
  if (note) data.notes = [{ text: note, createdBy: user._id }];
  if (data.status === 'Converted') data.convertedAt = new Date();
  const lead = await database(() => Lead.create(data));
  const savedLead = await getLead(String(lead._id), user);
  const assignee = String(savedLead.assignedTo?._id || savedLead.assignedTo || '');
  if (assignee && assignee !== String(user._id)) {
    await notificationService.createNotification({
      recipient: assignee,
      type: 'LEAD_ASSIGNED',
      title: 'New lead assigned to you',
      message: `"${savedLead.title}" has been assigned to you.`,
      relatedCompany: savedLead.company?._id || savedLead.company,
      relatedLead: savedLead._id,
    });
  }
  return savedLead;
}

async function updateLead(id, input, user) {
  assertRole(user, ['Admin', 'Sales Manager', 'Sales Representative']);
  const current = await getLead(id, user);
  const oldAssignee = String(current.assignedTo?._id || current.assignedTo || '');
  const data = validateLeadInput(input, true);
  const note = data.note;
  delete data.note;
  await validateLeadRelations(data, user, current);
  const update = {};
  if (Object.keys(data).length) update.$set = data;
  if (data.status === 'Converted' && current.status !== 'Converted') {
    update.$set = { ...(update.$set || {}), convertedAt: new Date() };
  } else if (data.status && data.status !== 'Converted' && current.status === 'Converted') {
    update.$set = { ...(update.$set || {}), convertedAt: null };
  }
  if (note) update.$push = { notes: { text: note, createdBy: user._id } };
  if (Object.keys(update).length === 0) throw httpError(400, 'At least one lead change is required.');
  const lead = await database(() => Lead.findByIdAndUpdate(id, update, {
    new: true, runValidators: true, context: 'query',
  })
    .populate('company', 'companyName industry assignedTo isArchived')
    .populate('contact', 'firstName lastName email')
    .populate('campaign', 'campaignName status isArchived')
    .populate('assignedTo', 'name email role').lean());
  if (!lead) throw httpError(404, 'Lead not found.');
  const newAssignee = String(lead.assignedTo?._id || lead.assignedTo || '');
  if (newAssignee && newAssignee !== oldAssignee && newAssignee !== String(user._id)) {
    await notificationService.createNotification({
      recipient: newAssignee,
      type: 'LEAD_ASSIGNED',
      title: 'New lead assigned to you',
      message: `"${lead.title}" has been assigned to you.`,
      relatedCompany: lead.company?._id || lead.company,
      relatedLead: lead._id,
    });
  }
  if (data.status && data.status !== current.status && newAssignee && newAssignee !== String(user._id)) {
    await notificationService.createNotification({
      recipient: newAssignee,
      type: 'LEAD_STATUS_CHANGED',
      title: 'Lead status updated',
      message: `"${lead.title}" moved to ${lead.status}.`,
      relatedCompany: lead.company?._id || lead.company,
      relatedLead: lead._id,
    });
  }
  return lead;
}

module.exports = {
  listContacts,
  getContact,
  createContact,
  updateContact,
  deleteContact,
  listLeads,
  getLead,
  createLead,
  updateLead,
  validateContactInput,
  validateLeadInput,
};
