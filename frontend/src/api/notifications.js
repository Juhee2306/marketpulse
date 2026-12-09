import api from './client.js';

export const NOTIFICATIONS_UPDATED_EVENT = 'marketpulse:notifications-updated';

export async function listNotifications(params) {
  const response = await api.get('/notifications', { params });
  return response.data.data;
}

export async function getUnreadNotificationCount() {
  const response = await api.get('/notifications/unread-count');
  return response.data.data.unreadCount;
}

export async function markNotificationRead(notificationId) {
  const response = await api.patch(`/notifications/${notificationId}/read`);
  window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
  return response.data.data.notification;
}

export async function markAllNotificationsRead() {
  const response = await api.patch('/notifications/read-all');
  window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
  return response.data.data;
}
