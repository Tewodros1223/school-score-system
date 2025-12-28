const express = require('express');
const { body, validationResult, query } = require('express-validator');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const router = express.Router();

// Validation rules for registrar data
const registrarValidationRules = [
  body('firstName').trim().isLength({ min: 1, max: 50 }).withMessage('First name is required (max 50 chars)'),
  body('middleName').trim().isLength({ min: 1, max: 50 }).withMessage('Middle name is required (max 50 chars)'),
  body('lastName').trim().isLength({ min: 1, max: 50 }).withMessage('Last name is required (max 50 chars)'),
  body('gender').isIn(['Male', 'Female', 'Other']).withMessage('Invalid gender'),
  body('phone').trim().matches(/^\+?[\d\s\-\(\)]{10,20}$/).withMessage('Valid phone number required'),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('Valid year required'),
  body('nationality').trim().isLength({ min: 1, max: 50 }).withMessage('Nationality required'),
  body('region').trim().isLength({ min: 1, max: 50 }).withMessage('Region required'),
  body('zone').trim().isLength({ min: 1, max: 50 }).withMessage('Zone required'),
  body('district').trim().isLength({ min: 1, max: 50 }).withMessage('District required'),
  body('kebele').trim().isLength({ min: 1, max: 20 }).withMessage('Kebele required'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Invalid email format')
];

// Generate unique username
const generateUsername = async (firstName, lastName, role = 'registrar', attempts = 0) => {
  if (attempts >= 20) {
    throw new AppError('Unable to generate unique username', 500);
  }

  const cleanFirst = firstName.toLowerCase().replace(/[^a-z]/g, '');
  const cleanLast = lastName.toLowerCase().replace(/[^a-z]/g, '').slice(0, 3);
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  const username = `${role}.${cleanFirst}${randomNum}`;

  // Check if username exists
  const [existing] = await pool.execute(
    'SELECT id FROM users WHERE username = ?',
    [username]
  );

  if (existing.length > 0) {
    return generateUsername(firstName, lastName, role, attempts + 1);
  }

  return username;
};

// Get all registrars (Admin only)
router.get('/', [
  authenticateToken,
  requireRole(['admin']),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('search').optional().isLength({ max: 100 }).withMessage('Search term too long')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const search = req.query.search || '';
  const offset = (page - 1) * limit;

  let whereConditions = [];
  let queryParams = [];

  // Build search conditions
  if (search) {
    whereConditions.push('(CONCAT(r.first_name, " ", r.middle_name, " ", r.last_name) LIKE ? OR r.id LIKE ?)');
    queryParams.push(`%${search}%`, `%${search}%`);
  }

  const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';

  // Get total count
  const [countResult] = await pool.execute(
    `SELECT COUNT(*) as total FROM registrar_details r ${whereClause}`,
    queryParams
  );
  const total = countResult[0].total;

  // Get registrars with pagination
  const [registrars] = await pool.execute(
    `SELECT r.*, u.created_at as registration_date 
     FROM registrar_details r 
     LEFT JOIN users u ON r.user_id = u.id 
     ${whereClause}
     ORDER BY r.first_name, r.last_name 
     LIMIT ? OFFSET ?`,
    [...queryParams, limit, offset]
  );

  logger.info('Registrars retrieved', { 
    requestedBy: req.user.username, 
    count: registrars.length, 
    total, 
    filters: { search }
  });

  res.json({
    registrars,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1
    }
  });
}));

// Get registrar by ID
router.get('/:id', [
  authenticateToken,
  requireRole(['admin', 'registrar'])
], asyncHandler(async (req, res) => {
  const registrarId = req.params.id;

  // Registrars can only view their own profile unless admin
  if (req.user.role === 'registrar') {
    const [userRegistrar] = await pool.execute(
      'SELECT id FROM registrars WHERE user_id = ?',
      [req.user.id]
    );

    if (userRegistrar.length === 0 || userRegistrar[0].id != registrarId) {
      throw new AppError('You can only view your own profile', 403);
    }
  }

  const [registrars] = await pool.execute(
    'SELECT * FROM registrar_details WHERE id = ?',
    [registrarId]
  );

  if (registrars.length === 0) {
    throw new AppError('Registrar not found', 404);
  }

  res.json({ registrar: registrars[0] });
}));

// Create new registrar
router.post('/', [
  authenticateToken,
  requireRole(['admin']),
  ...registrarValidationRules
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    const {
      firstName, middleName, lastName, gender, phone,
      year, nationality, region, zone, district, kebele, email
    } = req.body;

    // Generate username
    const username = await generateUsername(firstName, lastName, 'registrar');

    // Default password
    const defaultPassword = process.env.DEFAULT_REGISTRAR_PASSWORD || 'registrar123';
    const passwordHash = await bcrypt.hash(defaultPassword, parseInt(process.env.BCRYPT_ROUNDS) || 12);

    // Create user account
    const [userResult] = await connection.execute(
      'INSERT INTO users (username, password_hash, role, email) VALUES (?, ?, ?, ?)',
      [username, passwordHash, 'registrar', email || null]
    );

    const userId = userResult.insertId;

    // Create registrar record
    const [registrarResult] = await connection.execute(
      `INSERT INTO registrars (
        user_id, first_name, middle_name, last_name, gender, phone,
        year, nationality, region, zone, district, kebele
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId, firstName, middleName, lastName, gender, phone,
        year, nationality, region, zone, district, kebele
      ]
    );

    await connection.commit();

    logger.info('Registrar created', {
      createdBy: req.user.username,
      registrarId: registrarResult.insertId,
      username,
      name: `${firstName} ${middleName} ${lastName}`
    });

    res.status(201).json({
      message: 'Registrar created successfully',
      registrar: {
        id: registrarResult.insertId,
        username,
        defaultPassword,
        name: `${firstName} ${middleName} ${lastName}`
      }
    });

  } catch (error) {
    await connection.rollback();
    
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError('Username already exists', 409);
    }
    
    throw error;
  } finally {
    connection.release();
  }
}));

// Update registrar
router.put('/:id', [
  authenticateToken,
  requireRole(['admin']),
  body('firstName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('First name invalid'),
  body('middleName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Middle name invalid'),
  body('lastName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Last name invalid'),
  body('gender').optional().isIn(['Male', 'Female', 'Other']).withMessage('Invalid gender'),
  body('phone').optional().trim().matches(/^\+?[\d\s\-\(\)]{10,20}$/).withMessage('Invalid phone'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Invalid email')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const registrarId = req.params.id;
  const updates = req.body;

  // Check if registrar exists
  const [existingRegistrar] = await pool.execute(
    'SELECT user_id FROM registrars WHERE id = ?',
    [registrarId]
  );

  if (existingRegistrar.length === 0) {
    throw new AppError('Registrar not found', 404);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    // Build dynamic update query for registrars table
    const registrarUpdateFields = [];
    const registrarUpdateValues = [];

    const registrarFields = ['firstName', 'middleName', 'lastName', 'gender', 'phone', 
                            'year', 'nationality', 'region', 'zone', 'district', 'kebele'];

    registrarFields.forEach(field => {
      if (updates[field] !== undefined) {
        const dbField = field.replace(/([A-Z])/g, '_$1').toLowerCase();
        registrarUpdateFields.push(`${dbField} = ?`);
        registrarUpdateValues.push(updates[field]);
      }
    });

    if (registrarUpdateFields.length > 0) {
      registrarUpdateValues.push(registrarId);
      await connection.execute(
        `UPDATE registrars SET ${registrarUpdateFields.join(', ')}, updated_at = NOW() WHERE id = ?`,
        registrarUpdateValues
      );
    }

    // Update email in users table if provided
    if (updates.email !== undefined) {
      await connection.execute(
        'UPDATE users SET email = ?, updated_at = NOW() WHERE id = ?',
        [updates.email || null, existingRegistrar[0].user_id]
      );
    }

    await connection.commit();

    logger.info('Registrar updated', {
      updatedBy: req.user.username,
      registrarId,
      updatedFields: Object.keys(updates)
    });

    res.json({ 
      message: 'Registrar updated successfully',
      updatedFields: Object.keys(updates)
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

// Delete registrar
router.delete('/:id', [
  authenticateToken,
  requireRole(['admin'])
], asyncHandler(async (req, res) => {
  const registrarId = req.params.id;

  // Check if registrar exists
  const [existingRegistrar] = await pool.execute(
    'SELECT user_id, first_name, last_name FROM registrars WHERE id = ?',
    [registrarId]
  );

  if (existingRegistrar.length === 0) {
    throw new AppError('Registrar not found', 404);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    // Delete registrar (cascade will handle related records)
    await connection.execute('DELETE FROM registrars WHERE id = ?', [registrarId]);
    
    // Delete user account
    await connection.execute('DELETE FROM users WHERE id = ?', [existingRegistrar[0].user_id]);

    await connection.commit();

    logger.warn('Registrar deleted', {
      deletedBy: req.user.username,
      registrarId,
      registrarName: `${existingRegistrar[0].first_name} ${existingRegistrar[0].last_name}`
    });

    res.json({ 
      message: 'Registrar deleted successfully',
      deletedRegistrar: {
        id: registrarId,
        name: `${existingRegistrar[0].first_name} ${existingRegistrar[0].last_name}`
      }
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

// Get pending registrations (Registrar/Admin only)
router.get('/pending/registrations', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  query('type').optional().isIn(['student', 'teacher', 'registrar']).withMessage('Invalid type'),
  query('status').optional().isIn(['pending', 'approved', 'rejected']).withMessage('Invalid status')
], asyncHandler(async (req, res) => {
  const { type, status = 'pending' } = req.query;

  let whereConditions = ['status = ?'];
  let queryParams = [status];

  if (type) {
    whereConditions.push('type = ?');
    queryParams.push(type);
  }

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  const [registrations] = await pool.execute(
    `SELECT * FROM pending_registrations ${whereClause} ORDER BY created_at DESC`,
    queryParams
  );

  res.json({ registrations });
}));

// Process pending registration
router.post('/pending/registrations/:id/process', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  body('action').isIn(['approve', 'reject']).withMessage('Action must be approve or reject'),
  body('reason').optional().isLength({ max: 500 }).withMessage('Reason too long')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const registrationId = req.params.id;
  const { action, reason } = req.body;

  // Get pending registration
  const [registrations] = await pool.execute(
    'SELECT * FROM pending_registrations WHERE id = ? AND status = ?',
    [registrationId, 'pending']
  );

  if (registrations.length === 0) {
    throw new AppError('Pending registration not found', 404);
  }

  const registration = registrations[0];
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    if (action === 'approve') {
      // Process the registration based on type
      const data = JSON.parse(registration.data);
      
      switch (registration.type) {
        case 'student':
          // Create student account (similar to POST /students)
          // Implementation would go here
          break;
        case 'teacher':
          // Create teacher account (similar to POST /teachers)
          // Implementation would go here
          break;
        case 'registrar':
          // Create registrar account (similar to POST /registrars)
          // Implementation would go here
          break;
      }
    }

    // Update registration status
    await connection.execute(
      'UPDATE pending_registrations SET status = ?, processed_at = NOW(), processed_by = ? WHERE id = ?',
      [action === 'approve' ? 'approved' : 'rejected', req.user.id, registrationId]
    );

    await connection.commit();

    logger.info('Registration processed', {
      processedBy: req.user.username,
      registrationId,
      action,
      type: registration.type,
      reason
    });

    res.json({
      message: `Registration ${action}d successfully`,
      registration: {
        id: registrationId,
        type: registration.type,
        action,
        reason
      }
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

module.exports = router;