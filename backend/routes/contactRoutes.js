const express = require('express');
const controller = require('../controllers/contactController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(authenticateToken);
router.get('/', authorizeRoles('Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'), controller.list);
router.get('/:id', authorizeRoles('Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'), controller.get);
router.post('/', authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'), controller.create);
router.patch('/:id', authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'), controller.update);
router.delete('/:id', authorizeRoles('Admin', 'Sales Manager'), controller.remove);

module.exports = router;
