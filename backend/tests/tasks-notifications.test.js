const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const TEST_SECRET = 'test-secret-with-at-least-thirty-two-bytes';
process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '15m';

const app = require('../app');
const Company = require('../models/Company');
const Lead = require('../models/Lead');
const Notification = require('../models/Notification');
const Task = require('../models/Task');
const User = require('../models/User');
const contactLeadService = require('../services/contactLeadService');
const notificationService = require('../services/notificationService');
const taskService = require('../services/taskService');

function makeUser(role, overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: `${role} User`,
    email: 'user@example.com',
    role,
    isActive: true,
    ...overrides,
  };
}

function query(value) {
  const result = {
    populate() { return result; },
    select() { return result; },
    sort() { return result; },
    skip() { return result; },
    limit() { return result; },
    lean() { return Promise.resolve(value); },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return result;
}

function createToken(user) {
  return jwt.sign({ sub: String(user._id) }, TEST_SECRET, { algorithm: 'HS256', expiresIn: '15m' });
}

describe('Tasks and notifications business rules', () => {
  it('validates task status and strict date-only due dates and derives overdue output', () => {
    assert.throws(() => taskService.validateTaskInput({
      title: 'Call prospect',
      assignedTo: '507f1f77bcf86cd799439011',
      dueDate: '2026-02-30',
    }), /valid calendar date/);
    assert.throws(() => taskService.validateTaskInput({
      title: 'Call prospect',
      assignedTo: '507f1f77bcf86cd799439011',
      dueDate: '2026-02-28',
      status: 'Overdue',
    }), /status must be Pending, In Progress, or Completed/);

    const overdue = taskService.serializeTask({
      status: 'Pending',
      dueDate: new Date('2020-01-01T23:59:59.999Z'),
    });
    const completed = taskService.serializeTask({
      status: 'Completed',
      dueDate: new Date('2020-01-01T23:59:59.999Z'),
    });
    assert.equal(overdue.isOverdue, true);
    assert.equal(overdue.effectiveStatus, 'Overdue');
    assert.equal(completed.isOverdue, false);
    assert.equal(completed.effectiveStatus, 'Completed');
  });

  it('prevents a task from linking a lead to a different company', async (t) => {
    const rep = makeUser('Sales Representative');
    const companyId = new mongoose.Types.ObjectId();
    const otherCompanyId = new mongoose.Types.ObjectId();
    const leadId = new mongoose.Types.ObjectId();
    t.mock.method(contactLeadService, 'getLead', async () => ({ _id: leadId, company: { _id: otherCompanyId } }));
    const create = t.mock.method(Task, 'create', async () => {
      throw new Error('A task with mismatched company and lead must not be created.');
    });

    await assert.rejects(() => taskService.createTask({
      title: 'Follow up',
      assignedTo: String(rep._id),
      company: String(companyId),
      lead: String(leadId),
      dueDate: '2026-12-31',
    }, rep), (error) => error.status === 400 && /company must match/.test(error.message));
    assert.equal(create.mock.callCount(), 0);
  });

  it('scopes Sales Representative task details to their own assignments', async (t) => {
    const rep = makeUser('Sales Representative');
    const taskId = new mongoose.Types.ObjectId();
    const findOne = t.mock.method(Task, 'findOne', (filter) => {
      assert.equal(String(filter._id), String(taskId));
      assert.equal(String(filter.assignedTo), String(rep._id));
      return query(null);
    });

    await assert.rejects(
      () => taskService.getTask(String(taskId), rep),
      (error) => error.status === 404
    );
    assert.equal(findOne.mock.callCount(), 1);
  });

  it('treats empty task list search and status as no filters', async (t) => {
    const admin = makeUser('Admin');
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

    t.mock.method(User, 'findById', async (id) => (String(id) === String(admin._id) ? admin : null));
    const findTasks = t.mock.method(Task, 'find', (filter) => {
      assert.deepEqual(filter, {});
      return query([]);
    });
    const countTasks = t.mock.method(Task, 'countDocuments', async (filter) => {
      assert.deepEqual(filter, {});
      return 0;
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const headers = { Authorization: `Bearer ${createToken(admin)}` };
    const response = await fetch(`${baseUrl}/api/tasks?page=1&limit=12&search=&status=`, { headers });

    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, {
      tasks: [],
      pagination: { page: 1, limit: 12, total: 0, pages: 0 },
    });
    assert.equal(findTasks.mock.callCount(), 1);
    assert.equal(countTasks.mock.callCount(), 1);

    const invalidStatus = await fetch(`${baseUrl}/api/tasks?status=Invalid`, { headers });
    assert.equal(invalidStatus.status, 400);
    assert.equal((await invalidStatus.json()).message, 'Invalid task status.');
    assert.equal(findTasks.mock.callCount(), 1);
    assert.equal(countTasks.mock.callCount(), 1);
  });

  it('persists a task-assignment notification for another user', async (t) => {
    const manager = makeUser('Sales Manager');
    const assignee = makeUser('Sales Representative');
    const taskId = new mongoose.Types.ObjectId();
    const task = {
      _id: taskId,
      title: 'Prepare ERP demo',
      assignedTo: { _id: assignee._id, name: assignee.name },
      dueDate: new Date('2026-12-31T23:59:59.999Z'),
      status: 'Pending',
      company: null,
      lead: null,
    };
    t.mock.method(User, 'findById', () => query(assignee));
    t.mock.method(Task, 'create', async () => ({ _id: taskId }));
    t.mock.method(Task, 'findOne', () => query(task));
    const createNotification = t.mock.method(notificationService, 'createNotification', async (value) => value);

    await taskService.createTask({
      title: task.title,
      assignedTo: String(assignee._id),
      dueDate: '2026-12-31',
    }, manager);

    assert.equal(createNotification.mock.callCount(), 1);
    assert.equal(createNotification.mock.calls[0].arguments[0].type, 'TASK_ASSIGNED');
    assert.equal(String(createNotification.mock.calls[0].arguments[0].recipient), String(assignee._id));
    assert.equal(String(createNotification.mock.calls[0].arguments[0].relatedTask), String(taskId));
  });

  it('does not expose another user’s notification to the caller', async (t) => {
    const user = makeUser('Admin');
    const notificationId = new mongoose.Types.ObjectId();
    const findOne = t.mock.method(Notification, 'findOne', (filter) => {
      assert.equal(String(filter._id), String(notificationId));
      assert.equal(String(filter.recipient), String(user._id));
      return query(null);
    });
    const update = t.mock.method(Notification, 'findOneAndUpdate', async () => {
      throw new Error('A notification outside the user scope must not be updated.');
    });

    await assert.rejects(
      () => notificationService.markNotificationRead(String(notificationId), user),
      (error) => error.status === 404
    );
    assert.equal(findOne.mock.callCount(), 1);
    assert.equal(update.mock.callCount(), 0);
  });

  it('restricts notification lists and mark-all updates to the authenticated recipient', async (t) => {
    const user = makeUser('Marketing Manager');
    const find = t.mock.method(Notification, 'find', (filter) => {
      assert.equal(String(filter.recipient), String(user._id));
      assert.equal(filter.isRead, false);
      return query([]);
    });
    const countDocuments = t.mock.method(Notification, 'countDocuments', async (filter) => {
      assert.equal(String(filter.recipient), String(user._id));
      return 0;
    });
    const updateMany = t.mock.method(Notification, 'updateMany', async (filter, update) => {
      assert.deepEqual(filter, { recipient: user._id, isRead: false });
      assert.equal(update.$set.isRead, true);
      return { modifiedCount: 2 };
    });

    const result = await notificationService.listNotifications({ unreadOnly: 'true' }, user);
    const marked = await notificationService.markAllNotificationsRead(user);

    assert.equal(result.unreadCount, 0);
    assert.equal(find.mock.callCount(), 1);
    assert.equal(countDocuments.mock.callCount(), 2);
    assert.deepEqual(marked, { modifiedCount: 2 });
    assert.equal(updateMany.mock.callCount(), 1);
  });

  it('notifies the assigned representative about lead assignment and status changes', async (t) => {
    const admin = makeUser('Admin');
    const assignee = makeUser('Sales Representative');
    const companyId = new mongoose.Types.ObjectId();
    const leadId = new mongoose.Types.ObjectId();
    const currentLead = {
      _id: leadId,
      title: 'New account opportunity',
      company: { _id: companyId, isArchived: false },
      assignedTo: null,
      contact: null,
      campaign: null,
      status: 'New',
    };
    const updatedLead = {
      ...currentLead,
      assignedTo: { _id: assignee._id, name: assignee.name },
      status: 'Qualified',
    };
    t.mock.method(Lead, 'findById', () => query(currentLead));
    t.mock.method(Company, 'findOne', () => query({ _id: companyId, isArchived: false }));
    t.mock.method(User, 'findById', async () => assignee);
    t.mock.method(Lead, 'findByIdAndUpdate', () => query(updatedLead));
    const createNotification = t.mock.method(notificationService, 'createNotification', async (value) => value);

    await contactLeadService.updateLead(String(leadId), {
      assignedTo: String(assignee._id),
      status: 'Qualified',
    }, admin);

    assert.deepEqual(createNotification.mock.calls.map((call) => call.arguments[0].type), [
      'LEAD_ASSIGNED',
      'LEAD_STATUS_CHANGED',
    ]);
  });

  it('requires authentication and blocks Marketing Managers from task records', async (t) => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

    const manager = makeUser('Marketing Manager');
    t.mock.method(User, 'findById', async (id) => (String(id) === String(manager._id) ? manager : null));
    const findTasks = t.mock.method(Task, 'find', () => {
      throw new Error('Forbidden task requests must not access the database.');
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const unauthenticated = await fetch(`${baseUrl}/api/tasks`);
    const forbidden = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${createToken(manager)}` },
    });

    assert.equal(unauthenticated.status, 401);
    assert.equal(forbidden.status, 403);
    assert.equal(findTasks.mock.callCount(), 0);
  });
});
