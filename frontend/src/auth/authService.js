import api, { TOKEN_STORAGE_KEY } from '../api/client.js';

export async function signIn(credentials) {
  const response = await api.post('/auth/login', credentials);
  const { accessToken, user } = response.data.data;
  sessionStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
  return user;
}

export async function getCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data.data.user;
}

export function getAccessToken() {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}
