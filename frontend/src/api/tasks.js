import api from './client.js';

export async function listTasks(params) {
  const response = await api.get('/tasks', { params });
  return response.data.data;
}

export async function getTask(taskId) {
  const response = await api.get(`/tasks/${taskId}`);
  return response.data.data.task;
}

export async function createTask(task) {
  const response = await api.post('/tasks', task);
  return response.data.data.task;
}

export async function updateTask(taskId, task) {
  const response = await api.patch(`/tasks/${taskId}`, task);
  return response.data.data.task;
}
