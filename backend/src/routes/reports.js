const express = require('express');
const { query, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const router = express.Router();

// Student performance report
router.get('/student-performance', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher']),
  query('studentId').optional().isInt({ min: 1 }).withMessage('Invalid student ID'),
  query('grade').optional().isInt({ min: 9, max: 12 }).withMessage('Invalid grade'),
  query('section').optional().isLength({ max: 10 }).withMessage('Invalid section'),
  query('subject').optional().isLength({ max: 50 }).withMessage('Invalid subject'),
  query('term').optional().isIn(['Term 1', 'Term 2']).withMessage('Invalid term'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    studentId, grade, section, subject, term,
    academicYear = new Date().getFullYear()
  } = req.query;

  // Build WHERE conditions
  let whereConditions = ['s.academic_year = ?'];
  let queryParams = [academicYear];

  // Role-based filtering
  if (req.user.role === 'teacher') {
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

  if (studentId) {
    whereConditions.push('s.student_id = ?');
    queryParams.push(studentId);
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

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  // Get detailed performance data
  const [performanceData] = await pool.execute(`
    SELECT 
      s.student_id,
      CONCAT(st.first_name, ' ', st.middle_name, ' ', st.last_name) as student_name,
      st.grade,
      st.section,
      st.stream,
      s.subject,
      s.term,
      s.exam_type,
      s.score,
      CASE 
        WHEN s.exam_type = 'Behavior' THEN s.score
        WHEN CAST(s.score AS DECIMAL) >= 90 THEN 'A'
        WHEN CAST(s.score AS DECIMAL) >= 80 THEN 'B'
        WHEN CAST(s.score AS DECIMAL) >= 70 THEN 'C'
        WHEN CAST(s.score AS DECIMAL) >= 60 THEN 'D'
        ELSE 'F'
      END as letter_grade,
      CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
      s.created_at as score_date
    FROM scores s
    LEFT JOIN students st ON s.student_id = st.id
    LEFT JOIN teachers t ON s.teacher_id = t.id
    ${whereClause}
    ORDER BY s.student_id, s.subject, s.term, s.exam_type
  `, queryParams);

  // Calculate summary statistics
  const [summaryStats] = await pool.execute(`
    SELECT 
      s.student_id,
      CONCAT(st.first_name, ' ', st.middle_name, ' ', st.last_name) as student_name,
      st.grade,
      st.section,
      COUNT(CASE WHEN s.exam_type != 'Behavior' THEN 1 END) as total_academic_scores,
      AVG(CASE WHEN s.exam_type != 'Behavior' THEN CAST(s.score AS DECIMAL) END) as average_score,
      MIN(CASE WHEN s.exam_type != 'Behavior' THEN CAST(s.score AS DECIMAL) END) as lowest_score,
      MAX(CASE WHEN s.exam_type != 'Behavior' THEN CAST(s.score AS DECIMAL) END) as highest_score,
      COUNT(DISTINCT s.subject) as subjects_count,
      COUNT(CASE WHEN s.exam_type = 'Behavior' AND s.score IN ('A', 'B') THEN 1 END) as good_behavior_count,
      COUNT(CASE WHEN s.exam_type = 'Behavior' THEN 1 END) as total_behavior_scores
    FROM scores s
    LEFT JOIN students st ON s.student_id = st.id
    ${whereClause}
    GROUP BY s.student_id, st.first_name, st.middle_name, st.last_name, st.grade, st.section
    ORDER BY st.grade, st.section, st.first_name
  `, queryParams);

  logger.info('Student performance report generated', {
    requestedBy: req.user.username,
    filters: { studentId, grade, section, subject, term, academicYear },
    studentsCount: summaryStats.length,
    scoresCount: performanceData.length
  });

  res.json({
    reportType: 'student-performance',
    academicYear: parseInt(academicYear),
    filters: { studentId, grade, section, subject, term },
    summary: summaryStats,
    detailedScores: performanceData,
    generatedAt: new Date().toISOString(),
    generatedBy: req.user.username
  });
}));

// Class summary report
router.get('/class-summary', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher']),
  query('grade').isInt({ min: 9, max: 12 }).withMessage('Grade is required and must be between 9 and 12'),
  query('section').isLength({ min: 1, max: 10 }).withMessage('Section is required'),
  query('subject').optional().isLength({ max: 50 }).withMessage('Invalid subject'),
  query('term').optional().isIn(['Term 1', 'Term 2']).withMessage('Invalid term'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    grade, section, subject, term,
    academicYear = new Date().getFullYear()
  } = req.query;

  // Check teacher authorization
  if (req.user.role === 'teacher') {
    const [teacherRecord] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.id]
    );
    
    if (teacherRecord.length === 0) {
      throw new AppError('Teacher record not found', 404);
    }

    // Verify teacher is assigned to this class
    const [assignment] = await pool.execute(`
      SELECT COUNT(*) as count FROM teacher_assignments ta
      WHERE ta.teacher_id = ? AND ta.grade = ? AND ta.section = ?
        AND ta.academic_year = ?
    `, [teacherRecord[0].id, grade, section, academicYear]);

    if (assignment[0].count === 0) {
      throw new AppError('You are not assigned to this class', 403);
    }
  }

  // Get class roster
  const [classRoster] = await pool.execute(`
    SELECT 
      id,
      CONCAT(first_name, ' ', middle_name, ' ', last_name) as student_name,
      stream,
      gender
    FROM students 
    WHERE grade = ? AND section = ?
    ORDER BY first_name, last_name
  `, [grade, section]);

  // Build score query conditions
  let scoreWhereConditions = ['s.grade = ?', 's.section = ?', 's.academic_year = ?'];
  let scoreQueryParams = [grade, section, academicYear];

  if (subject) {
    scoreWhereConditions.push('s.subject = ?');
    scoreQueryParams.push(subject);
  }

  if (term) {
    scoreWhereConditions.push('s.term = ?');
    scoreQueryParams.push(term);
  }

  const scoreWhereClause = 'WHERE ' + scoreWhereConditions.join(' AND ');

  // Get class performance statistics
  const [classStats] = await pool.execute(`
    SELECT 
      s.subject,
      s.term,
      s.exam_type,
      COUNT(CASE WHEN s.exam_type != 'Behavior' THEN 1 END) as total_scores,
      AVG(CASE WHEN s.exam_type != 'Behavior' THEN CAST(s.score AS DECIMAL) END) as average_score,
      MIN(CASE WHEN s.exam_type != 'Behavior' THEN CAST(s.score AS DECIMAL) END) as lowest_score,
      MAX(CASE WHEN s.exam_type != 'Behavior' THEN CAST(s.score AS DECIMAL) END) as highest_score,
      STDDEV(CASE WHEN s.exam_type != 'Behavior' THEN CAST(s.score AS DECIMAL) END) as score_stddev,
      COUNT(CASE WHEN s.exam_type != 'Behavior' AND CAST(s.score AS DECIMAL) >= 90 THEN 1 END) as grade_a_count,
      COUNT(CASE WHEN s.exam_type != 'Behavior' AND CAST(s.score AS DECIMAL) >= 80 AND CAST(s.score AS DECIMAL) < 90 THEN 1 END) as grade_b_count,
      COUNT(CASE WHEN s.exam_type != 'Behavior' AND CAST(s.score AS DECIMAL) >= 70 AND CAST(s.score AS DECIMAL) < 80 THEN 1 END) as grade_c_count,
      COUNT(CASE WHEN s.exam_type != 'Behavior' AND CAST(s.score AS DECIMAL) >= 60 AND CAST(s.score AS DECIMAL) < 70 THEN 1 END) as grade_d_count,
      COUNT(CASE WHEN s.exam_type != 'Behavior' AND CAST(s.score AS DECIMAL) < 60 THEN 1 END) as grade_f_count
    FROM scores s
    ${scoreWhereClause}
    GROUP BY s.subject, s.term, s.exam_type
    ORDER BY s.subject, s.term, s.exam_type
  `, scoreQueryParams);

  // Get individual student performance
  const [studentPerformance] = await pool.execute(`
    SELECT 
      s.student_id,
      CONCAT(st.first_name, ' ', st.middle_name, ' ', st.last_name) as student_name,
      s.subject,
      s.term,
      s.exam_type,
      s.score,
      CASE 
        WHEN s.exam_type = 'Behavior' THEN s.score
        WHEN CAST(s.score AS DECIMAL) >= 90 THEN 'A'
        WHEN CAST(s.score AS DECIMAL) >= 80 THEN 'B'
        WHEN CAST(s.score AS DECIMAL) >= 70 THEN 'C'
        WHEN CAST(s.score AS DECIMAL) >= 60 THEN 'D'
        ELSE 'F'
      END as letter_grade
    FROM scores s
    LEFT JOIN students st ON s.student_id = st.id
    ${scoreWhereClause}
    ORDER BY st.first_name, st.last_name, s.subject, s.term, s.exam_type
  `, scoreQueryParams);

  logger.info('Class summary report generated', {
    requestedBy: req.user.username,
    grade: parseInt(grade),
    section,
    subject,
    term,
    academicYear: parseInt(academicYear),
    studentsCount: classRoster.length
  });

  res.json({
    reportType: 'class-summary',
    classInfo: {
      grade: parseInt(grade),
      section,
      academicYear: parseInt(academicYear),
      totalStudents: classRoster.length
    },
    filters: { subject, term },
    roster: classRoster,
    statistics: classStats,
    studentPerformance: studentPerformance,
    generatedAt: new Date().toISOString(),
    generatedBy: req.user.username
  });
}));

// Grade distribution report
router.get('/grade-distribution', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  query('grade').optional().isInt({ min: 9, max: 12 }).withMessage('Invalid grade'),
  query('subject').optional().isLength({ max: 50 }).withMessage('Invalid subject'),
  query('term').optional().isIn(['Term 1', 'Term 2']).withMessage('Invalid term'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    grade, subject, term,
    academicYear = new Date().getFullYear()
  } = req.query;

  // Build WHERE conditions
  let whereConditions = ['s.academic_year = ?', "s.exam_type != 'Behavior'"];
  let queryParams = [academicYear];

  if (grade) {
    whereConditions.push('s.grade = ?');
    queryParams.push(grade);
  }

  if (subject) {
    whereConditions.push('s.subject = ?');
    queryParams.push(subject);
  }

  if (term) {
    whereConditions.push('s.term = ?');
    queryParams.push(term);
  }

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  // Get grade distribution by grade level
  const [gradeDistribution] = await pool.execute(`
    SELECT 
      s.grade,
      s.subject,
      s.term,
      COUNT(*) as total_scores,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 90 THEN 1 END) as grade_a,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 80 AND CAST(s.score AS DECIMAL) < 90 THEN 1 END) as grade_b,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 70 AND CAST(s.score AS DECIMAL) < 80 THEN 1 END) as grade_c,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 60 AND CAST(s.score AS DECIMAL) < 70 THEN 1 END) as grade_d,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) < 60 THEN 1 END) as grade_f,
      AVG(CAST(s.score AS DECIMAL)) as average_score,
      STDDEV(CAST(s.score AS DECIMAL)) as score_stddev
    FROM scores s
    ${whereClause}
    GROUP BY s.grade, s.subject, s.term
    ORDER BY s.grade, s.subject, s.term
  `, queryParams);

  // Get overall distribution
  const [overallDistribution] = await pool.execute(`
    SELECT 
      COUNT(*) as total_scores,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 90 THEN 1 END) as grade_a,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 80 AND CAST(s.score AS DECIMAL) < 90 THEN 1 END) as grade_b,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 70 AND CAST(s.score AS DECIMAL) < 80 THEN 1 END) as grade_c,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 60 AND CAST(s.score AS DECIMAL) < 70 THEN 1 END) as grade_d,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) < 60 THEN 1 END) as grade_f,
      AVG(CAST(s.score AS DECIMAL)) as average_score,
      STDDEV(CAST(s.score AS DECIMAL)) as score_stddev,
      MIN(CAST(s.score AS DECIMAL)) as lowest_score,
      MAX(CAST(s.score AS DECIMAL)) as highest_score
    FROM scores s
    ${whereClause}
  `, queryParams);

  // Get distribution by exam type
  const [examTypeDistribution] = await pool.execute(`
    SELECT 
      s.exam_type,
      COUNT(*) as total_scores,
      AVG(CAST(s.score AS DECIMAL)) as average_score,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 90 THEN 1 END) as grade_a,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 80 AND CAST(s.score AS DECIMAL) < 90 THEN 1 END) as grade_b,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 70 AND CAST(s.score AS DECIMAL) < 80 THEN 1 END) as grade_c,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) >= 60 AND CAST(s.score AS DECIMAL) < 70 THEN 1 END) as grade_d,
      COUNT(CASE WHEN CAST(s.score AS DECIMAL) < 60 THEN 1 END) as grade_f
    FROM scores s
    ${whereClause}
    GROUP BY s.exam_type
    ORDER BY s.exam_type
  `, queryParams);

  logger.info('Grade distribution report generated', {
    requestedBy: req.user.username,
    filters: { grade, subject, term, academicYear },
    totalScores: overallDistribution[0]?.total_scores || 0
  });

  res.json({
    reportType: 'grade-distribution',
    academicYear: parseInt(academicYear),
    filters: { grade, subject, term },
    overall: overallDistribution[0] || {},
    byGradeAndSubject: gradeDistribution,
    byExamType: examTypeDistribution,
    generatedAt: new Date().toISOString(),
    generatedBy: req.user.username
  });
}));

// Behavior summary report
router.get('/behavior-summary', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher']),
  query('grade').optional().isInt({ min: 9, max: 12 }).withMessage('Invalid grade'),
  query('section').optional().isLength({ max: 10 }).withMessage('Invalid section'),
  query('term').optional().isIn(['Term 1', 'Term 2']).withMessage('Invalid term'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    grade, section, term,
    academicYear = new Date().getFullYear()
  } = req.query;

  // Build WHERE conditions
  let whereConditions = ['s.academic_year = ?', "s.exam_type = 'Behavior'"];
  let queryParams = [academicYear];

  // Role-based filtering
  if (req.user.role === 'teacher') {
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

  if (grade) {
    whereConditions.push('s.grade = ?');
    queryParams.push(grade);
  }

  if (section) {
    whereConditions.push('s.section = ?');
    queryParams.push(section);
  }

  if (term) {
    whereConditions.push('s.term = ?');
    queryParams.push(term);
  }

  const whereClause = 'WHERE ' + whereConditions.join(' AND ');

  // Get behavior grade distribution
  const [behaviorDistribution] = await pool.execute(`
    SELECT 
      s.grade,
      s.section,
      s.term,
      COUNT(*) as total_behavior_scores,
      COUNT(CASE WHEN s.score = 'A' THEN 1 END) as excellent_count,
      COUNT(CASE WHEN s.score = 'B' THEN 1 END) as good_count,
      COUNT(CASE WHEN s.score = 'C' THEN 1 END) as satisfactory_count,
      COUNT(CASE WHEN s.score = 'D' THEN 1 END) as needs_improvement_count,
      COUNT(CASE WHEN s.score = 'E' THEN 1 END) as unsatisfactory_count,
      ROUND(COUNT(CASE WHEN s.score IN ('A', 'B') THEN 1 END) * 100.0 / COUNT(*), 2) as positive_behavior_percentage
    FROM scores s
    ${whereClause}
    GROUP BY s.grade, s.section, s.term
    ORDER BY s.grade, s.section, s.term
  `, queryParams);

  // Get individual student behavior records
  const [studentBehavior] = await pool.execute(`
    SELECT 
      s.student_id,
      CONCAT(st.first_name, ' ', st.middle_name, ' ', st.last_name) as student_name,
      st.grade,
      st.section,
      s.term,
      s.score as behavior_grade,
      CASE s.score
        WHEN 'A' THEN 'Excellent'
        WHEN 'B' THEN 'Good'
        WHEN 'C' THEN 'Satisfactory'
        WHEN 'D' THEN 'Needs Improvement'
        WHEN 'E' THEN 'Unsatisfactory'
        ELSE 'Unknown'
      END as behavior_description,
      CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
      s.created_at as recorded_date
    FROM scores s
    LEFT JOIN students st ON s.student_id = st.id
    LEFT JOIN teachers t ON s.teacher_id = t.id
    ${whereClause}
    ORDER BY st.grade, st.section, st.first_name, st.last_name, s.term
  `, queryParams);

  // Get overall behavior statistics
  const [overallStats] = await pool.execute(`
    SELECT 
      COUNT(*) as total_behavior_records,
      COUNT(DISTINCT s.student_id) as students_with_behavior_records,
      COUNT(CASE WHEN s.score = 'A' THEN 1 END) as excellent_total,
      COUNT(CASE WHEN s.score = 'B' THEN 1 END) as good_total,
      COUNT(CASE WHEN s.score = 'C' THEN 1 END) as satisfactory_total,
      COUNT(CASE WHEN s.score = 'D' THEN 1 END) as needs_improvement_total,
      COUNT(CASE WHEN s.score = 'E' THEN 1 END) as unsatisfactory_total,
      ROUND(COUNT(CASE WHEN s.score IN ('A', 'B') THEN 1 END) * 100.0 / COUNT(*), 2) as overall_positive_percentage
    FROM scores s
    ${whereClause}
  `, queryParams);

  logger.info('Behavior summary report generated', {
    requestedBy: req.user.username,
    filters: { grade, section, term, academicYear },
    totalRecords: overallStats[0]?.total_behavior_records || 0
  });

  res.json({
    reportType: 'behavior-summary',
    academicYear: parseInt(academicYear),
    filters: { grade, section, term },
    overallStatistics: overallStats[0] || {},
    distributionByClass: behaviorDistribution,
    studentBehaviorRecords: studentBehavior,
    generatedAt: new Date().toISOString(),
    generatedBy: req.user.username
  });
}));

// Export report data
router.get('/export', [
  authenticateToken,
  requireRole(['admin', 'registrar', 'teacher']),
  query('reportType').isIn(['student-performance', 'class-summary', 'grade-distribution', 'behavior-summary']).withMessage('Invalid report type'),
  query('format').optional().isIn(['json', 'csv']).withMessage('Invalid format'),
  query('grade').optional().isInt({ min: 9, max: 12 }).withMessage('Invalid grade'),
  query('section').optional().isLength({ max: 10 }).withMessage('Invalid section'),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const {
    reportType,
    format = 'json',
    grade,
    section,
    academicYear = new Date().getFullYear()
  } = req.query;

  // This is a simplified export endpoint
  // In a real implementation, you would generate actual CSV files or formatted exports

  logger.info('Report export requested', {
    requestedBy: req.user.username,
    reportType,
    format,
    filters: { grade, section, academicYear }
  });

  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${reportType}-${academicYear}.csv"`);
    
    // Return a simple CSV header for demonstration
    res.send(`Report Type,Academic Year,Generated At,Generated By\n${reportType},${academicYear},${new Date().toISOString()},${req.user.username}\n`);
  } else {
    res.json({
      message: 'Export functionality is available',
      reportType,
      format,
      academicYear: parseInt(academicYear),
      filters: { grade, section },
      exportedAt: new Date().toISOString(),
      exportedBy: req.user.username,
      note: 'This is a placeholder endpoint. Implement actual report export functionality based on the report type.'
    });
  }
}));

module.exports = router;