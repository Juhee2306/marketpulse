const express = require('express');
const controller = require('../controllers/campaignController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();
const campaignReaders = authorizeRoles('Admin', 'Marketing Manager', 'Sales Manager');
const campaignManagers = authorizeRoles('Admin', 'Marketing Manager');
const targetingManagers = authorizeRoles('Admin', 'Marketing Manager', 'Sales Manager');

router.use(authenticateToken);
router.get('/', campaignReaders, controller.list);
router.get('/:id', campaignReaders, controller.get);
router.post('/', campaignManagers, controller.create);
router.patch('/:id', campaignManagers, controller.update);
router.patch('/:id/archive', campaignManagers, controller.archive);
router.post('/:id/companies', targetingManagers, controller.addTargetCompany);
router.delete('/:id/companies/:companyId', targetingManagers, controller.removeTargetCompany);

module.exports = router;
