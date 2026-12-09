import api from './client.js';

export async function listCampaigns(params) {
  const response = await api.get('/campaigns', { params });
  return response.data.data;
}

export async function getCampaign(campaignId) {
  const response = await api.get(`/campaigns/${campaignId}`);
  return response.data.data.campaign;
}

export async function createCampaign(campaign) {
  const response = await api.post('/campaigns', campaign);
  return response.data.data.campaign;
}

export async function updateCampaign(campaignId, campaign) {
  const response = await api.patch(`/campaigns/${campaignId}`, campaign);
  return response.data.data.campaign;
}

export async function archiveCampaign(campaignId) {
  const response = await api.patch(`/campaigns/${campaignId}/archive`, {});
  return response.data.data.campaign;
}

export async function addCampaignCompany(campaignId, companyId) {
  const response = await api.post(`/campaigns/${campaignId}/companies`, { companyId });
  return response.data.data.campaign;
}

export async function removeCampaignCompany(campaignId, companyId) {
  const response = await api.delete(`/campaigns/${campaignId}/companies/${companyId}`);
  return response.data.data.campaign;
}
