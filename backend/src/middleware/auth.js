const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const logger = require('../utils/logger');

// Verify JWT token
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    logger.logAuth('token_missing', 'unknown', req.ip, false, 'No token provided');
    return res.status(401).json({ 
      error: 'Access token required',
      message: 'Please provide a valid authentication token'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Verify user still exists and is active
    const [users] = await pool.execute(
      'SELECT id, username, role, is_active FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (users.length === 0) {
      logger.logAuth('user_not_found', decoded.username || 'unknown', req.ip, false, 'User not found');
      return res.status(401).json({ 
        error: 'Invalid token',
        message: 'User account not found'
      });
    }

    const user = users[0];

    if (!user.is_active) {
      logger.logAuth('user_inactive', user.username, req.ip, false, 'Account deactivated');
      return res.status(401).json({ 
        error: 'Account deactivated',
        message: 'Your account has been deactivated. Please contact an administrator.'
      });
    }

    // Add user info to request
    req.user = {
      id: user.id,
      username: user.username,
      role: user.role
    };
    
    // Log successful authentication
    logger.logAuth('token_verified', user.username, req.ip, true);
    
    next();
  } catch (error) {
    let errorMessage = 'Invalid or expired token';
    let logReason = 'Token verification failed';

    if (error.name === 'TokenExpiredError') {
      errorMessage = 'Token has expired';
      logReason = 'Token expired';
    } else if (error.name === 'JsonWebTokenError') {
      errorMessage = 'Invalid token format';
      logReason = 'Invalid token format';
    }

    logger.logAuth('token_invalid', 'unknown', req.ip, false, logReason);
    logger.debug('Token verification error:', { error: error.message });

    return res.status(403).json({ 
      error: 'Authentication failed',
      message: errorMessage
    });
  }
};

// Check if user has required role(s)
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      logger.logSecurity('unauthorized_access_attempt', { 
        ip: req.ip, 
        url: req.originalUrl,
        reason: 'No user in request'
      });
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Please log in to access this resource'
      });
    }

    const userRoles = Array.isArray(roles) ? roles : [roles];
    
    if (!userRoles.includes(req.user.role)) {
      logger.logSecurity('insufficient_permissions', {
        username: req.user.username,
        userRole: req.user.role,
        requiredRoles: userRoles,
        ip: req.ip,
        url: req.originalUrl
      });

      return res.status(403).json({ 
        error: 'Insufficient permissions',
        message: `This action requires one of the following roles: ${userRoles.join(', ')}`,
        userRole: req.user.role
      });
    }

    next();
  };
};

// Get user profile data based on role
const getUserProfile = async (userId, role) => {
  try {
    let query, table;
    
    switch (role) {
      case 'student':
        query = 'SELECT * FROM student_details WHERE user_id = ?';
        break;
      case 'teacher':
        query = 'SELECT * FROM teacher_details WHERE user_id = ?';
        break;
      case 'registrar':
        query = 'SELECT * FROM registrar_details WHERE user_id = ?';
        break;
      case 'admin':
        return { 
          id: userId, 
          role: 'admin', 
          name: 'System Administrator',
          permissions: 'all'
        };
      default:
        throw new Error(`Invalid role: ${role}`);
    }

    const [rows] = await pool.execute(query, [userId]);
    
    if (rows.length === 0) {
      logger.warn(`Profile not found for user ${userId} with role ${role}`);
      return null;
    }

    return rows[0];
  } catch (error) {
    logger.error('Error fetching user profile:', { userId, role, error: error.message });
    throw error;
  }
};

// Get user's assigned classes (for teachers)
const getTeacherAssignments = async (teacherId) => {
  try {
    const [assignments] = await pool.execute(`
      SELECT 
        ta.grade,
        ta.section,
        ta.subject,
        ta.stream,
        ta.academic_year,
        COUNT(s.id) as student_count
      FROM teacher_assignments ta
      LEFT JOIN students s ON s.grade = ta.grade 
        AND s.section = ta.section 
        AND (ta.stream IS NULL OR s.stream = ta.stream)
      WHERE ta.teacher_id = ? AND ta.academic_year = YEAR(NOW())
      GROUP BY ta.grade, ta.section, ta.subject, ta.stream, ta.academic_year
      ORDER BY ta.grade, ta.section
    `, [teacherId]);

    return assignments;
  } catch (error) {
    logger.error('Error fetching teacher assignments:', { teacherId, error: error.message });
    throw error;
  }
};

// Check if teacher is assigned to specific class
const verifyTeacherAssignment = async (teacherId, grade, section, subject, stream = null) => {
  try {
    const [assignments] = await pool.execute(`
      SELECT id FROM teacher_assignments 
      WHERE teacher_id = ? AND grade = ? AND section = ? AND subject = ?
        AND (stream IS NULL OR stream = ?) AND academic_year = YEAR(NOW())
    `, [teacherId, grade, section, subject, stream]);

    return assignments.length > 0;
  } catch (error) {
    logger.error('Error verifying teacher assignment:', { 
      teacherId, grade, section, subject, stream, error: error.message 
    });
    return false;
  }
};

// Middleware to check teacher assignment for score-related operations
const requireTeacherAssignment = async (req, res, next) => {
  if (req.user.role !== 'teacher') {
    return next(); // Skip check for non-teachers
  }

  const { grade, section, subject, stream } = req.body;
  
  if (!grade || !section || !subject) {
    return res.status(400).json({
      error: 'Missing required fields',
      message: 'Grade, section, and subject are required'
    });
  }

  try {
    // Get teacher's profile to get the actual teacher ID
    const profile = await getUserProfile(req.user.id, 'teacher');
    if (!profile) {
      return res.status(404).json({
        error: 'Teacher profile not found',
        message: 'Unable to verify teacher assignments'
      });
    }

    const isAssigned = await verifyTeacherAssignment(
      profile.id, grade, section, subject, stream
    );

    if (!isAssigned) {
      logger.logSecurity('unauthorized_class_access', {
        username: req.user.username,
        teacherId: profile.id,
        grade, section, subject, stream,
        ip: req.ip
      });

      return res.status(403).json({
        error: 'Not authorized for this class',
        message: 'You are not assigned to teach this subject for this class'
      });
    }

    // Add teacher profile to request for use in route handlers
    req.teacherProfile = profile;
    next();
  } catch (error) {
    logger.error('Error checking teacher assignment:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: 'Unable to verify teacher assignment'
    });
  }
};

// Rate limiting for sensitive operations
const createSensitiveOperationLimiter = (windowMs = 15 * 60 * 1000, max = 10) => {
  const attempts = new Map();

  return (req, res, next) => {
    const key = `${req.ip}-${req.user?.id || 'anonymous'}`;
    const now = Date.now();
    const windowStart = now - windowMs;

    // Clean old attempts
    const userAttempts = attempts.get(key) || [];
    const recentAttempts = userAttempts.filter(time => time > windowStart);

    if (recentAttempts.length >= max) {
      logger.logSecurity('rate_limit_exceeded', {
        ip: req.ip,
        userId: req.user?.id,
        username: req.user?.username,
        attempts: recentAttempts.length,
        url: req.originalUrl
      });

      return res.status(429).json({
        error: 'Too many attempts',
        message: 'Please wait before trying again',
        retryAfter: Math.ceil((recentAttempts[0] + windowMs - now) / 1000)
      });
    }

    // Record this attempt
    recentAttempts.push(now);
    attempts.set(key, recentAttempts);

    next();
  };
};

module.exports = {
  authenticateToken,
  requireRole,
  getUserProfile,
  getTeacherAssignments,
  verifyTeacherAssignment,
  requireTeacherAssignment,
  createSensitiveOperationLimiter
};