const taskService = require('../services/taskService');

function handleAsync(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

module.exports = {
  list: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: await taskService.listTasks(req.query, req.user) });
  }),
  get: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: { task: await taskService.getTask(req.params.taskId, req.user) } });
  }),
  create: handleAsync(async (req, res) => {
    res.status(201).json({ status: 'success', data: { task: await taskService.createTask(req.body, req.user) } });
  }),
  update: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: { task: await taskService.updateTask(req.params.taskId, req.body, req.user) } });
  }),
};
