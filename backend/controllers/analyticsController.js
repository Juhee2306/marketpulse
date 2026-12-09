const analyticsService = require('../services/analyticsService');

function handleAsync(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

module.exports = {
  dashboard: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: { dashboard: await analyticsService.getDashboardAnalytics(req.user) },
    });
  }),
};
