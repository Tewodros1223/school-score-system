const logger = require('../utils/logger');

// Custom error class for application errors
class AppError extends Error {
  constructor(message, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.name = this.constructor.name;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Database error handler
const handleDatabaseError = (error) => {
  logger.error('Database error:', { 
    code: error.code, 
    errno: error.errno,
    sqlMessage: error.sqlMessage,
    sql: error.sql?.substring(0, 100) + '...'
  });

  switch (error.code) {
    case 'ER_DUP_ENTRY':
      return new AppError('Duplicate entry. This record already exists.', 409);
    
    case 'ER_NO_REFERENCED_ROW_2':
      return new AppError('Referenced record does not exist.', 400);
    
    case 'ER_ROW_IS_REFERENCED_2':
      return new AppError('Cannot delete record. It is referenced by other records.', 400);
    
    case 'ER_DATA_TOO_LONG':
      return new AppError('Data too long for field.', 400);
    
    case 'ER_BAD_NULL_ERROR':
      return new AppError('Required field cannot be null.', 400);
    
    case 'ER_PARSE_ERROR':
      return new AppError('Database query syntax error.', 500);
    
    case 'ECONNREFUSED':
      return new AppError('Database connection refused.', 503);
    
    case 'ETIMEDOUT':
      return new AppError('Database operation timed out.', 504);
    
    default:
      return new AppError('Database operation failed.', 500);
  }
};

// JWT error handler
const handleJWTError = (error) => {
  if (error.name === 'JsonWebTokenError') {
    return new AppError('Invalid token. Please log in again.', 401);
  }
  
  if (error.name === 'TokenExpiredError') {
    return new AppError('Token expired. Please log in again.', 401);
  }
  
  return new AppError('Authentication failed.', 401);
};

// Validation error handler
const handleValidationError = (error) => {
  if (error.errors && Array.isArray(error.errors)) {
    const messages = error.errors.map(err => err.msg || err.message).join(', ');
    return new AppError(`Validation failed: ${messages}`, 400);
  }
  
  return new AppError('Validation failed.', 400);
};

// Send error response in development
const sendErrorDev = (err, req, res) => {
  logger.error('Development Error:', {
    error: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  res.status(err.statusCode || 500).json({
    status: 'error',
    error: err.message,
    stack: err.stack,
    details: {
      url: req.originalUrl,
      method: req.method,
      timestamp: new Date().toISOString()
    }
  });
};

// Send error response in production
const sendErrorProd = (err, req, res) => {
  // Log all errors
  logger.error('Production Error:', {
    error: err.message,
    statusCode: err.statusCode,
    isOperational: err.isOperational,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userId: req.user?.id,
    username: req.user?.username
  });

  // Only send operational errors to client
  if (err.isOperational) {
    res.status(err.statusCode).json({
      status: 'error',
      message: err.message,
      timestamp: new Date().toISOString()
    });
  } else {
    // Programming or unknown errors: don't leak error details
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong. Please try again later.',
      timestamp: new Date().toISOString()
    });
  }
};

// Main error handling middleware
const errorHandler = (err, req, res, next) => {
  // Set default error properties
  err.statusCode = err.statusCode || 500;
  err.isOperational = err.isOperational !== undefined ? err.isOperational : false;

  let error = { ...err };
  error.message = err.message;

  // Handle specific error types
  if (err.code && err.code.startsWith('ER_')) {
    error = handleDatabaseError(err);
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    error = handleJWTError(err);
  } else if (err.name === 'ValidationError' || (err.errors && Array.isArray(err.errors))) {
    error = handleValidationError(err);
  } else if (err.name === 'CastError') {
    error = new AppError('Invalid data format.', 400);
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    error = new AppError('File too large.', 413);
  } else if (err.type === 'entity.parse.failed') {
    error = new AppError('Invalid JSON format.', 400);
  }

  // Send appropriate error response
  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, req, res);
  } else {
    sendErrorProd(error, req, res);
  }
};

// Async error wrapper
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// 404 handler
const notFound = (req, res, next) => {
  const error = new AppError(`Not found - ${req.originalUrl}`, 404);
  next(error);
};

module.exports = {
  AppError,
  errorHandler,
  asyncHandler,
  notFound
};