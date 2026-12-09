const express = require('express');
const taskController = require('../controllers/taskController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'));
router.get('/', taskController.list);
router.post('/', taskController.create);
router.get('/:taskId', taskController.get);
router.patch('/:taskId', taskController.update);

module.exports = router;
