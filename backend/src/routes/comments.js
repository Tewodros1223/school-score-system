const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const router = express.Router();

// Validation rules for comment data
const commentValidationRules = [
  body('teacherId').isInt({ min: 1 }).withMessage('Valid teacher ID required'),
  body('comment').trim().isLength({ min: 1, max: 1000 }).withMessage('Comment is required (max 1000 chars)')
];

const responseValidationRules = [
  body('response').trim().isLength({ min: 1, max: 1000 }).withMessage('Response is required (max 1000 chars)')
];

// Get comments with filtering
router.get('/', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher']),
  query('studentId').optional().isInt({ min: 1 }).withMessage('Invalid student ID'),
  query('teacherId').optional().isInt({ min: 1 }).withMessage('Invalid teacher ID'),
  query('status').optional().isIn(['Pending', 'Responded']).withMessage('Invalid status'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    studentId, teacherId, status,
    page = 1, limit = 20
  } = req.query;

  const offset = (parseInt(page) - 1) * parseInt(limit);

  // Build WHERE conditions
  let whereConditions = [];
  let queryParams = [];

  // Role-based filtering
  if (req.user.role === 'teacher') {
    // Teachers can only see comments directed to them
    const [teacherRecord] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );
    
    if (teacherRecord.length === 0) {
      throw new AppError('Teacher record not found', 404);
    }
    
    whereConditions.push('c.teacher_id = ?');
    queryParams.push(teacherRecord[0].id);
  }

  // Apply filters
  if (studentId) {
    whereConditions.push('c.student_id = ?');
    queryParams.push(studentId);
  }

  if (teacherId && req.user.role !== 'teacher') {
    whereConditions.push('c.teacher_id = ?');
    queryParams.push(teacherId);
  }

  if (status) {
    whereConditions.push('c.status = ?');
    queryParams.push(status);
  }

  const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';

  // Get total count
  const [countResult] = await pool.execute(
    `SELECT COUNT(*) as total FROM comments c ${whereClause}`,
    queryParams
  );
  const total = countResult[0].total;

  // Get comments with student and teacher info
  const [comments] = await pool.execute(`
    SELECT 
      c.*,
      CONCAT(s.first_name, ' ', s.middle_name, ' ', s.last_name) as student_name,
      s.grade as student_grade,
      s.section as student_section,
      CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
      t.subject_specialty,
      CONCAT(rt.first_name, ' ', rt.last_name) as responded_by_name
    FROM comments c
    LEFT JOIN students s ON c.student_id = s.id
    LEFT JOIN teachers t ON c.teacher_id = t.id
    LEFT JOIN teachers rt ON c.responded_by = rt.id
    ${whereClause}
    ORDER BY c.created_at DESC
    LIMIT ? OFFSET ?
  `, [...queryParams, parseInt(limit), offset]);

  logger.info('Comments retrieved', {
    requestedBy: req.user.username,
    count: comments.length,
    total,
    filters: { studentId, teacherId, status }
  });

  res.json({
    comments,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
      hasNext: parseInt(page) < Math.ceil(total / parseInt(limit)),
      hasPrev: parseInt(page) > 1
    }
  });
}));

// Get student's own comments
router.get('/my-comments', [
  authenticateToken,
  requireRole(['student']),
  query('teacherId').optional().isInt({ min: 1 }).withMessage('Invalid teacher ID'),
  query('status').optional().isIn(['Pending', 'Responded']).withMessage('Invalid status')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  // Get student record
  const [studentRecord] = await pool.execute(
    'SELECT id FROM students WHERE user_id = ?',
    [req.user.id]
  );

  if (studentRecord.length === 0) {
    throw new AppError('Student record not found', 404);
  }

  const studentId = studentRecord[0].id;
  const { teacherId, status } = req.query;

  let whereConditions = ['c.student_id = ?'];
  let queryParams = [studentId];

  if (teacherId) {
    whereConditions.push('c.teacher_id = ?');
    queryParams.push(teacherId);
  }

  if (status) {
    whereConditions.push('c.status = ?');
    queryParams.push(status);
  }

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  const [comments] = await pool.execute(`
    SELECT 
      c.*,
      CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
      t.subject_specialty,
      CONCAT(rt.first_name, ' ', rt.last_name) as responded_by_name
    FROM comments c
    LEFT JOIN teachers t ON c.teacher_id = t.id
    LEFT JOIN teachers rt ON c.responded_by = rt.id
    ${whereClause}
    ORDER BY c.created_at DESC
  `, queryParams);

  res.json({ comments });
}));

// Create comment (Student only)
router.post('/', [
  authenticateToken,
  requireRole(['student']),
  ...commentValidationRules
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  // Get student record
  const [studentRecord] = await pool.execute(
    'SELECT id, grade, section FROM students WHERE user_id = ?',
    [req.user.id]
  );

  if (studentRecord.length === 0) {
    throw new AppError('Student record not found', 404);
  }

  const studentId = studentRecord[0].id;
  const { teacherId, comment } = req.body;

  // Verify teacher exists and can receive comments from this student
  const [teacher] = await pool.execute(
    'SELECT id FROM teachers WHERE id = ?',
    [teacherId]
  );

  if (teacher.length === 0) {
    throw new AppError('Teacher not found', 404);
  }

  // Check if teacher is assigned to student's class (optional validation)
  const [assignment] = await pool.execute(`
    SELECT COUNT(*) as count FROM teacher_assignments ta
    WHERE ta.teacher_id = ? AND ta.grade = ? AND ta.section = ?
      AND ta.academic_year = YEAR(NOW())
  `, [teacherId, studentRecord[0].grade, studentRecord[0].section]);

  if (assignment[0].count === 0) {
    logger.warn('Student commenting to unassigned teacher', {
      studentId,
      teacherId,
      studentGrade: studentRecord[0].grade,
      studentSection: studentRecord[0].section
    });
  }

  // Create comment
  const [result] = await pool.execute(
    'INSERT INTO comments (student_id, teacher_id, comment) VALUES (?, ?, ?)',
    [studentId, teacherId, comment]
  );

  logger.info('Comment created', {
    createdBy: req.user.username,
    commentId: result.insertId,
    studentId,
    teacherId,
    commentLength: comment.length
  });

  res.status(201).json({
    message: 'Comment sent successfully',
    comment: {
      id: result.insertId,
      studentId,
      teacherId,
      comment,
      status: 'Pending',
      created_at: new Date().toISOString()
    }
  });
}));

// Respond to comment (Teacher only)
router.post('/:id/respond', [
  authenticateToken,
  requireRole(['teacher']),
  ...responseValidationRules
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const commentId = req.params.id;
  const { response } = req.body;

  // Get teacher record
  const [teacherRecord] = await pool.execute(
    'SELECT id FROM teachers WHERE user_id = ?',
    [req.user.id]
  );

  if (teacherRecord.length === 0) {
    throw new AppError('Teacher record not found', 404);
  }

  const teacherId = teacherRecord[0].id;

  // Get comment and verify it's directed to this teacher
  const [comment] = await pool.execute(
    'SELECT * FROM comments WHERE id = ? AND teacher_id = ?',
    [commentId, teacherId]
  );

  if (comment.length === 0) {
    throw new AppError('Comment not found or not directed to you', 404);
  }

  if (comment[0].status === 'Responded') {
    throw new AppError('Comment has already been responded to', 400);
  }

  // Update comment with response
  await pool.execute(
    'UPDATE comments SET response = ?, status = ?, responded_by = ?, response_date = NOW() WHERE id = ?',
    [response, 'Responded', teacherId, commentId]
  );

  logger.info('Comment responded', {
    respondedBy: req.user.username,
    commentId,
    teacherId,
    studentId: comment[0].student_id,
    responseLength: response.length
  });

  res.json({
    message: 'Response sent successfully',
    response: {
      commentId,
      response,
      respondedBy: teacherId,
      responseDate: new Date().toISOString()
    }
  });
}));

// Update comment (Student can only update their own pending comments)
router.put('/:id', [
  authenticateToken,
  requireRole(['student']),
  body('comment').trim().isLength({ min: 1, max: 1000 }).withMessage('Comment is required (max 1000 chars)')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const commentId = req.params.id;
  const { comment } = req.body;

  // Get student record
  const [studentRecord] = await pool.execute(
    'SELECT id FROM students WHERE user_id = ?',
    [req.user.id]
  );

  if (studentRecord.length === 0) {
    throw new AppError('Student record not found', 404);
  }

  const studentId = studentRecord[0].id;

  // Get comment and verify ownership and status
  const [existingComment] = await pool.execute(
    'SELECT * FROM comments WHERE id = ? AND student_id = ?',
    [commentId, studentId]
  );

  if (existingComment.length === 0) {
    throw new AppError('Comment not found or not yours', 404);
  }

  if (existingComment[0].status === 'Responded') {
    throw new AppError('Cannot update a comment that has been responded to', 400);
  }

  // Update comment
  await pool.execute(
    'UPDATE comments SET comment = ?, updated_at = NOW() WHERE id = ?',
    [comment, commentId]
  );

  logger.info('Comment updated', {
    updatedBy: req.user.username,
    commentId,
    studentId,
    oldCommentLength: existingComment[0].comment.length,
    newCommentLength: comment.length
  });

  res.json({
    message: 'Comment updated successfully',
    comment: {
      id: commentId,
      comment,
      updated_at: new Date().toISOString()
    }
  });
}));

// Delete comment
router.delete('/:id', [
  authenticateToken,
  requireRole(['student', 'admin', 'registrar'])
], asyncHandler(async (req, res) => {
  const commentId = req.params.id;

  let whereCondition = 'id = ?';
  let queryParams = [commentId];

  // Students can only delete their own pending comments
  if (req.user.role === 'student') {
    const [studentRecord] = await pool.execute(
      'SELECT id FROM students WHERE user_id = ?',
      [req.user.id]
    );

    if (studentRecord.length === 0) {
      throw new AppError('Student record not found', 404);
    }

    whereCondition = 'id = ? AND student_id = ? AND status = ?';
    queryParams = [commentId, studentRecord[0].id, 'Pending'];
  }

  // Get comment before deletion
  const [existingComment] = await pool.execute(
    `SELECT * FROM comments WHERE ${whereCondition}`,
    queryParams
  );

  if (existingComment.length === 0) {
    if (req.user.role === 'student') {
      throw new AppError('Comment not found, not yours, or already responded to', 404);
    } else {
      throw new AppError('Comment not found', 404);
    }
  }

  // Delete comment
  const [result] = await pool.execute(
    `DELETE FROM comments WHERE ${whereCondition}`,
    queryParams
  );

  if (result.affectedRows === 0) {
    throw new AppError('Failed to delete comment', 500);
  }

  logger.warn('Comment deleted', {
    deletedBy: req.user.username,
    commentId,
    studentId: existingComment[0].student_id,
    teacherId: existingComment[0].teacher_id,
    status: existingComment[0].status
  });

  res.json({
    message: 'Comment deleted successfully',
    deletedComment: {
      id: commentId,
      studentId: existingComment[0].student_id,
      teacherId: existingComment[0].teacher_id,
      status: existingComment[0].status
    }
  });
}));

// Get comment by ID
router.get('/:id', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher', 'student'])
], asyncHandler(async (req, res) => {
  const commentId = req.params.id;

  const [comments] = await pool.execute(`
    SELECT 
      c.*,
      CONCAT(s.first_name, ' ', s.middle_name, ' ', s.last_name) as student_name,
      s.grade as student_grade,
      s.section as student_section,
      CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
      t.subject_specialty,
      CONCAT(rt.first_name, ' ', rt.last_name) as responded_by_name
    FROM comments c
    LEFT JOIN students s ON c.student_id = s.id
    LEFT JOIN teachers t ON c.teacher_id = t.id
    LEFT JOIN teachers rt ON c.responded_by = rt.id
    WHERE c.id = ?
  `, [commentId]);

  if (comments.length === 0) {
    throw new AppError('Comment not found', 404);
  }

  const comment = comments[0];

  // Check authorization
  if (req.user.role === 'student') {
    const [studentRecord] = await pool.execute(
      'SELECT id FROM students WHERE user_id = ?',
      [req.user.id]
    );

    if (studentRecord.length === 0 || studentRecord[0].id !== comment.student_id) {
      throw new AppError('You can only view your own comments', 403);
    }
  } else if (req.user.role === 'teacher') {
    const [teacherRecord] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );

    if (teacherRecord.length === 0 || teacherRecord[0].id !== comment.teacher_id) {
      throw new AppError('You can only view comments directed to you', 403);
    }
  }

  res.json({ comment });
}));

// Get comment statistics (Admin/Registrar only)
router.get('/stats/summary', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  query('teacherId').optional().isInt({ min: 1 }).withMessage('Invalid teacher ID'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const { teacherId, academicYear = new Date().getFullYear() } = req.query;

  let whereConditions = ['YEAR(c.created_at) = ?'];
  let queryParams = [academicYear];

  if (teacherId) {
    whereConditions.push('c.teacher_id = ?');
    queryParams.push(teacherId);
  }

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  // Get comment statistics
  const [stats] = await pool.execute(`
    SELECT 
      COUNT(*) as total_comments,
      SUM(CASE WHEN c.status = 'Pending' THEN 1 ELSE 0 END) as pending_comments,
      SUM(CASE WHEN c.status = 'Responded' THEN 1 ELSE 0 END) as responded_comments,
      COUNT(DISTINCT c.student_id) as unique_students,
      COUNT(DISTINCT c.teacher_id) as unique_teachers,
      AVG(CASE WHEN c.response_date IS NOT NULL 
          THEN TIMESTAMPDIFF(HOUR, c.created_at, c.response_date) 
          ELSE NULL END) as avg_response_time_hours
    FROM comments c
    ${whereClause}
  `, queryParams);

  // Get monthly breakdown
  const [monthlyStats] = await pool.execute(`
    SELECT 
      MONTH(c.created_at) as month,
      MONTHNAME(c.created_at) as month_name,
      COUNT(*) as comment_count,
      SUM(CASE WHEN c.status = 'Responded' THEN 1 ELSE 0 END) as responded_count
    FROM comments c
    ${whereClause}
    GROUP BY MONTH(c.created_at), MONTHNAME(c.created_at)
    ORDER BY MONTH(c.created_at)
  `, queryParams);

  res.json({
    summary: stats[0],
    monthlyBreakdown: monthlyStats,
    academicYear: parseInt(academicYear),
    teacherId: teacherId ? parseInt(teacherId) : null
  });
}));

module.exports = router;