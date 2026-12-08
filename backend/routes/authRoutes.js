const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  login,
  register,
  getCurrentUser,
} = require('../controllers/authController');
const {
  authenticateToken,
  authorizeRoles,
} = require('../middleware/authMiddleware');

const router = express.Router();

const LOGIN_RATE_LIMIT = 10;
const LOGIN_RATE_WINDOW_MS = 15 * 60 * 1000;
const loginRateLimiter = rateLimit({
  windowMs: LOGIN_RATE_WINDOW_MS,
  limit: LOGIN_RATE_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      status: 'error',
      message: 'Too many login attempts. Please try again later.',
    });
  },
});

router.post('/login', loginRateLimiter, login);
router.post('/register', authenticateToken, authorizeRoles('Admin'), register);
router.get('/me', authenticateToken, getCurrentUser);

module.exports = router;
