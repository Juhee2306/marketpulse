const express = require('express');
const controller = require('../controllers/leadController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(authenticateToken);
router.get('/', authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'), controller.list);
router.get('/:id', authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'), controller.get);
router.post('/', authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'), controller.create);
router.patch('/:id', authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'), controller.update);

module.exports = router;
