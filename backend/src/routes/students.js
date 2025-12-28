const express = require('express');
const { body, validationResult, query } = require('express-validator');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const router = express.Router();

// Validation rules for student data
const studentValidationRules = [
  body('firstName').trim().isLength({ min: 1, max: 50 }).withMessage('First name is required (max 50 chars)'),
  body('middleName').trim().isLength({ min: 1, max: 50 }).withMessage('Middle name is required (max 50 chars)'),
  body('lastName').trim().isLength({ min: 1, max: 50 }).withMessage('Last name is required (max 50 chars)'),
  body('grade').isInt({ min: 9, max: 12 }).withMessage('Grade must be between 9 and 12'),
  body('section').trim().isLength({ min: 1, max: 10 }).withMessage('Section is required'),
  body('gender').isIn(['Male', 'Female', 'Other']).withMessage('Invalid gender'),
  body('phone').trim().matches(/^\+?[\d\s\-\(\)]{10,20}$/).withMessage('Valid phone number required'),
  body('emergencyName').trim().isLength({ min: 1, max: 100 }).withMessage('Emergency contact name required'),
  body('emergencyPhone').trim().matches(/^\+?[\d\s\-\(\)]{10,20}$/).withMessage('Emergency phone required'),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('Valid year required'),
  body('nationality').trim().isLength({ min: 1, max: 50 }).withMessage('Nationality required'),
  body('region').trim().isLength({ min: 1, max: 50 }).withMessage('Region required'),
  body('zone').trim().isLength({ min: 1, max: 50 }).withMessage('Zone required'),
  body('district').trim().isLength({ min: 1, max: 50 }).withMessage('District required'),
  body('kebele').trim().isLength({ min: 1, max: 20 }).withMessage('Kebele required'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Invalid email format'),
  body('stream').optional().isIn(['Natural Science', 'Social Science']).withMessage('Invalid stream')
];

// Generate unique username
const generateUsername = async (firstName, lastName, role = 'student', attempts = 0) => {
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

// Get all students (Admin/Registrar only)
router.get('/', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('search').optional().isLength({ max: 100 }).withMessage('Search term too long'),
  query('grade').optional().isInt({ min: 9, max: 12 }).withMessage('Invalid grade'),
  query('section').optional().isLength({ max: 10 }).withMessage('Invalid section'),
  query('stream').optional().isIn(['Natural Science', 'Social Science']).withMessage('Invalid stream')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const search = req.query.search || '';
  const grade = req.query.grade;
  const section = req.query.section;
  const stream = req.query.stream;
  const offset = (page - 1) * limit;

  let whereConditions = [];
  let queryParams = [];

  // Build search conditions
  if (search) {
    whereConditions.push('(CONCAT(s.first_name, " ", s.middle_name, " ", s.last_name) LIKE ? OR s.id LIKE ?)');
    queryParams.push(`%${search}%`, `%${search}%`);
  }

  if (grade) {
    whereConditions.push('s.grade = ?');
    queryParams.push(grade);
  }

  if (section) {
    whereConditions.push('s.section = ?');
    queryParams.push(section);
  }

  if (stream) {
    whereConditions.push('s.stream = ?');
    queryParams.push(stream);
  }

  const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';

  // Get total count
  const [countResult] = await pool.execute(
    `SELECT COUNT(*) as total FROM student_details s ${whereClause}`,
    queryParams
  );
  const total = countResult[0].total;

  // Get students with pagination
  const [students] = await pool.execute(
    `SELECT s.*, u.created_at as registration_date 
     FROM student_details s 
     LEFT JOIN users u ON s.user_id = u.id 
     ${whereClause}
     ORDER BY s.first_name, s.last_name 
     LIMIT ? OFFSET ?`,
    [...queryParams, limit, offset]
  );

  logger.info('Students retrieved', { 
    requestedBy: req.user.username, 
    count: students.length, 
    total, 
    filters: { search, grade, section, stream }
  });

  res.json({
    students,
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

// Get student by ID
router.get('/:id', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher'])
], asyncHandler(async (req, res) => {
  const studentId = req.params.id;

  const [students] = await pool.execute(
    'SELECT * FROM student_details WHERE id = ?',
    [studentId]
  );

  if (students.length === 0) {
    throw new AppError('Student not found', 404);
  }

  // If teacher, verify they can access this student
  if (req.user.role === 'teacher') {
    const student = students[0];
    const [assignments] = await pool.execute(`
      SELECT COUNT(*) as count FROM teacher_assignments ta
      JOIN teachers t ON ta.teacher_id = t.id
      WHERE t.user_id = ? AND ta.grade = ? AND ta.section = ?
        AND (ta.stream IS NULL OR ta.stream = ? OR ? IS NULL)
        AND ta.academic_year = YEAR(NOW())
    `, [req.user.id, student.grade, student.section, student.stream, student.stream]);

    if (assignments[0].count === 0) {
      throw new AppError('You are not authorized to view this student', 403);
    }
  }

  res.json({ student: students[0] });
}));

// Create new student
router.post('/', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  ...studentValidationRules
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    const {
      firstName, middleName, lastName, grade, section, stream,
      gender, phone, emergencyName, emergencyPhone, year,
      nationality, region, zone, district, kebele, email
    } = req.body;

    // Validate stream requirement for grades 11-12
    if ((grade === 11 || grade === 12) && !stream) {
      throw new AppError('Stream is required for grades 11 and 12', 400);
    }

    // Generate username
    const username = await generateUsername(firstName, lastName, 'student');

    // Default password
    const defaultPassword = process.env.DEFAULT_STUDENT_PASSWORD || 'student123';
    const passwordHash = await bcrypt.hash(defaultPassword, parseInt(process.env.BCRYPT_ROUNDS) || 12);

    // Create user account
    const [userResult] = await connection.execute(
      'INSERT INTO users (username, password_hash, role, email) VALUES (?, ?, ?, ?)',
      [username, passwordHash, 'student', email || null]
    );

    const userId = userResult.insertId;

    // Create student record
    const [studentResult] = await connection.execute(
      `INSERT INTO students (
        user_id, first_name, middle_name, last_name, grade, section, stream,
        gender, phone, emergency_name, emergency_phone, year,
        nationality, region, zone, district, kebele
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId, firstName, middleName, lastName, grade, section, stream || null,
        gender, phone, emergencyName, emergencyPhone, year,
        nationality, region, zone, district, kebele
      ]
    );

    await connection.commit();

    logger.info('Student created', {
      createdBy: req.user.username,
      studentId: studentResult.insertId,
      username,
      name: `${firstName} ${middleName} ${lastName}`,
      grade,
      section
    });

    res.status(201).json({
      message: 'Student created successfully',
      student: {
        id: studentResult.insertId,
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

// Update student
router.put('/:id', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  body('firstName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('First name invalid'),
  body('middleName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Middle name invalid'),
  body('lastName').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Last name invalid'),
  body('grade').optional().isInt({ min: 9, max: 12 }).withMessage('Grade must be between 9 and 12'),
  body('section').optional().trim().isLength({ min: 1, max: 10 }).withMessage('Section invalid'),
  body('gender').optional().isIn(['Male', 'Female', 'Other']).withMessage('Invalid gender'),
  body('phone').optional().trim().matches(/^\+?[\d\s\-\(\)]{10,20}$/).withMessage('Invalid phone'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Invalid email'),
  body('stream').optional().isIn(['Natural Science', 'Social Science']).withMessage('Invalid stream')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const studentId = req.params.id;
  const updates = req.body;

  // Check if student exists
  const [existingStudent] = await pool.execute(
    'SELECT user_id, grade FROM students WHERE id = ?',
    [studentId]
  );

  if (existingStudent.length === 0) {
    throw new AppError('Student not found', 404);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    // Validate stream requirement if grade is being updated
    if (updates.grade && (updates.grade === 11 || updates.grade === 12)) {
      const currentStream = updates.stream || existingStudent[0].stream;
      if (!currentStream) {
        throw new AppError('Stream is required for grades 11 and 12', 400);
      }
    }

    // Build dynamic update query for students table
    const studentUpdateFields = [];
    const studentUpdateValues = [];

    const studentFields = ['firstName', 'middleName', 'lastName', 'grade', 'section', 'stream', 
                          'gender', 'phone', 'emergencyName', 'emergencyPhone', 'year',
                          'nationality', 'region', 'zone', 'district', 'kebele'];

    studentFields.forEach(field => {
      if (updates[field] !== undefined) {
        const dbField = field.replace(/([A-Z])/g, '_$1').toLowerCase();
        studentUpdateFields.push(`${dbField} = ?`);
        studentUpdateValues.push(updates[field]);
      }
    });

    if (studentUpdateFields.length > 0) {
      studentUpdateValues.push(studentId);
      await connection.execute(
        `UPDATE students SET ${studentUpdateFields.join(', ')}, updated_at = NOW() WHERE id = ?`,
        studentUpdateValues
      );
    }

    // Update email in users table if provided
    if (updates.email !== undefined) {
      await connection.execute(
        'UPDATE users SET email = ?, updated_at = NOW() WHERE id = ?',
        [updates.email || null, existingStudent[0].user_id]
      );
    }

    await connection.commit();

    logger.info('Student updated', {
      updatedBy: req.user.username,
      studentId,
      updatedFields: Object.keys(updates)
    });

    res.json({ 
      message: 'Student updated successfully',
      updatedFields: Object.keys(updates)
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

// Delete student
router.delete('/:id', [
  authenticateToken,
  requireRole(['admin', 'registrar'])
], asyncHandler(async (req, res) => {
  const studentId = req.params.id;

  // Check if student exists
  const [existingStudent] = await pool.execute(
    'SELECT user_id, first_name, last_name FROM students WHERE id = ?',
    [studentId]
  );

  if (existingStudent.length === 0) {
    throw new AppError('Student not found', 404);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    // Delete student (cascade will handle related records)
    await connection.execute('DELETE FROM students WHERE id = ?', [studentId]);
    
    // Delete user account
    await connection.execute('DELETE FROM users WHERE id = ?', [existingStudent[0].user_id]);

    await connection.commit();

    logger.warn('Student deleted', {
      deletedBy: req.user.username,
      studentId,
      studentName: `${existingStudent[0].first_name} ${existingStudent[0].last_name}`
    });

    res.json({ 
      message: 'Student deleted successfully',
      deletedStudent: {
        id: studentId,
        name: `${existingStudent[0].first_name} ${existingStudent[0].last_name}`
      }
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

// Get student's scores (for the student themselves)
router.get('/:id/scores', [
  authenticateToken
], asyncHandler(async (req, res) => {
  const studentId = req.params.id;

  // Students can only view their own scores
  if (req.user.role === 'student') {
    const [userStudent] = await pool.execute(
      'SELECT id FROM students WHERE user_id = ?',
      [req.user.id]
    );

    if (userStudent.length === 0 || userStudent[0].id != studentId) {
      throw new AppError('You can only view your own scores', 403);
    }
  } else if (!['admin', 'registrar', 'teacher'].includes(req.user.role)) {
    throw new AppError('Insufficient permissions', 403);
  }

  const [scores] = await pool.execute(`
    SELECT 
      s.*,
      CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
      t.subject_specialty
    FROM scores s
    LEFT JOIN teachers t ON s.teacher_id = t.id
    WHERE s.student_id = ?
    ORDER BY s.academic_year DESC, s.term, s.subject, s.exam_type
  `, [studentId]);

  res.json({ scores });
}));

// Bulk operations
router.post('/bulk-delete', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  body('studentIds').isArray({ min: 1 }).withMessage('Student IDs array required'),
  body('studentIds.*').isInt({ min: 1 }).withMessage('Invalid student ID')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const { studentIds } = req.body;

  if (studentIds.length > 50) {
    throw new AppError('Cannot delete more than 50 students at once', 400);
  }

  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    // Get student details for logging
    const [students] = await connection.execute(
      `SELECT id, user_id, first_name, last_name FROM students WHERE id IN (${studentIds.map(() => '?').join(',')})`,
      studentIds
    );

    if (students.length === 0) {
      throw new AppError('No students found with provided IDs', 404);
    }

    // Delete students and their user accounts
    for (const student of students) {
      await connection.execute('DELETE FROM students WHERE id = ?', [student.id]);
      await connection.execute('DELETE FROM users WHERE id = ?', [student.user_id]);
    }

    await connection.commit();

    logger.warn('Bulk student deletion', {
      deletedBy: req.user.username,
      count: students.length,
      studentIds: students.map(s => s.id),
      studentNames: students.map(s => `${s.first_name} ${s.last_name}`)
    });

    res.json({
      message: `Successfully deleted ${students.length} students`,
      deletedCount: students.length,
      deletedStudents: students.map(s => ({
        id: s.id,
        name: `${s.first_name} ${s.last_name}`
      }))
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

module.exports = router;