import api from './client.js';

export async function listContacts(params) {
  const response = await api.get('/contacts', { params });
  return response.data.data;
}

export async function getContact(contactId) {
  const response = await api.get(`/contacts/${contactId}`);
  return response.data.data.contact;
}

export async function createContact(contact) {
  const response = await api.post('/contacts', contact);
  return response.data.data.contact;
}

export async function updateContact(contactId, contact) {
  const response = await api.patch(`/contacts/${contactId}`, contact);
  return response.data.data.contact;
}

export async function deleteContact(contactId) {
  await api.delete(`/contacts/${contactId}`);
}
