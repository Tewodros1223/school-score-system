const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, getUserProfile, createSensitiveOperationLimiter } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const router = express.Router();

// Rate limiter for password changes
const passwordChangeLimit = createSensitiveOperationLimiter(15 * 60 * 1000, 3); // 3 attempts per 15 minutes

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    { 
      userId: user.id, 
      username: user.username, 
      role: user.role 
    },
    process.env.JWT_SECRET,
    { 
      expiresIn: process.env.JWT_EXPIRES_IN || '24h',
      issuer: 'school-score-system',
      audience: 'school-users'
    }
  );
};

// Login endpoint
router.post('/login', [
  body('username')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Username is required')
    .isLength({ max: 50 })
    .withMessage('Username too long'),
  body('password')
    .isLength({ min: 1 })
    .withMessage('Password is required')
], asyncHandler(async (req, res) => {
  // Check validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    logger.logAuth('login_validation_failed', req.body.username || 'unknown', req.ip, false, 'Validation errors');
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const { username, password } = req.body;

  // Find user
  const [users] = await pool.execute(
    'SELECT id, username, password_hash, role, is_active, email FROM users WHERE username = ?',
    [username]
  );

  if (users.length === 0) {
    logger.logAuth('login_failed', username, req.ip, false, 'User not found');
    throw new AppError('Invalid credentials', 401);
  }

  const user = users[0];

  if (!user.is_active) {
    logger.logAuth('login_failed', username, req.ip, false, 'Account deactivated');
    throw new AppError('Account is deactivated. Please contact an administrator.', 401);
  }

  // Verify password
  const isValidPassword = await bcrypt.compare(password, user.password_hash);
  if (!isValidPassword) {
    logger.logAuth('login_failed', username, req.ip, false, 'Invalid password');
    throw new AppError('Invalid credentials', 401);
  }

  // Update last login
  await pool.execute(
    'UPDATE users SET last_login = NOW() WHERE id = ?',
    [user.id]
  );

  // Get user profile
  const profile = await getUserProfile(user.id, user.role);

  // Generate JWT token
  const token = generateToken(user);

  logger.logAuth('login_success', username, req.ip, true);

  res.json({
    message: 'Login successful',
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      email: user.email,
      profile
    }
  });
}));

// Change password endpoint
router.post('/change-password', [
  authenticateToken,
  passwordChangeLimit,
  body('currentPassword')
    .isLength({ min: 1 })
    .withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters')
    .matches(/^(?=.*[a-zA-Z])(?=.*\d)/)
    .withMessage('New password must contain at least one letter and one number'),
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) {
        throw new Error('Password confirmation does not match');
      }
      return true;
    })
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  // Get current password hash
  const [users] = await pool.execute(
    'SELECT password_hash FROM users WHERE id = ?',
    [userId]
  );

  if (users.length === 0) {
    throw new AppError('User not found', 404);
  }

  // Verify current password
  const isValidPassword = await bcrypt.compare(currentPassword, users[0].password_hash);
  if (!isValidPassword) {
    logger.logAuth('password_change_failed', req.user.username, req.ip, false, 'Invalid current password');
    throw new AppError('Current password is incorrect', 401);
  }

  // Hash new password
  const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
  const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

  // Update password
  await pool.execute(
    'UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?',
    [newPasswordHash, userId]
  );

  logger.logAuth('password_changed', req.user.username, req.ip, true);

  res.json({ 
    message: 'Password changed successfully',
    timestamp: new Date().toISOString()
  });
}));

// Get current user profile
router.get('/profile', authenticateToken, asyncHandler(async (req, res) => {
  const profile = await getUserProfile(req.user.id, req.user.role);
  
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      role: req.user.role,
      profile
    }
  });
}));

// Update user profile
router.put('/profile', [
  authenticateToken,
  body('email')
    .optional()
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  body('phone')
    .optional()
    .matches(/^\+?[\d\s\-\(\)]{10,20}$/)
    .withMessage('Invalid phone number format')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const { email, phone } = req.body;
  const userId = req.user.id;

  // Update user email if provided
  if (email !== undefined) {
    await pool.execute(
      'UPDATE users SET email = ?, updated_at = NOW() WHERE id = ?',
      [email || null, userId]
    );
  }

  // Update profile phone if provided and user is not admin
  if (phone !== undefined && req.user.role !== 'admin') {
    let table;
    switch (req.user.role) {
      case 'student':
        table = 'students';
        break;
      case 'teacher':
        table = 'teachers';
        break;
      case 'registrar':
        table = 'registrars';
        break;
      default:
        throw new AppError('Invalid user role', 400);
    }

    await pool.execute(
      `UPDATE ${table} SET phone = ?, updated_at = NOW() WHERE user_id = ?`,
      [phone, userId]
    );
  }

  logger.info('Profile updated', { 
    username: req.user.username, 
    userId, 
    updatedFields: { email: !!email, phone: !!phone }
  });

  res.json({ 
    message: 'Profile updated successfully',
    timestamp: new Date().toISOString()
  });
}));

// Logout endpoint (client-side token removal)
router.post('/logout', authenticateToken, (req, res) => {
  logger.logAuth('logout', req.user.username, req.ip, true);
  
  res.json({ 
    message: 'Logout successful',
    timestamp: new Date().toISOString()
  });
});

// Verify token endpoint
router.get('/verify', authenticateToken, (req, res) => {
  res.json({ 
    valid: true, 
    user: {
      id: req.user.id,
      username: req.user.username,
      role: req.user.role
    },
    timestamp: new Date().toISOString()
  });
});

// Refresh token endpoint
router.post('/refresh', authenticateToken, asyncHandler(async (req, res) => {
  // Generate new token
  const newToken = generateToken(req.user);
  
  logger.logAuth('token_refreshed', req.user.username, req.ip, true);
  
  res.json({
    message: 'Token refreshed successfully',
    token: newToken,
    timestamp: new Date().toISOString()
  });
}));

// Get user statistics (admin only)
router.get('/stats', [
  authenticateToken,
  (req, res, next) => {
    if (req.user.role !== 'admin') {
      throw new AppError('Admin access required', 403);
    }
    next();
  }
], asyncHandler(async (req, res) => {
  const [stats] = await pool.execute(`
    SELECT 
      (SELECT COUNT(*) FROM users WHERE role = 'student' AND is_active = 1) as active_students,
      (SELECT COUNT(*) FROM users WHERE role = 'teacher' AND is_active = 1) as active_teachers,
      (SELECT COUNT(*) FROM users WHERE role = 'registrar' AND is_active = 1) as active_registrars,
      (SELECT COUNT(*) FROM users WHERE is_active = 0) as inactive_users,
      (SELECT COUNT(*) FROM users WHERE last_login >= DATE_SUB(NOW(), INTERVAL 7 DAY)) as recent_logins,
      (SELECT COUNT(*) FROM pending_registrations WHERE status = 'pending') as pending_registrations
  `);

  res.json({
    statistics: stats[0],
    timestamp: new Date().toISOString()
  });
}));

module.exports = router;