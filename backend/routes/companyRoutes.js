const express = require('express');
const {
  listCompanies,
  listActiveSalesRepresentatives,
  getCompany,
  createCompany,
  updateCompany,
  archiveCompany,
  restoreCompany,
} = require('../controllers/companyController');
const {
  authenticateToken,
  authorizeRoles,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', listCompanies);
router.get(
  '/representatives',
  authorizeRoles('Admin', 'Sales Manager'),
  listActiveSalesRepresentatives
);
router.get('/:id', getCompany);
router.post('/', authorizeRoles('Admin', 'Sales Manager'), createCompany);
router.patch('/:id', authorizeRoles('Admin', 'Sales Manager'), updateCompany);
router.patch('/:id/archive', authorizeRoles('Admin', 'Sales Manager'), archiveCompany);
router.patch('/:id/restore', authorizeRoles('Admin'), restoreCompany);

module.exports = router;
