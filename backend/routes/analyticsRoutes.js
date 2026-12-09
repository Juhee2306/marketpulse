const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, authorizeRoles(
  'Admin',
  'Sales Manager',
  'Sales Representative',
  'Marketing Manager'
));
router.get('/dashboard', analyticsController.dashboard);

module.exports = router;
