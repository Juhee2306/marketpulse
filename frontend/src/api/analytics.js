import api from './client.js';

export async function getDashboardAnalytics({ signal } = {}) {
  const response = await api.get('/analytics/dashboard', { signal });
  return response.data.data.dashboard;
}
