const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { connectDB } = require('../config/db');
const User = require('../models/User');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Activity = require('../models/Activity');
const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Task = require('../models/Task');
const Notification = require('../models/Notification');

function hasIndex(schema, targetSpec, targetOptions = {}) {
  return schema.indexes().some(([spec, options]) => {
    const specMatch = Object.entries(targetSpec).every(([key, val]) => spec[key] === val);
    const optMatch = Object.entries(targetOptions).every(([key, val]) => options[key] === val);
    return specMatch && optMatch;
  });
}

describe('Database Connection Config', () => {
  it('throws a clear error when MONGODB_URI is missing', async () => {
    await assert.rejects(() => connectDB(''), /MONGODB_URI environment variable is required/);
  });
});

describe('MarketPulse Mongoose Models — Validation & Indexes', () => {
  const objectId = () => new mongoose.Types.ObjectId();

  it('User model validates roles, email uniqueness index, timestamps, and hides passwordHash', async () => {
    assert.equal(User.schema.options.timestamps, true);
    assert.equal(User.schema.path('passwordHash').options.select, false);
    assert.ok(hasIndex(User.schema, { email: 1 }, { unique: true }));
    assert.ok(hasIndex(User.schema, { role: 1 }));

    const validUser = new User({
      name: 'Anita Rao',
      email: 'ANITA@EXAMPLE.COM',
      passwordHash: '$2b$10$hashedvalueplaceholder',
      role: 'Sales Manager',
    });
    await validUser.validate();
    assert.equal(validUser.email, 'anita@example.com');

    const invalidUser = new User({
      name: 'A',
      email: 'not-an-email',
      passwordHash: 'hash',
      role: 'SuperAdmin',
    });
    await assert.rejects(() => invalidUser.validate(), /ValidationError/);

    const missingRoleUser = new User({
      name: 'Anita Rao',
      email: 'anita2@example.com',
      passwordHash: '$2b$10$hashedvalueplaceholder',
    });
    await assert.rejects(() => missingRoleUser.validate(), /User role is required/);
  });

  it('Company model enforces enums, intent score bounds, timestamps, and query indexes', async () => {
    assert.equal(Company.schema.options.timestamps, true);
    assert.ok(hasIndex(Company.schema, { companyName: 1 }));
    assert.ok(hasIndex(Company.schema, { industry: 1, location: 1, companySize: 1, status: 1 }));
    assert.ok(hasIndex(Company.schema, { intentScore: -1 }));
    assert.ok(hasIndex(Company.schema, { annualRevenue: -1 }));
    assert.ok(hasIndex(Company.schema, { assignedTo: 1 }));

    const validCompany = new Company({
      companyName: 'ABC Jewellery',
      website: 'https://abcjewellery.example',
      industry: 'Jewellery',
      location: 'Mumbai, India',
      employeeCount: 120,
      annualRevenue: 5000000,
      companySize: 'Medium',
      status: 'Prospect',
      intentScore: 80,
      intentClassification: 'High Intent',
    });
    await validCompany.validate();

    const invalidCompany = new Company({
      companyName: 'Bad Co',
      industry: 'Jewellery',
      location: 'India',
      companySize: 'Enterprise',
      intentScore: 150,
    });
    await assert.rejects(() => invalidCompany.validate(), /ValidationError/);

    const negativeRevenueCompany = new Company({
      companyName: 'Negative INR Co',
      industry: 'Jewellery',
      location: 'India',
      companySize: 'Small',
      annualRevenue: -100,
    });
    await assert.rejects(() => negativeRevenueCompany.validate(), /Annual revenue/);
  });

  it('Contact model requires company reference and validates optional email when provided', async () => {
    assert.equal(Contact.schema.options.timestamps, true);
    assert.ok(hasIndex(Contact.schema, { company: 1 }));
    assert.ok(hasIndex(Contact.schema, { email: 1 }));
    assert.ok(hasIndex(Contact.schema, { firstName: 1, lastName: 1 }));

    const validContact = new Contact({
      firstName: 'Rahul',
      lastName: 'Sharma',
      email: 'rahul@abcjewellery.example',
      phone: '+91-9000000000',
      designation: 'CEO',
      company: objectId(),
    });
    await validContact.validate();

    const contactWithoutEmail = new Contact({
      firstName: 'Priya',
      lastName: 'Patel',
      company: objectId(),
    });
    await contactWithoutEmail.validate();

    const invalidEmailContact = new Contact({
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'invalid-email',
      company: objectId(),
    });
    await assert.rejects(() => invalidEmailContact.validate(), /Please provide a valid email address/);

    const missingCompany = new Contact({
      firstName: 'Rahul',
      lastName: 'Sharma',
      email: 'rahul@abcjewellery.example',
    });
    await assert.rejects(() => missingCompany.validate(), /ValidationError/);
  });

  it('Lead model allows optional contact and campaign references and enforces all 7 stages', async () => {
    assert.equal(Lead.schema.options.timestamps, true);
    assert.ok(hasIndex(Lead.schema, { company: 1 }));
    assert.ok(hasIndex(Lead.schema, { assignedTo: 1, status: 1 }));
    assert.ok(hasIndex(Lead.schema, { status: 1, createdAt: -1 }));
    assert.ok(hasIndex(Lead.schema, { campaign: 1 }));

    const leadWithoutOptionalRefs = new Lead({
      title: 'Jewellery ERP Expansion',
      company: objectId(),
      status: 'Qualified',
      estimatedValue: 25000,
    });
    await leadWithoutOptionalRefs.validate();
    assert.equal(leadWithoutOptionalRefs.contact, null);
    assert.equal(leadWithoutOptionalRefs.campaign, null);

    const invalidStatusLead = new Lead({
      title: 'Bad Lead',
      company: objectId(),
      status: 'Closed',
    });
    await assert.rejects(() => invalidStatusLead.validate(), /ValidationError/);

    const negativeValueLead = new Lead({
      title: 'Negative Value Lead',
      company: objectId(),
      estimatedValue: -500,
    });
    await assert.rejects(() => negativeValueLead.validate(), /Estimated value/);
  });

  it('Activity model enforces unique eventId, 5 uppercase event types, and company-or-visitorId rule', async () => {
    assert.equal(Activity.schema.options.timestamps, true);
    assert.ok(hasIndex(Activity.schema, { eventId: 1 }, { unique: true }));
    assert.ok(hasIndex(Activity.schema, { company: 1, timestamp: -1 }));
    assert.ok(hasIndex(Activity.schema, { company: 1, timestamp: 1, sessionId: 1 }));
    assert.ok(hasIndex(Activity.schema, { sessionId: 1, eventType: 1 }));
    assert.ok(hasIndex(Activity.schema, { visitorId: 1 }));
    assert.deepEqual(Activity.ACTIVITY_EVENT_TYPES, [
      'HOMEPAGE_VISIT',
      'PRODUCT_PAGE_VISIT',
      'PRICING_PAGE_VISIT',
      'BROCHURE_DOWNLOAD',
      'CONTACT_FORM_SUBMISSION',
    ]);

    const withCompany = new Activity({
      eventId: 'evt-001',
      company: objectId(),
      eventType: 'PRICING_PAGE_VISIT',
      visitedPage: '/pricing',
      sessionId: 'sess-123',
      scorePoints: 20,
    });
    await withCompany.validate();

    const withVisitorOnly = new Activity({
      eventId: 'evt-002',
      visitorId: 'visitor-abc',
      eventType: 'HOMEPAGE_VISIT',
      visitedPage: '/',
      sessionId: 'sess-124',
      scorePoints: 5,
    });
    await withVisitorOnly.validate();

    const repeatEventType = new Activity({
      eventId: 'evt-002b',
      company: objectId(),
      eventType: 'REPEATED_WEBSITE_VISITS',
      visitedPage: '/',
      sessionId: 'sess-124b',
    });
    await assert.rejects(() => repeatEventType.validate(), /Invalid activity event type/);

    const missingActor = new Activity({
      eventId: 'evt-003',
      eventType: 'HOMEPAGE_VISIT',
      visitedPage: '/',
      sessionId: 'sess-125',
    });
    await assert.rejects(() => missingActor.validate(), /Either company or visitorId is required/);
  });

  it('Campaign model validates conversionTarget, date order, status enum, and targeting indexes', async () => {
    assert.equal(Campaign.schema.options.timestamps, true);
    assert.ok(hasIndex(Campaign.schema, { status: 1, startDate: 1, endDate: 1 }));
    assert.ok(hasIndex(Campaign.schema, { createdBy: 1 }));
    assert.ok(hasIndex(Campaign.schema, { targetIndustry: 1, targetLocation: 1, minimumIntentScore: 1 }));

    const validCampaign = new Campaign({
      campaignName: 'India Jewellery ERP Q1',
      targetIndustry: 'Jewellery',
      targetLocation: 'India',
      targetCompanySizes: ['Medium', 'Large'],
      minimumIntentScore: 60,
      conversionTarget: 15,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-03-31'),
      status: 'Active',
      createdBy: objectId(),
    });
    await validCampaign.validate();

    const missingTargetCampaign = new Campaign({
      campaignName: 'Missing Target',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-03-31'),
      createdBy: objectId(),
    });
    await assert.rejects(() => missingTargetCampaign.validate(), /Conversion target is required/);

    const negativeTargetCampaign = new Campaign({
      campaignName: 'Negative Target',
      conversionTarget: -5,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-03-31'),
      createdBy: objectId(),
    });
    await assert.rejects(() => negativeTargetCampaign.validate(), /Conversion target cannot be negative/);

    const badDatesCampaign = new Campaign({
      campaignName: 'Invalid Dates',
      conversionTarget: 10,
      startDate: new Date('2026-05-01'),
      endDate: new Date('2026-04-01'),
      createdBy: objectId(),
    });
    await assert.rejects(() => badDatesCampaign.validate(), /End date must be on or after start date/);
  });

  it('CampaignAccount model defines unique compound index and targetedContactIds refs', async () => {
    assert.equal(CampaignAccount.schema.options.timestamps, true);
    assert.ok(hasIndex(CampaignAccount.schema, { campaign: 1, company: 1 }, { unique: true }));
    assert.ok(hasIndex(CampaignAccount.schema, { company: 1 }));

    const contactA = objectId();
    const validLink = new CampaignAccount({
      campaign: objectId(),
      company: objectId(),
      targetedContactIds: [contactA],
    });
    await validLink.validate();
    assert.equal(validLink.targetedContactIds.length, 1);
    assert.equal(String(validLink.targetedContactIds[0]), String(contactA));
  });

  it('Task model requires createdBy, derives Overdue from dueDate and completion, and defines indexes', async () => {
    assert.equal(Task.schema.options.timestamps, true);
    assert.ok(hasIndex(Task.schema, { assignedTo: 1, status: 1, dueDate: 1 }));
    assert.ok(hasIndex(Task.schema, { company: 1 }));
    assert.ok(hasIndex(Task.schema, { lead: 1 }));
    assert.ok(hasIndex(Task.schema, { status: 1, dueDate: 1 }));

    const validTask = new Task({
      title: 'Follow up after pricing visit',
      assignedTo: objectId(),
      createdBy: objectId(),
      company: objectId(),
      dueDate: new Date(Date.now() + 86400000),
      status: 'In Progress',
    });
    await validTask.validate();
    assert.equal(validTask.isOverdue, false);
    assert.equal(validTask.effectiveStatus, 'In Progress');

    const overdueTask = new Task({
      title: 'Past due pending task',
      assignedTo: objectId(),
      createdBy: objectId(),
      dueDate: new Date(Date.now() - 86400000),
      status: 'Pending',
    });
    await overdueTask.validate();
    assert.equal(overdueTask.isOverdue, true);
    assert.equal(overdueTask.effectiveStatus, 'Overdue');

    const completedPastDueTask = new Task({
      title: 'Completed past due task',
      assignedTo: objectId(),
      createdBy: objectId(),
      dueDate: new Date(Date.now() - 86400000),
      status: 'Completed',
    });
    await completedPastDueTask.validate();
    assert.equal(completedPastDueTask.isOverdue, false);
    assert.equal(completedPastDueTask.effectiveStatus, 'Completed');

    const missingCreatorTask = new Task({
      title: 'No creator task',
      assignedTo: objectId(),
      dueDate: new Date(Date.now() + 86400000),
    });
    await assert.rejects(() => missingCreatorTask.validate(), /Task creator is required/);

    const manualOverdueTask = new Task({
      title: 'Manual overdue status',
      assignedTo: objectId(),
      createdBy: objectId(),
      dueDate: new Date(Date.now() + 86400000),
      status: 'Overdue',
    });
    await assert.rejects(() => manualOverdueTask.validate(), /ValidationError/);
  });

  it('Notification model enforces trigger types, required fields, and recipient index', async () => {
    assert.equal(Notification.schema.options.timestamps, true);
    assert.ok(hasIndex(Notification.schema, { recipient: 1, isRead: 1, createdAt: -1 }));
    assert.ok(hasIndex(Notification.schema, { type: 1 }));

    const validNotification = new Notification({
      recipient: objectId(),
      type: 'HIGH_INTENT_COMPANY',
      title: 'High Intent Account Detected',
      message: 'ABC Jewellery reached intent score 80.',
      relatedCompany: objectId(),
    });
    await validNotification.validate();
    const taskAssigned = new Notification({
      recipient: objectId(),
      type: 'TASK_ASSIGNED',
      title: 'Task assigned',
      message: 'A new task was assigned to you.',
      relatedTask: objectId(),
    });
    await taskAssigned.validate();

    const invalidNotification = new Notification({
      recipient: objectId(),
      type: 'UNKNOWN_EVENT',
      title: 'Test',
      message: 'Test message',
    });
    await assert.rejects(() => invalidNotification.validate(), /ValidationError/);
  });
});
