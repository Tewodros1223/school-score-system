const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const router = express.Router();

// Get system configuration
router.get('/config', [
  authenticateToken
], asyncHandler(async (req, res) => {
  const [configs] = await pool.execute(
    'SELECT config_key, config_value FROM system_config'
  );

  const configuration = {};
  configs.forEach(config => {
    try {
      configuration[config.config_key] = JSON.parse(config.config_value);
    } catch (error) {
      configuration[config.config_key] = config.config_value;
    }
  });

  res.json(configuration);
}));

// Update system configuration (Admin only)
router.put('/config/:key', [
  authenticateToken,
  requireRole(['admin']),
  body('value').notEmpty().withMessage('Configuration value is required')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const configKey = req.params.key;
  const { value } = req.body;

  // Validate configuration key
  const allowedKeys = ['sections', 'grade_subjects', 'permissions'];
  if (!allowedKeys.includes(configKey)) {
    throw new AppError('Invalid configuration key', 400);
  }

  // Validate and stringify value
  let configValue;
  try {
    configValue = JSON.stringify(value);
  } catch (error) {
    throw new AppError('Invalid configuration value format', 400);
  }

  // Update or insert configuration
  await pool.execute(
    `INSERT INTO system_config (config_key, config_value) 
     VALUES (?, ?) 
     ON DUPLICATE KEY UPDATE config_value = VALUES(config_value), updated_at = NOW()`,
    [configKey, configValue]
  );

  logger.info('System configuration updated', {
    updatedBy: req.user.username,
    configKey,
    newValue: value
  });

  res.json({
    message: 'Configuration updated successfully',
    config: {
      key: configKey,
      value
    }
  });
}));

// Get available sections
router.get('/sections', [
  authenticateToken
], asyncHandler(async (req, res) => {
  const [config] = await pool.execute(
    'SELECT config_value FROM system_config WHERE config_key = ?',
    ['sections']
  );

  let sections = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']; // Default sections
  
  if (config.length > 0) {
    try {
      sections = JSON.parse(config[0].config_value);
    } catch (error) {
      logger.warn('Failed to parse sections configuration, using defaults');
    }
  }

  res.json({ sections });
}));

// Get subjects by grade
router.get('/subjects', [
  authenticateToken,
  query('grade').optional().isInt({ min: 9, max: 12 }).withMessage('Grade must be between 9 and 12'),
  query('stream').optional().isIn(['Natural Science', 'Social Science']).withMessage('Invalid stream')
], asyncHandler(async (req, res) => {
  const { grade, stream } = req.query;

  const [config] = await pool.execute(
    'SELECT config_value FROM system_config WHERE config_key = ?',
    ['grade_subjects']
  );

  let gradeSubjects = {
    "9": ["Mathematics", "English", "Physics", "Chemistry", "Biology", "History", "Geography", "Computer", "Civics"],
    "10": ["Mathematics", "English", "Chemistry", "Biology", "Geography", "History", "Economics", "Computer", "Physical Education"],
    "11": {
      "Natural Science": ["Mathematics", "Physics", "Chemistry", "Biology", "English", "Computer"],
      "Social Science": ["History", "Geography", "Economics", "English", "Civics", "Computer"]
    },
    "12": {
      "Natural Science": ["Mathematics", "Physics", "Chemistry", "Biology", "English", "Computer"],
      "Social Science": ["History", "Geography", "Business", "English", "Civics", "Computer"]
    }
  };

  if (config.length > 0) {
    try {
      gradeSubjects = JSON.parse(config[0].config_value);
    } catch (error) {
      logger.warn('Failed to parse grade subjects configuration, using defaults');
    }
  }

  if (grade) {
    const gradeStr = grade.toString();
    let subjects = gradeSubjects[gradeStr];

    if (typeof subjects === 'object' && !Array.isArray(subjects)) {
      // Grades 11-12 with streams
      if (stream && subjects[stream]) {
        subjects = subjects[stream];
      } else {
        // Return all subjects for the grade if no stream specified
        subjects = Object.values(subjects).flat();
      }
    }

    res.json({ 
      grade: parseInt(grade), 
      stream, 
      subjects: subjects || [] 
    });
  } else {
    res.json({ gradeSubjects });
  }
}));

// Get system permissions
router.get('/permissions', [
  authenticateToken,
  requireRole(['admin', 'registrar'])
], asyncHandler(async (req, res) => {
  const [config] = await pool.execute(
    'SELECT config_value FROM system_config WHERE config_key = ?',
    ['permissions']
  );

  let permissions = {
    studentRegistration: true,
    teacherRegistration: true,
    registrarRegistration: true,
    scoreSubmission: true,
    behaviorGrading: true,
    commentSystem: true,
    reportGeneration: true,
    userManagement: true,
    systemSettings: true,
    dataExport: true,
    passwordReset: true,
    studentProfileEdit: true,
    teacherProfileEdit: true
  };

  if (config.length > 0) {
    try {
      permissions = JSON.parse(config[0].config_value);
    } catch (error) {
      logger.warn('Failed to parse permissions configuration, using defaults');
    }
  }

  res.json({ permissions });
}));

// Update system permissions (Admin only)
router.put('/permissions', [
  authenticateToken,
  requireRole(['admin']),
  body('permissions').isObject().withMessage('Permissions must be an object')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const { permissions } = req.body;

  // Validate permission keys
  const validPermissions = [
    'studentRegistration', 'teacherRegistration', 'registrarRegistration',
    'scoreSubmission', 'behaviorGrading', 'commentSystem', 'reportGeneration',
    'userManagement', 'systemSettings', 'dataExport', 'passwordReset',
    'studentProfileEdit', 'teacherProfileEdit'
  ];

  for (const key of Object.keys(permissions)) {
    if (!validPermissions.includes(key)) {
      throw new AppError(`Invalid permission key: ${key}`, 400);
    }
    if (typeof permissions[key] !== 'boolean') {
      throw new AppError(`Permission ${key} must be a boolean`, 400);
    }
  }

  // Update permissions
  await pool.execute(
    `INSERT INTO system_config (config_key, config_value) 
     VALUES (?, ?) 
     ON DUPLICATE KEY UPDATE config_value = VALUES(config_value), updated_at = NOW()`,
    ['permissions', JSON.stringify(permissions)]
  );

  logger.info('System permissions updated', {
    updatedBy: req.user.username,
    permissions
  });

  res.json({
    message: 'Permissions updated successfully',
    permissions
  });
}));

// Get system statistics (Admin/Registrar only)
router.get('/stats', [
  authenticateToken,
  requireRole(['admin', 'registrar']),
  query('academicYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid academic year')
], asyncHandler(async (req, res) => {
  const { academicYear = new Date().getFullYear() } = req.query;

  // Get user counts
  const [userStats] = await pool.execute(`
    SELECT 
      role,
      COUNT(*) as count,
      SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_count
    FROM users 
    GROUP BY role
  `);

  // Get student statistics
  const [studentStats] = await pool.execute(`
    SELECT 
      grade,
      COUNT(*) as count,
      COUNT(DISTINCT section) as sections
    FROM students 
    GROUP BY grade
    ORDER BY grade
  `);

  // Get score statistics for the academic year
  const [scoreStats] = await pool.execute(`
    SELECT 
      COUNT(*) as total_scores,
      COUNT(DISTINCT student_id) as students_with_scores,
      COUNT(DISTINCT subject) as subjects_taught,
      AVG(CASE WHEN exam_type != 'Behavior' THEN CAST(score AS DECIMAL(5,2)) ELSE NULL END) as avg_score
    FROM scores 
    WHERE academic_year = ?
  `, [academicYear]);

  // Get comment statistics
  const [commentStats] = await pool.execute(`
    SELECT 
      COUNT(*) as total_comments,
      SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending_comments,
      SUM(CASE WHEN status = 'Responded' THEN 1 ELSE 0 END) as responded_comments
    FROM comments 
    WHERE YEAR(created_at) = ?
  `, [academicYear]);

  // Get teacher assignment statistics
  const [teacherStats] = await pool.execute(`
    SELECT 
      COUNT(*) as total_assignments,
      COUNT(DISTINCT teacher_id) as active_teachers,
      COUNT(DISTINCT CONCAT(grade, '-', section)) as classes_covered
    FROM teacher_assignments 
    WHERE academic_year = ?
  `, [academicYear]);

  // Get recent activity (last 30 days)
  const [recentActivity] = await pool.execute(`
    SELECT 
      'user_registration' as activity_type,
      COUNT(*) as count
    FROM users 
    WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    
    UNION ALL
    
    SELECT 
      'score_entry' as activity_type,
      COUNT(*) as count
    FROM scores 
    WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    
    UNION ALL
    
    SELECT 
      'comment_activity' as activity_type,
      COUNT(*) as count
    FROM comments 
    WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
  `);

  res.json({
    academicYear: parseInt(academicYear),
    users: userStats,
    students: studentStats,
    scores: scoreStats[0],
    comments: commentStats[0],
    teachers: teacherStats[0],
    recentActivity: recentActivity.reduce((acc, item) => {
      acc[item.activity_type] = item.count;
      return acc;
    }, {}),
    generatedAt: new Date().toISOString()
  });
}));

// System health check
router.get('/health', asyncHandler(async (req, res) => {
  const startTime = Date.now();

  try {
    // Test database connection
    const [dbTest] = await pool.execute('SELECT 1 as test');
    const dbLatency = Date.now() - startTime;

    // Get basic system info
    const [userCount] = await pool.execute('SELECT COUNT(*) as count FROM users');
    const [studentCount] = await pool.execute('SELECT COUNT(*) as count FROM students');
    const [teacherCount] = await pool.execute('SELECT COUNT(*) as count FROM teachers');

    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: {
        connected: true,
        latency: `${dbLatency}ms`
      },
      counts: {
        users: userCount[0].count,
        students: studentCount[0].count,
        teachers: teacherCount[0].count
      },
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: '1.0.0'
    });

  } catch (error) {
    logger.error('Health check failed', error);
    
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message,
      database: {
        connected: false
      }
    });
  }
}));

// Create system backup (Admin only)
router.post('/backup', [
  authenticateToken,
  requireRole(['admin']),
  body('includeData').optional().isBoolean().withMessage('includeData must be boolean'),
  body('tables').optional().isArray().withMessage('tables must be an array')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const { includeData = true, tables } = req.body;

  // This is a simplified backup endpoint
  // In a real implementation, you would use mysqldump or similar tools
  
  logger.info('System backup requested', {
    requestedBy: req.user.username,
    includeData,
    tables: tables || 'all'
  });

  // For now, just return backup metadata
  res.json({
    message: 'Backup initiated successfully',
    backupId: `backup_${Date.now()}`,
    timestamp: new Date().toISOString(),
    includeData,
    tables: tables || 'all',
    status: 'in_progress',
    note: 'This is a simplified backup endpoint. In production, implement proper database backup functionality.'
  });
}));

// System maintenance mode (Admin only)
router.post('/maintenance', [
  authenticateToken,
  requireRole(['admin']),
  body('enabled').isBoolean().withMessage('enabled must be boolean'),
  body('message').optional().isLength({ max: 500 }).withMessage('Message too long')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new AppError('Validation failed: ' + errors.array().map(e => e.msg).join(', '), 400);
  }

  const { enabled, message } = req.body;

  // Store maintenance mode in system config
  const maintenanceConfig = {
    enabled,
    message: message || 'System is under maintenance. Please try again later.',
    enabledAt: enabled ? new Date().toISOString() : null,
    enabledBy: enabled ? req.user.username : null
  };

  await pool.execute(
    `INSERT INTO system_config (config_key, config_value) 
     VALUES (?, ?) 
     ON DUPLICATE KEY UPDATE config_value = VALUES(config_value), updated_at = NOW()`,
    ['maintenance_mode', JSON.stringify(maintenanceConfig)]
  );

  logger.warn('Maintenance mode changed', {
    changedBy: req.user.username,
    enabled,
    message
  });

  res.json({
    message: `Maintenance mode ${enabled ? 'enabled' : 'disabled'}`,
    maintenanceMode: maintenanceConfig
  });
}));

// Get maintenance mode status
router.get('/maintenance', asyncHandler(async (req, res) => {
  const [config] = await pool.execute(
    'SELECT config_value FROM system_config WHERE config_key = ?',
    ['maintenance_mode']
  );

  let maintenanceMode = {
    enabled: false,
    message: null,
    enabledAt: null,
    enabledBy: null
  };

  if (config.length > 0) {
    try {
      maintenanceMode = JSON.parse(config[0].config_value);
    } catch (error) {
      logger.warn('Failed to parse maintenance mode configuration');
    }
  }

  res.json({ maintenanceMode });
}));

// Clear system cache (Admin only)
router.post('/cache/clear', [
  authenticateToken,
  requireRole(['admin'])
], asyncHandler(async (req, res) => {
  // In a real implementation, you would clear Redis cache, file cache, etc.
  // For now, just log the action
  
  logger.info('System cache cleared', {
    clearedBy: req.user.username,
    timestamp: new Date().toISOString()
  });

  res.json({
    message: 'System cache cleared successfully',
    timestamp: new Date().toISOString(),
    note: 'This is a placeholder endpoint. Implement actual cache clearing logic.'
  });
}));

module.exports = router;