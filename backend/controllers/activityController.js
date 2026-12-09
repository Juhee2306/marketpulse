const activityService = require('../services/activityService');

function handleAsync(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

const recordActivity = handleAsync(async (req, res) => {
  const result = await activityService.recordActivity(req.body, req.user);
  res.status(result.duplicate ? 200 : 201).json({
    status: 'success',
    data: result,
  });
});

const listCompanyActivities = handleAsync(async (req, res) => {
  const result = await activityService.listCompanyActivities(
    req.query.companyId,
    req.query,
    req.user
  );
  res.status(200).json({ status: 'success', data: result });
});

module.exports = {
  recordActivity,
  listCompanyActivities,
};
