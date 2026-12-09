const service = require('../services/campaignService');

function handleAsync(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

module.exports = {
  list: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: await service.listCampaigns(req.query, req.user),
    });
  }),
  get: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: { campaign: await service.getCampaign(req.params.id, req.user) },
    });
  }),
  create: handleAsync(async (req, res) => {
    res.status(201).json({
      status: 'success',
      data: { campaign: await service.createCampaign(req.body, req.user) },
    });
  }),
  update: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: { campaign: await service.updateCampaign(req.params.id, req.body, req.user) },
    });
  }),
  archive: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: { campaign: await service.archiveCampaign(req.params.id, req.user) },
    });
  }),
  addTargetCompany: handleAsync(async (req, res) => {
    res.status(201).json({
      status: 'success',
      data: { campaign: await service.addTargetCompany(req.params.id, req.body, req.user) },
    });
  }),
  removeTargetCompany: handleAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: {
        campaign: await service.removeTargetCompany(
          req.params.id,
          req.params.companyId,
          req.user
        ),
      },
    });
  }),
};
