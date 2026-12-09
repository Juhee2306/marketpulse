const notificationService = require('../services/notificationService');

function handleAsync(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

module.exports = {
  list: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: await notificationService.listNotifications(req.query, req.user),
    });
  }),
  unreadCount: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: await notificationService.getUnreadCount(req.user),
    });
  }),
  markRead: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: { notification: await notificationService.markNotificationRead(req.params.notificationId, req.user) },
    });
  }),
  markAllRead: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: await notificationService.markAllNotificationsRead(req.user),
    });
  }),
};
