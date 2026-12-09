const express = require('express');
const activityController = require('../controllers/activityController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);
router.get('/', activityController.listCompanyActivities);
router.post('/', activityController.recordActivity);

module.exports = router;
