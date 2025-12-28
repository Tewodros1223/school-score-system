const express = require('express');
const { body, validationResult, query } = require('express-validator');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const router = express.Router();

// Validation rules for teacher data
const teacherValidationRules = [
  body('firstName').trim().isLength({ min: 1, max: 50 }).withMessage('First name is required (max 50 chars)'),
  body('middleName').trim().isLength({ min: 1, max: 50 }).withMessage('Middle name is required (max 50 chars)'),
  body('lastName').trim().isLength({ min: 1, max: 50 }).withMessage('Last name is required (max 50 chars)'),
  body('gender').isIn(['Male', 'Female', 'Other']).withMessage('Invalid gender'),
  body('phone').trim().matches(/^\+?[\d\s\-\(\)]{10,20}$/).withMessage('Valid phone number required'),
  body('subjectSpecialty').trim().isLength({ min: 1, max: 50 }).withMessage('Subject specialty required'),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('Valid year required'),
  body('nationality').trim().isLength({ min: 1, max: 50 }).withMessage('Nationality required'),
  body('region').trim().isLength({ min: 1, max: 50 }).withMessage('Region required'),
  body('zone').trim().isLength({ min: 1, max: 50 }).withMessage('Zone required'),
  body('district').trim().isLength({ min: 1, max: 50 }).withMessage('District required'),
  body('kebele').trim().isLength({ min: 1, max: 20 }).withMessage('Kebele required'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Invalid email format')
];

// Generate unique username
const generateUsername = async (firstName, lastName, role = 'teacher', attempts = 0) => {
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

// Get all teachers (Admin/Registrar only)
router.get('/', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('search').optional().isLength({ max: 100 }).withMessage('Search term too long'),
  query('subject').optional().isLength({ max: 50 }).withMessage('Invalid subject')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const search = req.query.search || '';
  const subject = req.query.subject;
  const offset = (page - 1) * limit;

  let whereConditions = [];
  let queryParams = [];

  // Build search conditions
  if (search) {
    whereConditions.push('(CONCAT(t.first_name, " ", t.middle_name, " ", t.last_name) LIKE ? OR t.id LIKE ?)');
    queryParams.push(`%${search}%`, `%${search}%`);
  }

  if (subject) {
    whereConditions.push('t.subject_specialty = ?');
    queryParams.push(subject);
  }

  const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';

  // Get total count
  const [countResult] = await pool.execute(
    `SELECT COUNT(*) as total FROM teacher_details t ${whereClause}`,
    queryParams
  );
  const total = countResult[0].total;

  // Get teachers with pagination
  const [teachers] = await pool.execute(
    `SELECT t.*, u.created_at as registration_date 
     FROM teacher_details t 
     LEFT JOIN users u ON t.user_id = u.id 
     ${whereClause}
     ORDER BY t.first_name, t.last_name 
     LIMIT ? OFFSET ?`,
    [...queryParams, limit, offset]
  );

  logger.info('Teachers retrieved', { 
    requestedBy: req.user.username, 
    count: teachers.length, 
    total, 
    filters: { search, subject }
  });

  res.json({
    teachers,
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

// Get teacher by ID
router.get('/:id', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher'])
], asyncHandler(async (req, res) => {
  const teacherId = req.params.id;

  // Teachers can only view their own profile unless admin/registrar
  if (req.user.role === 'teacher') {
    const [userTeacher] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );

    if (userTeacher.length === 0 || userTeacher[0].id != teacherId) {
      throw new AppError('You can only view your own profile', 403);
    }
  }

  const [teachers] = await pool.execute(
    'SELECT * FROM teacher_details WHERE id = ?',
    [teacherId]
  );

  if (teachers.length === 0) {
    throw new AppError('Teacher not found', 404);
  }

  // Get teacher assignments
  const [assignments] = await pool.execute(
    'SELECT * FROM teacher_assignments WHERE teacher_id = ? AND academic_year = YEAR(NOW())',
    [teacherId]
  );

  res.json({ 
    teacher: teachers[0],
    assignments
  });
}));

// Create new teacher
router.post('/', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  ...teacherValidationRules
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    const {
      firstName, middleName, lastName, gender, phone, subjectSpecialty,
      year, nationality, region, zone, district, kebele, email
    } = req.body;

    // Generate username
    const username = await generateUsername(firstName, lastName, 'teacher');

    // Default password
    const defaultPassword = process.env.DEFAULT_TEACHER_PASSWORD || 'teacher123';
    const passwordHash = await bcrypt.hash(defaultPassword, parseInt(process.env.BCRYPT_ROUNDS) || 12);

    // Create user account
    const [userResult] = await connection.execute(
      'INSERT INTO users (username, password_hash, role, email) VALUES (?, ?, ?, ?)',
      [username, passwordHash, 'teacher', email || null]
    );

    const userId = userResult.insertId;

    // Create teacher record
    const [teacherResult] = await connection.execute(
      `INSERT INTO teachers (
        user_id, first_name, middle_name, last_name, gender, phone, subject_specialty,
        year, nationality, region, zone, district, kebele
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId, firstName, middleName, lastName, gender, phone, subjectSpecialty,
        year, nationality, region, zone, district, kebele
      ]
    );

    await connection.commit();

    logger.info('Teacher created', {
      createdBy: req.user.username,
      teacherId: teacherResult.insertId,
      username,
      name: `${firstName} ${middleName} ${lastName}`,
      subject: subjectSpecialty
    });

    res.status(201).json({
      message: 'Teacher created successfully',
      teacher: {
        id: teacherResult.insertId,
        username,
        defaultPassword,
        name: `${firstName} ${middleName} ${lastName}`,
        subject: subjectSpecialty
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

// Update teacher
router.put('/:id', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  body('firstName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('First name invalid'),
  body('middleName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Middle name invalid'),
  body('lastName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Last name invalid'),
  body('gender').optional().isIn(['Male', 'Female', 'Other']).withMessage('Invalid gender'),
  body('phone').optional().trim().matches(/^\+?[\d\s\-\(\)]{10,20}$/).withMessage('Invalid phone'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Invalid email'),
  body('subjectSpecialty').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Invalid subject')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const teacherId = req.params.id;
  const updates = req.body;

  // Check if teacher exists
  const [existingTeacher] = await pool.execute(
    'SELECT user_id FROM teachers WHERE id = ?',
    [teacherId]
  );

  if (existingTeacher.length === 0) {
    throw new AppError('Teacher not found', 404);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    // Build dynamic update query for teachers table
    const teacherUpdateFields = [];
    const teacherUpdateValues = [];

    const teacherFields = ['firstName', 'middleName', 'lastName', 'gender', 'phone', 
                          'subjectSpecialty', 'year', 'nationality', 'region', 'zone', 'district', 'kebele'];

    teacherFields.forEach(field => {
      if (updates[field] !== undefined) {
        const dbField = field.replace(/([A-Z])/g, '_$1').toLowerCase();
        teacherUpdateFields.push(`${dbField} = ?`);
        teacherUpdateValues.push(updates[field]);
      }
    });

    if (teacherUpdateFields.length > 0) {
      teacherUpdateValues.push(teacherId);
      await connection.execute(
        `UPDATE teachers SET ${teacherUpdateFields.join(', ')}, updated_at = NOW() WHERE id = ?`,
        teacherUpdateValues
      );
    }

    // Update email in users table if provided
    if (updates.email !== undefined) {
      await connection.execute(
        'UPDATE users SET email = ?, updated_at = NOW() WHERE id = ?',
        [updates.email || null, existingTeacher[0].user_id]
      );
    }

    await connection.commit();

    logger.info('Teacher updated', {
      updatedBy: req.user.username,
      teacherId,
      updatedFields: Object.keys(updates)
    });

    res.json({ 
      message: 'Teacher updated successfully',
      updatedFields: Object.keys(updates)
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

// Delete teacher
router.delete('/:id', [
  authenticateToken,
  requireRole(['admin', 'registrar'])
], asyncHandler(async (req, res) => {
  const teacherId = req.params.id;

  // Check if teacher exists
  const [existingTeacher] = await pool.execute(
    'SELECT user_id, first_name, last_name FROM teachers WHERE id = ?',
    [teacherId]
  );

  if (existingTeacher.length === 0) {
    throw new AppError('Teacher not found', 404);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    // Delete teacher (cascade will handle related records)
    await connection.execute('DELETE FROM teachers WHERE id = ?', [teacherId]);
    
    // Delete user account
    await connection.execute('DELETE FROM users WHERE id = ?', [existingTeacher[0].user_id]);

    await connection.commit();

    logger.warn('Teacher deleted', {
      deletedBy: req.user.username,
      teacherId,
      teacherName: `${existingTeacher[0].first_name} ${existingTeacher[0].last_name}`
    });

    res.json({ 
      message: 'Teacher deleted successfully',
      deletedTeacher: {
        id: teacherId,
        name: `${existingTeacher[0].first_name} ${existingTeacher[0].last_name}`
      }
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

// Get teacher assignments
router.get('/:id/assignments', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher'])
], asyncHandler(async (req, res) => {
  const teacherId = req.params.id;

  // Teachers can only view their own assignments unless admin/registrar
  if (req.user.role === 'teacher') {
    const [userTeacher] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );

    if (userTeacher.length === 0 || userTeacher[0].id != teacherId) {
      throw new AppError('You can only view your own assignments', 403);
    }
  }

  const [assignments] = await pool.execute(`
    SELECT 
      ta.*,
      COUNT(s.id) as student_count
    FROM teacher_assignments ta
    LEFT JOIN students s ON ta.grade = s.grade AND ta.section = s.section 
      AND (ta.stream IS NULL OR ta.stream = s.stream OR s.stream IS NULL)
    WHERE ta.teacher_id = ? AND ta.academic_year = YEAR(NOW())
    GROUP BY ta.id
    ORDER BY ta.grade, ta.section, ta.subject
  `, [teacherId]);

  res.json({ assignments });
}));

// Assign teacher to grade/section/subject
router.post('/:id/assignments', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  body('grade').isInt({ min: 9, max: 12 }).withMessage('Grade must be between 9 and 12'),
  body('section').trim().isLength({ min: 1, max: 10 }).withMessage('Section required'),
  body('subject').trim().isLength({ min: 1, max: 50 }).withMessage('Subject required'),
  body('stream').optional().isIn(['Natural Science', 'Social Science']).withMessage('Invalid stream'),
  body('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const teacherId = req.params.id;
  const { grade, section, subject, stream, academicYear } = req.body;
  const year = academicYear || new Date().getFullYear();

  // Check if teacher exists
  const [teacher] = await pool.execute(
    'SELECT id FROM teachers WHERE id = ?',
    [teacherId]
  );

  if (teacher.length === 0) {
    throw new AppError('Teacher not found', 404);
  }

  try {
    await pool.execute(
      'INSERT INTO teacher_assignments (teacher_id, grade, section, subject, stream, academic_year) VALUES (?, ?, ?, ?, ?, ?)',
      [teacherId, grade, section, subject, stream || null, year]
    );

    logger.info('Teacher assignment created', {
      createdBy: req.user.username,
      teacherId,
      assignment: { grade, section, subject, stream, year }
    });

    res.status(201).json({
      message: 'Teacher assignment created successfully',
      assignment: { grade, section, subject, stream, academicYear: year }
    });

  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError('Teacher is already assigned to this grade/section/subject', 409);
    }
    throw error;
  }
}));

// Remove teacher assignment
router.delete('/:id/assignments/:assignmentId', [
  authenticateToken,
  requireRole(['admin', 'registrar'])
], asyncHandler(async (req, res) => {
  const { id: teacherId, assignmentId } = req.params;

  const [result] = await pool.execute(
    'DELETE FROM teacher_assignments WHERE id = ? AND teacher_id = ?',
    [assignmentId, teacherId]
  );

  if (result.affectedRows === 0) {
    throw new AppError('Assignment not found', 404);
  }

  logger.info('Teacher assignment removed', {
    removedBy: req.user.username,
    teacherId,
    assignmentId
  });

  res.json({ message: 'Assignment removed successfully' });
}));

module.exports = router;