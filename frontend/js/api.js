// School Score System - API Client
// This module handles all communication with the backend API

class APIClient {
  constructor() {
    this.baseURL = CONFIG.API.BASE_URL;
    this.timeout = CONFIG.API.TIMEOUT;
    this.retryAttempts = CONFIG.API.RETRY_ATTEMPTS;
    this.retryDelay = CONFIG.API.RETRY_DELAY;
    this.token = localStorage.getItem(CONFIG.STORAGE.AUTH_TOKEN);
  }

  // Set authentication token
  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem(CONFIG.STORAGE.AUTH_TOKEN, token);
    } else {
      localStorage.removeItem(CONFIG.STORAGE.AUTH_TOKEN);
    }
  }

  // Get authentication headers
  getHeaders() {
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
    
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    
    return headers;
  }

  // Create AbortController for request timeout
  createAbortController() {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);
    
    return { controller, timeoutId };
  }

  // Sleep function for retry delays
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Generic API request method with retry logic
  async request(endpoint, options = {}, attempt = 1) {
    const url = `${this.baseURL}${endpoint}`;
    const { controller, timeoutId } = this.createAbortController();
    
    const config = {
      headers: this.getHeaders(),
      signal: controller.signal,
      ...options
    };

    try {
      if (CONFIG.DEBUG.SHOW_API_CALLS) {
        console.log(`🌐 API ${options.method || 'GET'}: ${endpoint}`, {
          attempt,
          body: options.body ? JSON.parse(options.body) : undefined
        });
      }

      const response = await fetch(url, config);
      clearTimeout(timeoutId);

      // Handle different response types
      let data;
      const contentType = response.headers.get('content-type');
      
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        const error = new Error(data.message || data.error || `HTTP ${response.status}`);
        error.status = response.status;
        error.data = data;
        throw error;
      }

      if (CONFIG.DEBUG.SHOW_API_CALLS) {
        console.log(`✅ API Success: ${endpoint}`, data);
      }

      return data;

    } catch (error) {
      clearTimeout(timeoutId);

      // Handle specific error types
      if (error.name === 'AbortError') {
        error.message = 'Request timeout. Please try again.';
      } else if (!navigator.onLine) {
        error.message = 'No internet connection. Please check your network.';
      }

      // Handle authentication errors
      if (error.status === 401) {
        this.handleAuthError();
        error.message = CONFIG.MESSAGES.ERRORS.UNAUTHORIZED;
      } else if (error.status === 403) {
        error.message = CONFIG.MESSAGES.ERRORS.FORBIDDEN;
      } else if (error.status === 404) {
        error.message = CONFIG.MESSAGES.ERRORS.NOT_FOUND;
      } else if (error.status >= 500) {
        error.message = CONFIG.MESSAGES.ERRORS.SERVER;
      }

      // Retry logic for network errors
      if (attempt < this.retryAttempts && this.shouldRetry(error)) {
        console.warn(`🔄 Retrying API request (${attempt}/${this.retryAttempts}):`, endpoint);
        await this.sleep(this.retryDelay * attempt);
        return this.request(endpoint, options, attempt + 1);
      }

      if (CONFIG.DEBUG.SHOW_API_CALLS) {
        console.error(`❌ API Error: ${endpoint}`, error);
      }

      throw error;
    }
  }

  // Determine if request should be retried
  shouldRetry(error) {
    // Retry on network errors, timeouts, and 5xx server errors
    return (
      error.name === 'AbortError' ||
      error.name === 'TypeError' ||
      !navigator.onLine ||
      (error.status >= 500 && error.status < 600)
    );
  }

  // Handle authentication errors
  handleAuthError() {
    this.setToken(null);
    localStorage.removeItem(CONFIG.STORAGE.USER_DATA);
    
    // Redirect to login if not already there
    if (window.location.hash !== '#login') {
      showPage('loginPage');
      showMessage('loginMessage', CONFIG.MESSAGES.ERRORS.UNAUTHORIZED, 'error');
    }
  }

  // GET request
  async get(endpoint, params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const url = queryString ? `${endpoint}?${queryString}` : endpoint;
    
    return this.request(url, {
      method: 'GET'
    });
  }

  // POST request
  async post(endpoint, data = {}) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // PUT request
  async put(endpoint, data = {}) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  // DELETE request
  async delete(endpoint) {
    return this.request(endpoint, {
      method: 'DELETE'
    });
  }

  // PATCH request
  async patch(endpoint, data = {}) {
    return this.request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  // File upload request
  async upload(endpoint, formData) {
    const { controller, timeoutId } = this.createAbortController();
    
    const config = {
      method: 'POST',
      headers: {
        'Authorization': this.token ? `Bearer ${this.token}` : undefined
      },
      body: formData,
      signal: controller.signal
    };

    try {
      const response = await fetch(`${this.baseURL}${endpoint}`, config);
      clearTimeout(timeoutId);
      
      const data = await response.json();
      
      if (!response.ok) {
        const error = new Error(data.message || data.error || `HTTP ${response.status}`);
        error.status = response.status;
        error.data = data;
        throw error;
      }
      
      return data;
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  // Batch request (multiple requests in parallel)
  async batch(requests) {
    try {
      const promises = requests.map(({ method, endpoint, data }) => {
        switch (method.toLowerCase()) {
          case 'get':
            return this.get(endpoint, data);
          case 'post':
            return this.post(endpoint, data);
          case 'put':
            return this.put(endpoint, data);
          case 'delete':
            return this.delete(endpoint);
          default:
            throw new Error(`Unsupported method: ${method}`);
        }
      });

      const results = await Promise.allSettled(promises);
      
      return results.map((result, index) => ({
        success: result.status === 'fulfilled',
        data: result.status === 'fulfilled' ? result.value : null,
        error: result.status === 'rejected' ? result.reason : null,
        request: requests[index]
      }));
    } catch (error) {
      console.error('Batch request failed:', error);
      throw error;
    }
  }

  // Health check
  async healthCheck() {
    try {
      const response = await fetch(`${this.baseURL.replace('/api', '')}/health`);
      return response.ok;
    } catch (error) {
      return false;
    }
  }

  // Get API status
  async getStatus() {
    try {
      const health = await this.healthCheck();
      const latency = await this.measureLatency();
      
      return {
        healthy: health,
        latency,
        online: navigator.onLine,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        healthy: false,
        latency: null,
        online: navigator.onLine,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Measure API latency
  async measureLatency() {
    const start = performance.now();
    try {
      await this.healthCheck();
      return Math.round(performance.now() - start);
    } catch (error) {
      return null;
    }
  }
}

// API Endpoints
const API_ENDPOINTS = {
  // Authentication
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    PROFILE: '/auth/profile',
    CHANGE_PASSWORD: '/auth/change-password',
    VERIFY: '/auth/verify',
    REFRESH: '/auth/refresh',
    STATS: '/auth/stats'
  },

  // Students
  STUDENTS: {
    LIST: '/students',
    CREATE: '/students',
    GET: (id) => `/students/${id}`,
    UPDATE: (id) => `/students/${id}`,
    DELETE: (id) => `/students/${id}`,
    SCORES: (id) => `/students/${id}/scores`,
    BULK_DELETE: '/students/bulk-delete'
  },

  // Teachers
  TEACHERS: {
    LIST: '/teachers',
    CREATE: '/teachers',
    GET: (id) => `/teachers/${id}`,
    UPDATE: (id) => `/teachers/${id}`,
    DELETE: (id) => `/teachers/${id}`,
    ASSIGNMENTS: (id) => id === 'me' ? '/teachers/my-assignments' : `/teachers/${id}/assignments`,
    BULK_DELETE: '/teachers/bulk-delete'
  },

  // Registrars
  REGISTRARS: {
    LIST: '/registrars',
    CREATE: '/registrars',
    GET: (id) => `/registrars/${id}`,
    UPDATE: (id) => `/registrars/${id}`,
    DELETE: (id) => `/registrars/${id}`,
    BULK_DELETE: '/registrars/bulk-delete'
  },

  // Admin endpoints
  ADMIN: {
    USERS: '/admin/users',
    STATS: '/admin/stats',
    LOGS: '/admin/logs',
    BACKUP: '/admin/backup',
    RESTORE: '/admin/restore'
  },

  // Registrar endpoints
  REGISTRAR: {
    STUDENTS: '/registrar/students',
    TEACHERS: '/registrar/teachers',
    PENDING: '/registrar/pending-registrations',
    STATS: '/registrar/stats',
    PROMOTE: '/registrar/promote'
  },

  // Scores
  SCORES: {
    LIST: '/scores',
    CREATE: '/scores',
    BATCH_CREATE: '/scores/batch',
    GET: (id) => `/scores/${id}`,
    UPDATE: (id) => `/scores/${id}`,
    DELETE: (id) => `/scores/${id}`,
    MY_SCORES: '/scores/my-scores',
    STUDENT: (studentId) => `/scores/student/${studentId}`,
    CLASS_SCORES: '/scores/class',
    EXPORT: '/scores/export'
  },

  // Comments
  COMMENTS: {
    LIST: '/comments',
    CREATE: '/comments',
    GET: (id) => `/comments/${id}`,
    UPDATE: (id) => `/comments/${id}`,
    DELETE: (id) => `/comments/${id}`,
    MY_COMMENTS: '/comments/my-comments',
    RESPOND: (id) => `/comments/${id}/respond`
  },

  // System
  SYSTEM: {
    CONFIG: '/system/config',
    SECTIONS: '/system/sections',
    SUBJECTS: '/system/subjects',
    PERMISSIONS: '/system/permissions',
    STATS: '/system/stats',
    LOGS: '/system/logs',
    BACKUP: '/system/backup',
    RESTORE: '/system/restore'
  },

  // Reports
  REPORTS: {
    STUDENT_PERFORMANCE: '/reports/student-performance',
    CLASS_SUMMARY: '/reports/class-summary',
    GRADE_DISTRIBUTION: '/reports/grade-distribution',
    BEHAVIOR_SUMMARY: '/reports/behavior-summary',
    ADMIN: '/reports/admin',
    REGISTRAR: '/reports/registrar',
    EXPORT: '/reports/export'
  }
};

// Create global API client instance
const api = new APIClient();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { APIClient, API_ENDPOINTS, api };
}

// Global access
window.api = api;
window.API_ENDPOINTS = API_ENDPOINTS;