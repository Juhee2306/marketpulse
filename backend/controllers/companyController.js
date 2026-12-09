const companyService = require('../services/companyService');

function handleAsync(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
  };
}

const listCompanies = handleAsync(async (req, res) => {
  const result = await companyService.listCompanies(req.query, req.user);
  res.status(200).json({
    status: 'success',
    data: result,
  });
});

const listActiveSalesRepresentatives = handleAsync(async (req, res) => {
  const representatives = await companyService.listActiveSalesRepresentatives();
  res.status(200).json({
    status: 'success',
    data: { representatives },
  });
});

const getCompany = handleAsync(async (req, res) => {
  const company = await companyService.getCompanyById(req.params.id, req.user);
  res.status(200).json({
    status: 'success',
    data: { company },
  });
});

const createCompany = handleAsync(async (req, res) => {
  const company = await companyService.createCompany(req.body);
  res.status(201).json({
    status: 'success',
    data: { company },
  });
});

const updateCompany = handleAsync(async (req, res) => {
  const company = await companyService.updateCompany(req.params.id, req.body);
  res.status(200).json({
    status: 'success',
    data: { company },
  });
});

const archiveCompany = handleAsync(async (req, res) => {
  const company = await companyService.archiveCompany(req.params.id);
  res.status(200).json({
    status: 'success',
    data: { company },
  });
});

const restoreCompany = handleAsync(async (req, res) => {
  const company = await companyService.restoreCompany(req.params.id);
  res.status(200).json({
    status: 'success',
    data: { company },
  });
});

module.exports = {
  listCompanies,
  listActiveSalesRepresentatives,
  getCompany,
  createCompany,
  updateCompany,
  archiveCompany,
  restoreCompany,
};
