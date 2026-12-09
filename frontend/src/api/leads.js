import api from './client.js';

export async function listLeads(params) {
  const response = await api.get('/leads', { params });
  return response.data.data;
}

export async function getLead(leadId) {
  const response = await api.get(`/leads/${leadId}`);
  return response.data.data.lead;
}

export async function createLead(lead) {
  const response = await api.post('/leads', lead);
  return response.data.data.lead;
}

export async function updateLead(leadId, lead) {
  const response = await api.patch(`/leads/${leadId}`, lead);
  return response.data.data.lead;
}
