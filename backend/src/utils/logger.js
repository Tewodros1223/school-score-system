const fs = require('fs');
const path = require('path');

// Ensure logs directory exists
const logsDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const LOG_LEVELS = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3
};

const LOG_COLORS = {
  ERROR: '\x1b[31m', // Red
  WARN: '\x1b[33m',  // Yellow
  INFO: '\x1b[36m',  // Cyan
  DEBUG: '\x1b[37m', // White
  RESET: '\x1b[0m'
};

class Logger {
  constructor() {
    this.logLevel = LOG_LEVELS[process.env.LOG_LEVEL?.toUpperCase()] ?? LOG_LEVELS.INFO;
    this.logFile = process.env.LOG_FILE || path.join(logsDir, 'app.log');
    this.enableConsole = process.env.NODE_ENV !== 'test';
  }

  formatMessage(level, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] ${level}: ${message}${metaStr}`;
  }

  writeToFile(formattedMessage) {
    try {
      fs.appendFileSync(this.logFile, formattedMessage + '\n');
    } catch (error) {
      console.error('Failed to write to log file:', error.message);
    }
  }

  writeToConsole(level, formattedMessage) {
    if (!this.enableConsole) return;
    
    const color = LOG_COLORS[level] || LOG_COLORS.RESET;
    const coloredMessage = `${color}${formattedMessage}${LOG_COLORS.RESET}`;
    
    if (level === 'ERROR') {
      console.error(coloredMessage);
    } else if (level === 'WARN') {
      console.warn(coloredMessage);
    } else {
      console.log(coloredMessage);
    }
  }

  log(level, message, meta = {}) {
    if (LOG_LEVELS[level] > this.logLevel) return;

    const formattedMessage = this.formatMessage(level, message, meta);
    
    // Write to console
    this.writeToConsole(level, formattedMessage);
    
    // Write to file
    this.writeToFile(formattedMessage);
  }

  error(message, meta = {}) {
    // Handle Error objects
    if (message instanceof Error) {
      meta = { ...meta, stack: message.stack };
      message = message.message;
    }
    this.log('ERROR', message, meta);
  }

  warn(message, meta = {}) {
    this.log('WARN', message, meta);
  }

  info(message, meta = {}) {
    this.log('INFO', message, meta);
  }

  debug(message, meta = {}) {
    this.log('DEBUG', message, meta);
  }

  // HTTP request logging
  logRequest(req, res, responseTime) {
    const { method, url, ip } = req;
    const { statusCode } = res;
    const userAgent = req.get('User-Agent') || 'Unknown';
    
    this.info('HTTP Request', {
      method,
      url,
      statusCode,
      responseTime: `${responseTime}ms`,
      ip,
      userAgent: userAgent.substring(0, 100) // Truncate long user agents
    });
  }

  // Database query logging
  logQuery(query, params, executionTime) {
    if (this.logLevel >= LOG_LEVELS.DEBUG) {
      this.debug('Database Query', {
        query: query.substring(0, 200) + (query.length > 200 ? '...' : ''),
        params: params?.length > 0 ? params : undefined,
        executionTime: `${executionTime}ms`
      });
    }
  }

  // Authentication logging
  logAuth(action, username, ip, success = true, reason = null) {
    const level = success ? 'INFO' : 'WARN';
    const message = `Authentication ${action}: ${username}`;
    const meta = { ip, success };
    
    if (!success && reason) {
      meta.reason = reason;
    }
    
    this.log(level, message, meta);
  }

  // Security event logging
  logSecurity(event, details = {}) {
    this.warn(`Security Event: ${event}`, details);
  }

  // Performance logging
  logPerformance(operation, duration, details = {}) {
    const level = duration > 1000 ? 'WARN' : 'INFO'; // Warn if operation takes > 1s
    this.log(level, `Performance: ${operation} took ${duration}ms`, details);
  }

  // Cleanup old log files
  cleanup(retentionDays = 30) {
    try {
      const files = fs.readdirSync(logsDir);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      files.forEach(file => {
        const filePath = path.join(logsDir, file);
        const stats = fs.statSync(filePath);
        
        if (stats.mtime < cutoffDate) {
          fs.unlinkSync(filePath);
          this.info(`Cleaned up old log file: ${file}`);
        }
      });
    } catch (error) {
      this.error('Failed to cleanup log files:', error);
    }
  }
}

// Create singleton instance
const logger = new Logger();

// Cleanup old logs on startup (in production)
if (process.env.NODE_ENV === 'production') {
  logger.cleanup();
}

module.exports = logger;