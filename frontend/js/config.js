// School Score System - Configuration
// This file contains all configuration settings for the frontend application

const CONFIG = {
  // API Configuration
  API: {
    BASE_URL: 'http://localhost:3000/api',
    TIMEOUT: 30000, // 30 seconds
    RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 1000 // 1 second
  },

  // Application Settings
  APP: {
    NAME: 'School Score System',
    VERSION: '1.0.0',
    ENVIRONMENT: 'development'
  },

  // UI Configuration
  UI: {
    PAGE_SIZE: 10,
    DEBOUNCE_DELAY: 300,
    ANIMATION_DURATION: 300,
    TOAST_DURATION: 5000
  },

  // Academic Configuration
  ACADEMIC: {
    GRADES: [9, 10, 11, 12],
    TERMS: ['Term 1', 'Term 2'],
    EXAM_TYPES: ['Quiz', 'Assignment', 'Midterm', 'Final'],
    BEHAVIOR_GRADES: ['A', 'B', 'C', 'D', 'E'],
    STREAMS: ['Natural Science', 'Social Science'],
    SECTIONS: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
    PASSING_GRADE: 50,
    MAX_SCORE: 100,
    MIN_SCORE: 0
  },

  // Grade-specific subjects (will be loaded from API)
  SUBJECTS: {
    9: ['Mathematics', 'English', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography', 'Computer', 'Civics'],
    10: ['Mathematics', 'English', 'Chemistry', 'Biology', 'Geography', 'History', 'Economics', 'Computer', 'Physical Education'],
    11: {
      'Natural Science': ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Computer'],
      'Social Science': ['History', 'Geography', 'Economics', 'English', 'Civics', 'Computer']
    },
    12: {
      'Natural Science': ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Computer'],
      'Social Science': ['History', 'Geography', 'Business', 'English', 'Civics', 'Computer']
    }
  },

  // User Roles and Permissions
  ROLES: {
    ADMIN: 'admin',
    REGISTRAR: 'registrar',
    TEACHER: 'teacher',
    STUDENT: 'student'
  },

  // Default permissions (will be loaded from API)
  PERMISSIONS: {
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
  },

  // Validation Rules
  VALIDATION: {
    USERNAME: {
      MIN_LENGTH: 3,
      MAX_LENGTH: 50,
      PATTERN: /^[a-zA-Z0-9._-]+$/
    },
    PASSWORD: {
      MIN_LENGTH: 8,
      MAX_LENGTH: 128,
      PATTERN: /^(?=.*[a-zA-Z])(?=.*\d)/
    },
    NAME: {
      MIN_LENGTH: 1,
      MAX_LENGTH: 50,
      PATTERN: /^[a-zA-Z\s]+$/
    },
    PHONE: {
      PATTERN: /^\+?[\d\s\-\(\)]{10,20}$/
    },
    EMAIL: {
      PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },
    SCORE: {
      MIN: 0,
      MAX: 100,
      PATTERN: /^\d{1,3}$/
    }
  },

  // Storage Keys
  STORAGE: {
    AUTH_TOKEN: 'authToken',
    USER_DATA: 'currentUser',
    PREFERENCES: 'userPreferences',
    CACHE_PREFIX: 'sss_cache_',
    CACHE_EXPIRY: 5 * 60 * 1000 // 5 minutes
  },

  // Error Messages
  MESSAGES: {
    ERRORS: {
      NETWORK: 'Network error. Please check your connection and try again.',
      UNAUTHORIZED: 'Your session has expired. Please log in again.',
      FORBIDDEN: 'You do not have permission to perform this action.',
      NOT_FOUND: 'The requested resource was not found.',
      VALIDATION: 'Please check your input and try again.',
      SERVER: 'Server error. Please try again later.',
      UNKNOWN: 'An unexpected error occurred. Please try again.'
    },
    SUCCESS: {
      LOGIN: 'Login successful!',
      LOGOUT: 'Logged out successfully.',
      SAVE: 'Changes saved successfully.',
      DELETE: 'Item deleted successfully.',
      CREATE: 'Item created successfully.',
      UPDATE: 'Item updated successfully.'
    },
    LOADING: {
      DEFAULT: 'Loading...',
      SAVING: 'Saving...',
      DELETING: 'Deleting...',
      SUBMITTING: 'Submitting...'
    }
  },

  // Feature Flags
  FEATURES: {
    OFFLINE_MODE: false,
    DARK_MODE: false,
    NOTIFICATIONS: true,
    AUTO_SAVE: true,
    EXPORT_PDF: false,
    BULK_OPERATIONS: true,
    ADVANCED_SEARCH: true
  },

  // Development Settings
  DEBUG: {
    ENABLED: true,
    LOG_LEVEL: 'info', // 'debug', 'info', 'warn', 'error'
    SHOW_API_CALLS: true,
    MOCK_DATA: false
  }
};

// Freeze the configuration to prevent accidental modifications
Object.freeze(CONFIG);

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}

// Global access
window.CONFIG = CONFIG;