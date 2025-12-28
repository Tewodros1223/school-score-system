const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const router = express.Router();

// Validation rules for score data
const scoreValidationRules = [
  body('studentId').isInt({ min: 1 }).withMessage('Valid student ID required'),
  body('subject').trim().isLength({ min: 1, max: 50 }).withMessage('Subject is required'),
  body('term').isIn(['Term 1', 'Term 2']).withMessage('Term must be Term 1 or Term 2'),
  body('examType').isIn(['Quiz', 'Assignment', 'Midterm', 'Final', 'Behavior']).withMessage('Invalid exam type'),
  body('score').custom((value, { req }) => {
    if (req.body.examType === 'Behavior') {
      if (!['A', 'B', 'C', 'D', 'E'].includes(value)) {
        throw new Error('Behavior score must be A, B, C, D, or E');
      }
    } else {
      const numScore = parseFloat(value);
      if (isNaN(numScore) || numScore < 0 || numScore > 100) {
        throw new Error('Academic score must be between 0 and 100');
      }
    }
    return true;
  }),
  body('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
];

// Get scores with filtering
router.get('/', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher']),
  query('studentId').optional().isInt({ min: 1 }).withMessage('Invalid student ID'),
  query('teacherId').optional().isInt({ min: 1 }).withMessage('Invalid teacher ID'),
  query('grade').optional().isInt({ min: 9, max: 12 }).withMessage('Invalid grade'),
  query('section').optional().isLength({ max: 10 }).withMessage('Invalid section'),
  query('subject').optional().isLength({ max: 50 }).withMessage('Invalid subject'),
  query('term').optional().isIn(['Term 1', 'Term 2']).withMessage('Invalid term'),
  query('examType').optional().isIn(['Quiz', 'Assignment', 'Midterm', 'Final', 'Behavior']).withMessage('Invalid exam type'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    studentId, teacherId, grade, section, subject, term, examType,
    academicYear = new Date().getFullYear(),
    page = 1, limit = 50
  } = req.query;

  const offset = (parseInt(page) - 1) * parseInt(limit);

  // Build WHERE conditions
  let whereConditions = ['s.academic_year = ?'];
  let queryParams = [academicYear];

  // Role-based filtering
  if (req.user.role === 'teacher') {
    // Teachers can only see scores for their assigned classes
    const [teacherRecord] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );
    
    if (teacherRecord.length === 0) {
      throw new AppError('Teacher record not found', 404);
    }
    
    whereConditions.push('s.teacher_id = ?');
    queryParams.push(teacherRecord[0].id);
  }

  // Apply filters
  if (studentId) {
    whereConditions.push('s.student_id = ?');
    queryParams.push(studentId);
  }

  if (teacherId) {
    whereConditions.push('s.teacher_id = ?');
    queryParams.push(teacherId);
  }

  if (grade) {
    whereConditions.push('s.grade = ?');
    queryParams.push(grade);
  }

  if (section) {
    whereConditions.push('s.section = ?');
    queryParams.push(section);
  }

  if (subject) {
    whereConditions.push('s.subject = ?');
    queryParams.push(subject);
  }

  if (term) {
    whereConditions.push('s.term = ?');
    queryParams.push(term);
  }

  if (examType) {
    whereConditions.push('s.exam_type = ?');
    queryParams.push(examType);
  }

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  // Get total count
  const [countResult] = await pool.execute(
    `SELECT COUNT(*) as total FROM scores s ${whereClause}`,
    queryParams
  );
  const total = countResult[0].total;

  // Get scores with student and teacher info
  const [scores] = await pool.execute(`
    SELECT 
      s.*,
      CONCAT(st.first_name, ' ', st.middle_name, ' ', st.last_name) as student_name,
      CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
      t.subject_specialty
    FROM scores s
    LEFT JOIN students st ON s.student_id = st.id
    LEFT JOIN teachers t ON s.teacher_id = t.id
    ${whereClause}
    ORDER BY s.created_at DESC
    LIMIT ? OFFSET ?
  `, [...queryParams, parseInt(limit), offset]);

  logger.info('Scores retrieved', {
    requestedBy: req.user.username,
    count: scores.length,
    total,
    filters: { studentId, teacherId, grade, section, subject, term, examType, academicYear }
  });

  res.json({
    scores,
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

// Get student's own scores
router.get('/my-scores', [
  authenticateToken,
  requireRole(['student']),
  query('term').optional().isIn(['Term 1', 'Term 2']).withMessage('Invalid term'),
  query('subject').optional().isLength({ max: 50 }).withMessage('Invalid subject'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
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
  const { term, subject, academicYear = new Date().getFullYear() } = req.query;

  let whereConditions = ['s.student_id = ?', 's.academic_year = ?'];
  let queryParams = [studentId, academicYear];

  if (term) {
    whereConditions.push('s.term = ?');
    queryParams.push(term);
  }

  if (subject) {
    whereConditions.push('s.subject = ?');
    queryParams.push(subject);
  }

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  const [scores] = await pool.execute(`
    SELECT 
      s.*,
      CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
      t.subject_specialty
    FROM scores s
    LEFT JOIN teachers t ON s.teacher_id = t.id
    ${whereClause}
    ORDER BY s.term, s.subject, s.exam_type
  `, queryParams);

  res.json({ 
    scores,
    student: {
      id: studentId,
      grade: studentRecord[0].grade,
      section: studentRecord[0].section
    }
  });
}));

// Create single score
router.post('/', [
  authenticateToken,
  requireRole(['teacher', 'admin', 'registrar']),
  ...scoreValidationRules
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    studentId, subject, term, examType, score,
    academicYear = new Date().getFullYear()
  } = req.body;

  // Get teacher ID if user is a teacher
  let teacherId;
  if (req.user.role === 'teacher') {
    const [teacherRecord] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );
    
    if (teacherRecord.length === 0) {
      throw new AppError('Teacher record not found', 404);
    }
    
    teacherId = teacherRecord[0].id;
  } else {
    // For admin/registrar, teacher ID should be provided
    if (!req.body.teacherId) {
      throw new AppError('Teacher ID is required', 400);
    }
    teacherId = req.body.teacherId;
  }

  // Get student info
  const [student] = await pool.execute(
    'SELECT grade, section, stream FROM students WHERE id = ?',
    [studentId]
  );

  if (student.length === 0) {
    throw new AppError('Student not found', 404);
  }

  // Verify teacher can assign scores to this student
  if (req.user.role === 'teacher') {
    const [assignment] = await pool.execute(`
      SELECT COUNT(*) as count FROM teacher_assignments ta
      WHERE ta.teacher_id = ? AND ta.grade = ? AND ta.section = ? AND ta.subject = ?
        AND (ta.stream IS NULL OR ta.stream = ? OR ? IS NULL)
        AND ta.academic_year = ?
    `, [teacherId, student[0].grade, student[0].section, subject, student[0].stream, student[0].stream, academicYear]);

    if (assignment[0].count === 0) {
      throw new AppError('You are not authorized to assign scores for this student/subject', 403);
    }
  }

  try {
    const [result] = await pool.execute(`
      INSERT INTO scores (
        student_id, teacher_id, subject, grade, section, stream, term, exam_type, score, academic_year
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        score = VALUES(score),
        updated_at = NOW()
    `, [
      studentId, teacherId, subject, student[0].grade, student[0].section, 
      student[0].stream, term, examType, score, academicYear
    ]);

    logger.info('Score created/updated', {
      createdBy: req.user.username,
      studentId,
      teacherId,
      subject,
      term,
      examType,
      score,
      academicYear
    });

    res.status(201).json({
      message: 'Score saved successfully',
      scoreId: result.insertId || 'updated',
      score: {
        studentId,
        subject,
        term,
        examType,
        score,
        academicYear
      }
    });

  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError('Score already exists for this student/subject/term/exam combination', 409);
    }
    throw error;
  }
}));

// Batch create scores
router.post('/batch', [
  authenticateToken,
  requireRole(['teacher', 'admin', 'registrar']),
  body('scores').isArray({ min: 1, max: 100 }).withMessage('Scores array required (max 100)'),
  body('scores.*.studentId').isInt({ min: 1 }).withMessage('Valid student ID required'),
  body('scores.*.score').custom((value, { req }) => {
    const examType = req.body.examType || 'Quiz';
    if (examType === 'Behavior') {
      if (!['A', 'B', 'C', 'D', 'E'].includes(value)) {
        throw new Error('Behavior score must be A, B, C, D, or E');
      }
    } else {
      const numScore = parseFloat(value);
      if (isNaN(numScore) || numScore < 0 || numScore > 100) {
        throw new Error('Academic score must be between 0 and 100');
      }
    }
    return true;
  }),
  body('subject').trim().isLength({ min: 1, max: 50 }).withMessage('Subject is required'),
  body('term').isIn(['Term 1', 'Term 2']).withMessage('Term must be Term 1 or Term 2'),
  body('examType').isIn(['Quiz', 'Assignment', 'Midterm', 'Final', 'Behavior']).withMessage('Invalid exam type'),
  body('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    scores, subject, term, examType,
    academicYear = new Date().getFullYear()
  } = req.body;

  // Get teacher ID if user is a teacher
  let teacherId;
  if (req.user.role === 'teacher') {
    const [teacherRecord] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );
    
    if (teacherRecord.length === 0) {
      throw new AppError('Teacher record not found', 404);
    }
    
    teacherId = teacherRecord[0].id;
  } else {
    if (!req.body.teacherId) {
      throw new AppError('Teacher ID is required', 400);
    }
    teacherId = req.body.teacherId;
  }

  const connection = await pool.getConnection();
  const results = [];
  const errors_list = [];

  try {
    await connection.beginTransaction();

    for (const scoreData of scores) {
      try {
        // Get student info
        const [student] = await connection.execute(
          'SELECT grade, section, stream FROM students WHERE id = ?',
          [scoreData.studentId]
        );

        if (student.length === 0) {
          errors_list.push({
            studentId: scoreData.studentId,
            error: 'Student not found'
          });
          continue;
        }

        // Verify teacher authorization if needed
        if (req.user.role === 'teacher') {
          const [assignment] = await connection.execute(`
            SELECT COUNT(*) as count FROM teacher_assignments ta
            WHERE ta.teacher_id = ? AND ta.grade = ? AND ta.section = ? AND ta.subject = ?
              AND (ta.stream IS NULL OR ta.stream = ? OR ? IS NULL)
              AND ta.academic_year = ?
          `, [teacherId, student[0].grade, student[0].section, subject, student[0].stream, student[0].stream, academicYear]);

          if (assignment[0].count === 0) {
            errors_list.push({
              studentId: scoreData.studentId,
              error: 'Not authorized for this student/subject'
            });
            continue;
          }
        }

        // Insert/update score
        const [result] = await connection.execute(`
          INSERT INTO scores (
            student_id, teacher_id, subject, grade, section, stream, term, exam_type, score, academic_year
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            score = VALUES(score),
            updated_at = NOW()
        `, [
          scoreData.studentId, teacherId, subject, student[0].grade, student[0].section,
          student[0].stream, term, examType, scoreData.score, academicYear
        ]);

        results.push({
          studentId: scoreData.studentId,
          scoreId: result.insertId || 'updated',
          success: true
        });

      } catch (error) {
        errors_list.push({
          studentId: scoreData.studentId,
          error: error.message
        });
      }
    }

    await connection.commit();

    logger.info('Batch scores processed', {
      createdBy: req.user.username,
      subject,
      term,
      examType,
      academicYear,
      totalScores: scores.length,
      successful: results.length,
      failed: errors_list.length
    });

    res.status(201).json({
      message: `Processed ${scores.length} scores: ${results.length} successful, ${errors_list.length} failed`,
      results,
      errors: errors_list,
      summary: {
        total: scores.length,
        successful: results.length,
        failed: errors_list.length
      }
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

// Update score
router.put('/:id', [
  authenticateToken,
  requireRole(['teacher', 'admin', 'registrar']),
  body('score').custom((value, { req }) => {
    // We need to get the exam type from the existing score
    // This validation will be done in the route handler
    return true;
  })
], asyncHandler(async (req, res) => {
  const scoreId = req.params.id;
  const { score } = req.body;

  // Get existing score
  const [existingScore] = await pool.execute(
    'SELECT * FROM scores WHERE id = ?',
    [scoreId]
  );

  if (existingScore.length === 0) {
    throw new AppError('Score not found', 404);
  }

  const scoreRecord = existingScore[0];

  // Validate score based on exam type
  if (scoreRecord.exam_type === 'Behavior') {
    if (!['A', 'B', 'C', 'D', 'E'].includes(score)) {
      throw new AppError('Behavior score must be A, B, C, D, or E', 400);
    }
  } else {
    const numScore = parseFloat(score);
    if (isNaN(numScore) || numScore < 0 || numScore > 100) {
      throw new AppError('Academic score must be between 0 and 100', 400);
    }
  }

  // Check authorization
  if (req.user.role === 'teacher') {
    const [teacherRecord] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );
    
    if (teacherRecord.length === 0 || teacherRecord[0].id !== scoreRecord.teacher_id) {
      throw new AppError('You can only update your own scores', 403);
    }
  }

  // Update score
  await pool.execute(
    'UPDATE scores SET score = ?, updated_at = NOW() WHERE id = ?',
    [score, scoreId]
  );

  logger.info('Score updated', {
    updatedBy: req.user.username,
    scoreId,
    oldScore: scoreRecord.score,
    newScore: score,
    studentId: scoreRecord.student_id,
    subject: scoreRecord.subject
  });

  res.json({
    message: 'Score updated successfully',
    score: {
      id: scoreId,
      oldScore: scoreRecord.score,
      newScore: score
    }
  });
}));

// Delete score
router.delete('/:id', [
  authenticateToken,
  requireRole(['teacher', 'admin', 'registrar'])
], asyncHandler(async (req, res) => {
  const scoreId = req.params.id;

  // Get existing score
  const [existingScore] = await pool.execute(
    'SELECT * FROM scores WHERE id = ?',
    [scoreId]
  );

  if (existingScore.length === 0) {
    throw new AppError('Score not found', 404);
  }

  const scoreRecord = existingScore[0];

  // Check authorization
  if (req.user.role === 'teacher') {
    const [teacherRecord] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );
    
    if (teacherRecord.length === 0 || teacherRecord[0].id !== scoreRecord.teacher_id) {
      throw new AppError('You can only delete your own scores', 403);
    }
  }

  // Delete score
  await pool.execute('DELETE FROM scores WHERE id = ?', [scoreId]);

  logger.warn('Score deleted', {
    deletedBy: req.user.username,
    scoreId,
    studentId: scoreRecord.student_id,
    subject: scoreRecord.subject,
    score: scoreRecord.score
  });

  res.json({
    message: 'Score deleted successfully',
    deletedScore: {
      id: scoreId,
      studentId: scoreRecord.student_id,
      subject: scoreRecord.subject,
      score: scoreRecord.score
    }
  });
}));

// Get class scores for teacher
router.get('/class', [
  authenticateToken,
  requireRole(['teacher']),
  query('grade').isInt({ min: 9, max: 12 }).withMessage('Grade must be between 9 and 12'),
  query('section').isLength({ min: 1, max: 10 }).withMessage('Section is required'),
  query('subject').isLength({ min: 1, max: 50 }).withMessage('Subject is required'),
  query('term').optional().isIn(['Term 1', 'Term 2']).withMessage('Invalid term'),
  query('examType').optional().isIn(['Quiz', 'Assignment', 'Midterm', 'Final', 'Behavior']).withMessage('Invalid exam type'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    grade, section, subject, term, examType,
    academicYear = new Date().getFullYear()
  } = req.query;

  // Get teacher ID
  const [teacherRecord] = await pool.execute(
    'SELECT id FROM teachers WHERE user_id = ?',
    [req.user.id]
  );
  
  if (teacherRecord.length === 0) {
    throw new AppError('Teacher record not found', 404);
  }
  
  const teacherId = teacherRecord[0].id;

  // Verify teacher assignment
  const [assignment] = await pool.execute(`
    SELECT COUNT(*) as count FROM teacher_assignments ta
    WHERE ta.teacher_id = ? AND ta.grade = ? AND ta.section = ? AND ta.subject = ?
      AND ta.academic_year = ?
  `, [teacherId, grade, section, subject, academicYear]);

  if (assignment[0].count === 0) {
    throw new AppError('You are not assigned to this class/subject', 403);
  }

  // Build query conditions
  let whereConditions = [
    's.grade = ?', 's.section = ?', 's.subject = ?', 's.academic_year = ?'
  ];
  let queryParams = [grade, section, subject, academicYear];

  if (term) {
    whereConditions.push('s.term = ?');
    queryParams.push(term);
  }

  if (examType) {
    whereConditions.push('s.exam_type = ?');
    queryParams.push(examType);
  }

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  // Get students and their scores
  const [results] = await pool.execute(`
    SELECT 
      st.id as student_id,
      CONCAT(st.first_name, ' ', st.middle_name, ' ', st.last_name) as student_name,
      st.grade,
      st.section,
      st.stream,
      s.term,
      s.exam_type,
      s.score,
      s.created_at as score_date
    FROM students st
    LEFT JOIN scores s ON st.id = s.student_id AND ${whereConditions.slice(1).join(' AND ')}
    WHERE st.grade = ? AND st.section = ?
    ORDER BY st.first_name, st.last_name, s.term, s.exam_type
  `, [grade, section, ...queryParams.slice(2)]);

  res.json({
    classInfo: {
      grade: parseInt(grade),
      section,
      subject,
      term,
      examType,
      academicYear: parseInt(academicYear)
    },
    students: results
  });
}));

module.exports = router;