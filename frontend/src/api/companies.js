import api from './client.js';

export async function listCompanies(params) {
  const response = await api.get('/companies', { params });
  return response.data.data;
}

export async function getCompany(companyId) {
  const response = await api.get(`/companies/${companyId}`);
  return response.data.data.company;
}

export async function getSalesRepresentatives() {
  const response = await api.get('/companies/representatives');
  return response.data.data.representatives;
}

export async function createCompany(company) {
  const response = await api.post('/companies', company);
  return response.data.data.company;
}

export async function updateCompany(companyId, company) {
  const response = await api.patch(`/companies/${companyId}`, company);
  return response.data.data.company;
}

export async function archiveCompany(companyId) {
  const response = await api.patch(`/companies/${companyId}/archive`, {});
  return response.data.data.company;
}

export async function restoreCompany(companyId) {
  const response = await api.patch(`/companies/${companyId}/restore`, {});
  return response.data.data.company;
}
