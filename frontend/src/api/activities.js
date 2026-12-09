import api from './client.js';

export async function listCompanyActivities(companyId, limit = 20) {
  const response = await api.get('/activities', { params: { companyId, limit } });
  return response.data.data.activities;
}

export async function recordActivity(event) {
  const response = await api.post('/activities', event);
  return response.data.data;
}
