const service = require('../services/contactLeadService');

function handleAsync(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
}

module.exports = {
  list: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: await service.listContacts(req.query, req.user) });
  }),
  get: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: { contact: await service.getContact(req.params.id, req.user) } });
  }),
  create: handleAsync(async (req, res) => {
    res.status(201).json({ status: 'success', data: { contact: await service.createContact(req.body, req.user) } });
  }),
  update: handleAsync(async (req, res) => {
    res.status(200).json({ status: 'success', data: { contact: await service.updateContact(req.params.id, req.body, req.user) } });
  }),
  remove: handleAsync(async (req, res) => {
    await service.deleteContact(req.params.id, req.user);
    res.status(204).end();
  }),
};
