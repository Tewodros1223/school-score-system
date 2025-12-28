// School Score System - Main Application
// This is the main entry point for the frontend application

class SchoolScoreApp {
  constructor() {
    this.currentUser = null;
    this.currentPage = null;
    this.isInitialized = false;
    this.systemConfig = null;
  }

  // Initialize the application
  async init() {
    try {
      console.log('🚀 Initializing School Score System...');
      
      // Show loading screen
      this.showLoadingScreen();
      
      // Set up event listeners
      this.setupEventListeners();
      
      // Check API health
      const isHealthy = await api.healthCheck();
      if (!isHealthy) {
        console.warn('⚠️ API health check failed');
      }
      
      // Load system configuration
      await this.loadSystemConfig();
      
      // Check for existing authentication
      await this.checkAuthentication();
      
      // Initialize UI components
      this.initializeUI();
      
      // Set up periodic tasks
      this.setupPeriodicTasks();
      
      this.isInitialized = true;
      console.log('✅ Application initialized successfully');
      
    } catch (error) {
      console.error('❌ Application initialization failed:', error);
      this.showError('Failed to initialize application. Please refresh the page.');
    } finally {
      // Hide loading screen
      this.hideLoadingScreen();
    }
  }

  // Show loading screen
  showLoadingScreen() {
    const loadingScreen = document.getElementById('loadingScreen');
    if (loadingScreen) {
      loadingScreen.style.display = 'flex';
    }
  }

  // Hide loading screen
  hideLoadingScreen() {
    const loadingScreen = document.getElementById('loadingScreen');
    if (loadingScreen) {
      setTimeout(() => {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
          loadingScreen.style.display = 'none';
        }, 300);
      }, 500);
    }
  }

  // Load system configuration from API
  async loadSystemConfig() {
    try {
      // Try to load from API, fallback to default config
      try {
        this.systemConfig = await api.get(API_ENDPOINTS.SYSTEM.CONFIG);
        
        // Update CONFIG with server values
        if (this.systemConfig.subjects) {
          CONFIG.SUBJECTS = this.systemConfig.subjects;
        }
        if (this.systemConfig.sections) {
          CONFIG.ACADEMIC.SECTIONS = this.systemConfig.sections;
        }
        if (this.systemConfig.permissions) {
          CONFIG.PERMISSIONS = this.systemConfig.permissions;
        }
        
        console.log('📋 System configuration loaded from server');
      } catch (error) {
        console.warn('⚠️ Using default configuration:', error.message);
        this.systemConfig = {
          subjects: CONFIG.SUBJECTS,
          sections: CONFIG.ACADEMIC.SECTIONS,
          permissions: CONFIG.PERMISSIONS
        };
      }
    } catch (error) {
      console.error('Failed to load system configuration:', error);
      throw error;
    }
  }

  // Check for existing authentication
  async checkAuthentication() {
    const token = localStorage.getItem(CONFIG.STORAGE.AUTH_TOKEN);
    const userData = localStorage.getItem(CONFIG.STORAGE.USER_DATA);
    
    if (token && userData) {
      try {
        // Verify token is still valid
        const response = await api.get(API_ENDPOINTS.AUTH.VERIFY);
        
        if (response.valid) {
          this.currentUser = JSON.parse(userData);
          api.setToken(token);
          
          console.log('🔐 User authenticated:', this.currentUser.username);
          this.showDashboard();
          return;
        }
      } catch (error) {
        console.warn('Token verification failed:', error.message);
      }
    }
    
    // Clear invalid authentication data
    this.clearAuthentication();
    this.showLoginPage();
  }

  // Clear authentication data
  clearAuthentication() {
    this.currentUser = null;
    api.setToken(null);
    localStorage.removeItem(CONFIG.STORAGE.AUTH_TOKEN);
    localStorage.removeItem(CONFIG.STORAGE.USER_DATA);
  }

  // Show login page
  showLoginPage() {
    this.showPage('loginPage');
    this.updateHeader();
    
    // Focus on username field
    setTimeout(() => {
      const usernameField = document.getElementById('username');
      if (usernameField) {
        usernameField.focus();
      }
    }, 100);
  }

  // Show appropriate dashboard based on user role
  showDashboard() {
    if (!this.currentUser) {
      this.showLoginPage();
      return;
    }

    const rolePageMap = {
      [CONFIG.ROLES.ADMIN]: 'adminPage',
      [CONFIG.ROLES.REGISTRAR]: 'registrarPage',
      [CONFIG.ROLES.TEACHER]: 'teacherPage',
      [CONFIG.ROLES.STUDENT]: 'studentPage'
    };

    const pageId = rolePageMap[this.currentUser.role];
    if (pageId) {
      this.showPage(pageId);
      this.initializeDashboard();
    } else {
      console.error('Unknown user role:', this.currentUser.role);
      this.showLoginPage();
    }
  }

  // Show specific page
  showPage(pageId) {
    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
      page.classList.add('hidden');
    });

    // Show target page
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
      targetPage.classList.remove('hidden');
      targetPage.classList.add('fade-in');
      this.currentPage = pageId;
    }

    // Update header
    this.updateHeader();
    
    console.log('📄 Showing page:', pageId);
  }

  // Update header based on current state
  updateHeader() {
    const userGreeting = document.getElementById('userGreeting');
    const mobileNav = document.getElementById('mobileNav');
    
    if (this.currentUser) {
      // Show user greeting
      if (userGreeting) {
        userGreeting.textContent = `Welcome, ${this.currentUser.profile?.first_name || this.currentUser.username}`;
        userGreeting.style.display = 'block';
      }
      
      // Update navigation
      this.updateNavigation();
    } else {
      // Hide user greeting
      if (userGreeting) {
        userGreeting.style.display = 'none';
      }
      
      // Clear navigation
      if (mobileNav) {
        mobileNav.innerHTML = '';
      }
    }
  }

  // Update navigation menu
  updateNavigation() {
    const mobileNav = document.getElementById('mobileNav');
    if (!mobileNav || !this.currentUser) return;

    const navItems = this.getNavigationItems();
    
    mobileNav.innerHTML = navItems.map(item => 
      `<a href="#" onclick="app.handleNavigation('${item.action}')">${item.label}</a>`
    ).join('');
  }

  // Get navigation items based on user role
  getNavigationItems() {
    const baseItems = [
      { label: 'Dashboard', action: 'dashboard' },
      { label: 'My Profile', action: 'profile' }
    ];

    const roleSpecificItems = {
      [CONFIG.ROLES.ADMIN]: [
        { label: 'Manage Users', action: 'users' },
        { label: 'System Settings', action: 'settings' },
        { label: 'Reports', action: 'reports' }
      ],
      [CONFIG.ROLES.REGISTRAR]: [
        { label: 'Students', action: 'students' },
        { label: 'Registrations', action: 'registrations' },
        { label: 'Promotions', action: 'promotions' }
      ],
      [CONFIG.ROLES.TEACHER]: [
        { label: 'My Classes', action: 'classes' },
        { label: 'Enter Scores', action: 'scores' },
        { label: 'Messages', action: 'messages' }
      ],
      [CONFIG.ROLES.STUDENT]: [
        { label: 'My Scores', action: 'scores' },
        { label: 'Behavior Grades', action: 'behavior' },
        { label: 'Messages', action: 'messages' }
      ]
    };

    const items = [
      ...baseItems,
      ...(roleSpecificItems[this.currentUser.role] || []),
      { label: 'Sign Out', action: 'logout' }
    ];

    return items;
  }

  // Handle navigation actions
  handleNavigation(action) {
    // Close mobile menu
    const mobileNav = document.getElementById('mobileNav');
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    
    if (mobileNav) {
      mobileNav.classList.add('hidden');
    }
    if (mobileMenuBtn) {
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    }

    // Handle specific actions
    switch (action) {
      case 'dashboard':
        this.showDashboard();
        break;
      case 'profile':
        this.showProfile();
        break;
      case 'logout':
        this.logout();
        break;
      default:
        console.log('Navigation action:', action);
        // Handle role-specific actions
        this.handleRoleSpecificNavigation(action);
    }
  }

  // Handle role-specific navigation
  handleRoleSpecificNavigation(action) {
    // This will be implemented by role-specific modules
    if (window[`handle${this.currentUser.role}Navigation`]) {
      window[`handle${this.currentUser.role}Navigation`](action);
    }
  }

  // Show user profile
  showProfile() {
    // Implementation depends on user role
    if (this.currentUser.role === CONFIG.ROLES.STUDENT) {
      viewMyProfile();
    } else if (this.currentUser.role === CONFIG.ROLES.TEACHER) {
      viewMyTeacherProfile();
    }
  }

  // Initialize dashboard based on user role
  async initializeDashboard() {
    if (!this.currentUser) return;

    try {
      switch (this.currentUser.role) {
        case CONFIG.ROLES.STUDENT:
          await this.initializeStudentDashboard();
          break;
        case CONFIG.ROLES.TEACHER:
          await this.initializeTeacherDashboard();
          break;
        case CONFIG.ROLES.REGISTRAR:
          await this.initializeRegistrarDashboard();
          break;
        case CONFIG.ROLES.ADMIN:
          await this.initializeAdminDashboard();
          break;
      }
    } catch (error) {
      console.error('Dashboard initialization failed:', error);
      this.showError('Failed to load dashboard. Please try refreshing the page.');
    }
  }

  // Initialize student dashboard
  async initializeStudentDashboard() {
    console.log('📚 Initializing student dashboard');
    
    // Load student-specific data
    if (typeof populateCommentTeacherSelect === 'function') {
      await populateCommentTeacherSelect();
    }
    
    if (typeof renderStudentComments === 'function') {
      await renderStudentComments();
    }
  }

  // Initialize teacher dashboard
  async initializeTeacherDashboard() {
    console.log('👨‍🏫 Initializing teacher dashboard');
    
    // Load teacher-specific data
    if (typeof loadTeacherAssignments === 'function') {
      await loadTeacherAssignments();
    }
    
    if (typeof renderTeacherComments === 'function') {
      await renderTeacherComments();
    }
  }

  // Initialize registrar dashboard
  async initializeRegistrarDashboard() {
    console.log('📋 Initializing registrar dashboard');
    
    // Load registrar-specific data
    if (typeof setupRegistrarView === 'function') {
      await setupRegistrarView();
    }
  }

  // Initialize admin dashboard
  async initializeAdminDashboard() {
    console.log('⚙️ Initializing admin dashboard');
    
    // Load admin-specific data
    if (typeof setupAdminView === 'function') {
      await setupAdminView();
    }
  }

  // Setup event listeners
  setupEventListeners() {
    // Mobile menu toggle
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mobileNav = document.getElementById('mobileNav');
    
    if (mobileMenuBtn && mobileNav) {
      mobileMenuBtn.addEventListener('click', () => {
        const isHidden = mobileNav.classList.toggle('hidden');
        mobileMenuBtn.setAttribute('aria-expanded', !isHidden);
      });
    }

    // Close mobile menu when clicking outside
    document.addEventListener('click', (event) => {
      if (mobileNav && !mobileNav.contains(event.target) && !mobileMenuBtn.contains(event.target)) {
        mobileNav.classList.add('hidden');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      }
    });

    // Login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', this.handleLogin.bind(this));
    }

    // Change password form
    const changePasswordForm = document.getElementById('changePasswordForm');
    if (changePasswordForm) {
      changePasswordForm.addEventListener('submit', this.handleChangePassword.bind(this));
    }

    // Online/offline status
    window.addEventListener('online', () => {
      console.log('🌐 Connection restored');
      this.showSuccess('Connection restored');
    });

    window.addEventListener('offline', () => {
      console.log('📴 Connection lost');
      this.showWarning('Connection lost. Some features may not work.');
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', this.handleKeyboardShortcuts.bind(this));
  }

  // Handle login form submission
  async handleLogin(event) {
    event.preventDefault();
    
    const loginButton = document.getElementById('loginButton');
    const loginMessage = document.getElementById('loginMessage');
    const usernameField = document.getElementById('username');
    const passwordField = document.getElementById('password');
    
    if (!usernameField || !passwordField) return;

    const username = usernameField.value.trim();
    const password = passwordField.value;

    if (!username || !password) {
      this.showMessage('loginMessage', 'Please enter both username and password', 'error');
      return;
    }

    try {
      // Show loading state
      this.setButtonLoading(loginButton, true);
      this.clearMessage('loginMessage');

      // Attempt login
      const response = await api.post(API_ENDPOINTS.AUTH.LOGIN, {
        username,
        password
      });

      // Store authentication data
      this.currentUser = response.user;
      api.setToken(response.token);
      localStorage.setItem(CONFIG.STORAGE.AUTH_TOKEN, response.token);
      localStorage.setItem(CONFIG.STORAGE.USER_DATA, JSON.stringify(response.user));

      // Show success message
      this.showMessage('loginMessage', CONFIG.MESSAGES.SUCCESS.LOGIN, 'success');

      // Redirect to dashboard
      setTimeout(() => {
        this.showDashboard();
        loginForm.reset();
      }, 1000);

    } catch (error) {
      console.error('Login failed:', error);
      this.showMessage('loginMessage', error.message || CONFIG.MESSAGES.ERRORS.UNKNOWN, 'error');
      passwordField.value = '';
      usernameField.focus();
    } finally {
      this.setButtonLoading(loginButton, false);
    }
  }

  // Handle change password form submission
  async handleChangePassword(event) {
    event.preventDefault();
    
    const form = event.target;
    const formData = new FormData(form);
    const currentPassword = formData.get('currentPassword');
    const newPassword = formData.get('newPassword');
    const confirmPassword = formData.get('confirmPassword');

    if (newPassword !== confirmPassword) {
      this.showMessage('changePasswordMessage', 'New passwords do not match', 'error');
      return;
    }

    if (!this.validatePassword(newPassword)) {
      this.showMessage('changePasswordMessage', 'Password must be at least 8 characters with letters and numbers', 'error');
      return;
    }

    try {
      await api.post(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
        currentPassword,
        newPassword,
        confirmPassword
      });

      this.showMessage('changePasswordMessage', 'Password changed successfully!', 'success');
      
      setTimeout(() => {
        this.hideChangePasswordModal();
        form.reset();
      }, 2000);

    } catch (error) {
      console.error('Change password failed:', error);
      this.showMessage('changePasswordMessage', error.message || 'Failed to change password', 'error');
    }
  }

  // Handle keyboard shortcuts
  handleKeyboardShortcuts(event) {
    // Ctrl/Cmd + K for search (if implemented)
    if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
      event.preventDefault();
      // Implement search functionality
    }

    // Escape to close modals
    if (event.key === 'Escape') {
      this.closeAllModals();
    }
  }

  // Logout user
  async logout() {
    try {
      // Call logout endpoint
      await api.post(API_ENDPOINTS.AUTH.LOGOUT);
    } catch (error) {
      console.warn('Logout API call failed:', error);
    } finally {
      // Clear authentication data regardless of API call result
      this.clearAuthentication();
      this.showLoginPage();
      this.showSuccess(CONFIG.MESSAGES.SUCCESS.LOGOUT);
    }
  }

  // Initialize UI components
  initializeUI() {
    // Set copyright year
    const copyrightYear = document.getElementById('copyright-year');
    if (copyrightYear) {
      copyrightYear.textContent = new Date().getFullYear();
    }

    // Initialize tooltips, modals, etc.
    this.initializeModals();
  }

  // Initialize modals
  initializeModals() {
    // Close modals when clicking outside
    document.addEventListener('click', (event) => {
      if (event.target.classList.contains('modal')) {
        this.closeAllModals();
      }
    });
  }

  // Setup periodic tasks
  setupPeriodicTasks() {
    // Token refresh (every 30 minutes)
    setInterval(async () => {
      if (this.currentUser && api.token) {
        try {
          const response = await api.post(API_ENDPOINTS.AUTH.REFRESH);
          api.setToken(response.token);
          console.log('🔄 Token refreshed');
        } catch (error) {
          console.warn('Token refresh failed:', error);
        }
      }
    }, 30 * 60 * 1000);

    // Health check (every 5 minutes)
    setInterval(async () => {
      const isHealthy = await api.healthCheck();
      if (!isHealthy) {
        console.warn('⚠️ API health check failed');
      }
    }, 5 * 60 * 1000);
  }

  // Utility methods
  showMessage(elementId, message, type = 'info') {
    const element = document.getElementById(elementId);
    if (!element) return;

    element.textContent = message;
    element.className = `message ${type}`;
    element.style.display = 'block';

    // Auto-hide after delay
    setTimeout(() => {
      element.style.display = 'none';
    }, CONFIG.UI.TOAST_DURATION);
  }

  clearMessage(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
      element.style.display = 'none';
      element.textContent = '';
    }
  }

  showSuccess(message) {
    console.log('✅', message);
    // Could implement toast notifications here
  }

  showError(message) {
    console.error('❌', message);
    // Could implement toast notifications here
  }

  showWarning(message) {
    console.warn('⚠️', message);
    // Could implement toast notifications here
  }

  setButtonLoading(button, loading) {
    if (!button) return;

    const textSpan = button.querySelector('.btn-text');
    const spinner = button.querySelector('.btn-spinner');

    if (loading) {
      button.disabled = true;
      if (textSpan) textSpan.style.display = 'none';
      if (spinner) spinner.classList.remove('hidden');
    } else {
      button.disabled = false;
      if (textSpan) textSpan.style.display = 'inline';
      if (spinner) spinner.classList.add('hidden');
    }
  }

  validatePassword(password) {
    return CONFIG.VALIDATION.PASSWORD.PATTERN.test(password) && 
           password.length >= CONFIG.VALIDATION.PASSWORD.MIN_LENGTH;
  }

  closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
      modal.classList.add('hidden');
    });
  }

  hideChangePasswordModal() {
    const modal = document.getElementById('changePasswordModal');
    if (modal) {
      modal.classList.add('hidden');
    }
  }
}

// Global functions for backward compatibility
function showChangePasswordModal() {
  const modal = document.getElementById('changePasswordModal');
  if (modal) {
    modal.classList.remove('hidden');
    const currentPasswordField = document.getElementById('currentPassword');
    if (currentPasswordField) {
      currentPasswordField.focus();
    }
  }
}

function hideChangePasswordModal() {
  app.hideChangePasswordModal();
}

function showPage(pageId) {
  app.showPage(pageId);
}

// Create global app instance
const app = new SchoolScoreApp();

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  app.init();
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SchoolScoreApp, app };
}

// Global access
window.app = app;