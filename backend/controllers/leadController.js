const service = require('../services/contactLeadService');

function handleAsync(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

module.exports = {
  list: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: await service.listLeads(req.query, req.user) });
  }),
  get: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: { lead: await service.getLead(req.params.id, req.user) } });
  }),
  create: handleAsync(async (req, res) => {
    res.status(201).json({ status: 'success', data: { lead: await service.createLead(req.body, req.user) } });
  }),
  update: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: { lead: await service.updateLead(req.params.id, req.body, req.user) } });
  }),
};
