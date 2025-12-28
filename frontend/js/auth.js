// School Score System - Authentication Module
// Handles user authentication, password changes, and session management

class AuthManager {
  constructor() {
    this.currentUser = null;
    this.token = null;
    this.refreshTimer = null;
  }

  // Initialize authentication
  init() {
    this.loadStoredAuth();
    this.setupTokenRefresh();
  }

  // Load stored authentication data
  loadStoredAuth() {
    const token = localStorage.getItem(CONFIG.STORAGE.AUTH_TOKEN);
    const userData = localStorage.getItem(CONFIG.STORAGE.USER_DATA);

    if (token && userData) {
      try {
        this.token = token;
        this.currentUser = JSON.parse(userData);
        api.setToken(token);
      } catch (error) {
        console.error('Failed to load stored auth data:', error);
        this.clearAuth();
      }
    }
  }

  // Clear authentication data
  clearAuth() {
    this.currentUser = null;
    this.token = null;
    api.setToken(null);
    localStorage.removeItem(CONFIG.STORAGE.AUTH_TOKEN);
    localStorage.removeItem(CONFIG.STORAGE.USER_DATA);
    
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  // Store authentication data
  storeAuth(token, userData) {
    this.token = token;
    this.currentUser = userData;
    api.setToken(token);
    localStorage.setItem(CONFIG.STORAGE.AUTH_TOKEN, token);
    localStorage.setItem(CONFIG.STORAGE.USER_DATA, JSON.stringify(userData));
    
    this.setupTokenRefresh();
  }

  // Setup automatic token refresh
  setupTokenRefresh() {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }

    // Refresh token every 30 minutes
    this.refreshTimer = setInterval(async () => {
      try {
        await this.refreshToken();
      } catch (error) {
        console.warn('Token refresh failed:', error);
        this.handleAuthError();
      }
    }, 30 * 60 * 1000);
  }

  // Refresh authentication token
  async refreshToken() {
    if (!this.token) return;

    try {
      const response = await api.post(API_ENDPOINTS.AUTH.REFRESH);
      this.storeAuth(response.token, this.currentUser);
      console.log('🔄 Token refreshed successfully');
    } catch (error) {
      console.error('Token refresh failed:', error);
      throw error;
    }
  }

  // Verify current token
  async verifyToken() {
    if (!this.token) return false;

    try {
      const response = await api.get(API_ENDPOINTS.AUTH.VERIFY);
      return response.valid;
    } catch (error) {
      console.warn('Token verification failed:', error);
      return false;
    }
  }

  // Handle authentication errors
  handleAuthError() {
    this.clearAuth();
    if (typeof app !== 'undefined' && app.showLoginPage) {
      app.showLoginPage();
      showMessage('loginMessage', CONFIG.MESSAGES.ERRORS.UNAUTHORIZED, 'error');
    }
  }

  // Login user
  async login(username, password) {
    try {
      const response = await api.post(API_ENDPOINTS.AUTH.LOGIN, {
        username: username.trim(),
        password
      });

      this.storeAuth(response.token, response.user);
      
      // Update last login
      await this.updateLastLogin();

      return response.user;
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  }

  // Logout user
  async logout() {
    try {
      if (this.token) {
        await api.post(API_ENDPOINTS.AUTH.LOGOUT);
      }
    } catch (error) {
      console.warn('Logout API call failed:', error);
    } finally {
      this.clearAuth();
    }
  }

  // Change password
  async changePassword(currentPassword, newPassword, confirmPassword) {
    if (newPassword !== confirmPassword) {
      throw new Error('New passwords do not match');
    }

    if (!this.validatePassword(newPassword)) {
      throw new Error('Password must be at least 8 characters with letters and numbers');
    }

    try {
      await api.post(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
        currentPassword,
        newPassword,
        confirmPassword
      });

      return true;
    } catch (error) {
      console.error('Password change failed:', error);
      throw error;
    }
  }

  // Update last login timestamp
  async updateLastLogin() {
    try {
      await api.post(API_ENDPOINTS.AUTH.STATS, {
        action: 'login',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.warn('Failed to update last login:', error);
    }
  }

  // Get user profile
  async getProfile() {
    try {
      const response = await api.get(API_ENDPOINTS.AUTH.PROFILE);
      
      // Update stored user data
      this.currentUser = { ...this.currentUser, ...response.profile };
      localStorage.setItem(CONFIG.STORAGE.USER_DATA, JSON.stringify(this.currentUser));
      
      return response.profile;
    } catch (error) {
      console.error('Failed to get profile:', error);
      throw error;
    }
  }

  // Update user profile
  async updateProfile(profileData) {
    try {
      const response = await api.put(API_ENDPOINTS.AUTH.PROFILE, profileData);
      
      // Update stored user data
      this.currentUser = { ...this.currentUser, ...response.profile };
      localStorage.setItem(CONFIG.STORAGE.USER_DATA, JSON.stringify(this.currentUser));
      
      return response.profile;
    } catch (error) {
      console.error('Failed to update profile:', error);
      throw error;
    }
  }

  // Validate password strength
  validatePassword(password) {
    return CONFIG.VALIDATION.PASSWORD.PATTERN.test(password) && 
           password.length >= CONFIG.VALIDATION.PASSWORD.MIN_LENGTH;
  }

  // Check if user has specific role
  hasRole(role) {
    return this.currentUser && this.currentUser.role === role;
  }

  // Check if user has any of the specified roles
  hasAnyRole(roles) {
    return this.currentUser && roles.includes(this.currentUser.role);
  }

  // Get user's full name
  getUserFullName() {
    if (!this.currentUser) return '';
    
    const profile = this.currentUser.profile;
    if (profile && profile.first_name) {
      return `${profile.first_name} ${profile.middle_name || ''} ${profile.last_name || ''}`.trim();
    }
    
    return this.currentUser.username;
  }

  // Get user's display name
  getUserDisplayName() {
    if (!this.currentUser) return '';
    
    const profile = this.currentUser.profile;
    if (profile && profile.first_name) {
      return profile.first_name;
    }
    
    return this.currentUser.username;
  }

  // Check if user is authenticated
  isAuthenticated() {
    return !!(this.token && this.currentUser);
  }

  // Get current user
  getCurrentUser() {
    return this.currentUser;
  }

  // Get current token
  getToken() {
    return this.token;
  }

  // Format user role for display
  formatRole(role) {
    const roleMap = {
      [CONFIG.ROLES.ADMIN]: 'Administrator',
      [CONFIG.ROLES.REGISTRAR]: 'Registrar',
      [CONFIG.ROLES.TEACHER]: 'Teacher',
      [CONFIG.ROLES.STUDENT]: 'Student'
    };
    
    return roleMap[role] || role;
  }

  // Get role-specific dashboard URL
  getDashboardUrl() {
    if (!this.currentUser) return '#login';
    
    const roleUrlMap = {
      [CONFIG.ROLES.ADMIN]: '#admin',
      [CONFIG.ROLES.REGISTRAR]: '#registrar',
      [CONFIG.ROLES.TEACHER]: '#teacher',
      [CONFIG.ROLES.STUDENT]: '#student'
    };
    
    return roleUrlMap[this.currentUser.role] || '#login';
  }

  // Check session validity
  async checkSession() {
    if (!this.isAuthenticated()) {
      return false;
    }

    try {
      const isValid = await this.verifyToken();
      if (!isValid) {
        this.handleAuthError();
        return false;
      }
      return true;
    } catch (error) {
      this.handleAuthError();
      return false;
    }
  }

  // Handle password reset request
  async requestPasswordReset(username) {
    try {
      await api.post(API_ENDPOINTS.AUTH.RESET_PASSWORD, { username });
      return true;
    } catch (error) {
      console.error('Password reset request failed:', error);
      throw error;
    }
  }

  // Get authentication statistics
  async getAuthStats() {
    try {
      const response = await api.get(API_ENDPOINTS.AUTH.STATS);
      return response.stats;
    } catch (error) {
      console.error('Failed to get auth stats:', error);
      throw error;
    }
  }
}

// Global authentication manager instance
const auth = new AuthManager();

// Initialize authentication when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  auth.init();
});

// Global functions for backward compatibility
function getCurrentUser() {
  return auth.getCurrentUser();
}

function isAuthenticated() {
  return auth.isAuthenticated();
}

function hasRole(role) {
  return auth.hasRole(role);
}

function hasAnyRole(roles) {
  return auth.hasAnyRole(roles);
}

function getUserFullName() {
  return auth.getUserFullName();
}

function getUserDisplayName() {
  return auth.getUserDisplayName();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AuthManager, auth };
}

// Global access
window.auth = auth;