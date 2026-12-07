const express = require('express');
const rateLimit = require('express-rate-limit');
const AuthController = require('../controllers/authController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { validateRegister, validateLogin } = require('../validators/authValidator');

const router = express.Router();

// Strict rate limiter for authentication endpoints (prevent credential stuffing & brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'test' ? 1000 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.',
    error: 'RATE_LIMIT_EXCEEDED',
  },
});

// Public Auth Routes
router.post('/register', authLimiter, validateRegister, AuthController.register);
router.post('/login', authLimiter, validateLogin, AuthController.login);
router.post('/refresh', AuthController.refresh);
router.post('/logout', AuthController.logout);

// Protected Account & Session Management Routes
router.get('/me', authenticateToken, AuthController.me);
router.patch('/profile', authenticateToken, AuthController.updateProfile);
router.post('/change-password', authenticateToken, AuthController.changePassword);
router.get('/export', authenticateToken, AuthController.exportPersonalData);
router.delete('/account', authenticateToken, AuthController.deleteAccount);

module.exports = router;
