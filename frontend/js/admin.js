// School Score System - Admin Module
// Handles admin dashboard functionality and user management

// Admin state management
let adminState = {
  users: [],
  systemStats: null,
  currentView: 'dashboard',
  selectedUser: null,
  systemConfig: {}
};

// Initialize admin dashboard
async function setupAdminView() {
  console.log('⚙️ Setting up admin dashboard');
  
  try {
    // Setup sidebar navigation
    setupAdminSidebar();
    
    // Load initial data
    await loadAdminDashboard();
    
    // Setup event listeners
    setupAdminEventListeners();
    
    console.log('✅ Admin dashboard setup complete');
  } catch (error) {
    console.error('❌ Admin dashboard setup failed:', error);
    uiManager.showNotification('Failed to load admin dashboard', 'error');
  }
}

// Setup admin sidebar navigation
function setupAdminSidebar() {
  const sidebar = document.getElementById('adminSidebar');
  if (!sidebar) return;
  
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'users', label: 'User Management', icon: '👥' },
    { id: 'system', label: 'System Settings', icon: '⚙️' },
    { id: 'reports', label: 'Reports', icon: '📈' },
    { id: 'logs', label: 'System Logs', icon: '📋' },
    { id: 'backup', label: 'Backup & Restore', icon: '💾' }
  ];
  
  sidebar.innerHTML = `
    <div class="sidebar-header">
      <h3>Admin Panel</h3>
    </div>
    <ul class="sidebar-nav">
      ${navItems.map(item => `
        <li>
          <a href="#" class="sidebar-link ${item.id === 'dashboard' ? 'active' : ''}" 
             data-view="${item.id}" onclick="showAdminView('${item.id}')">
            <span class="sidebar-icon">${item.icon}</span>
            <span class="sidebar-text">${item.label}</span>
          </a>
        </li>
      `).join('')}
    </ul>
  `;
}

// Show specific admin view
function showAdminView(viewId) {
  // Update active sidebar link
  document.querySelectorAll('#adminSidebar .sidebar-link').forEach(link => {
    link.classList.remove('active');
  });
  document.querySelector(`#adminSidebar .sidebar-link[data-view="${viewId}"]`)?.classList.add('active');
  
  // Update state
  adminState.currentView = viewId;
  
  // Load appropriate view
  switch (viewId) {
    case 'dashboard':
      loadAdminDashboard();
      break;
    case 'users':
      loadUserManagement();
      break;
    case 'system':
      loadSystemSettings();
      break;
    case 'reports':
      loadAdminReports();
      break;
    case 'logs':
      loadSystemLogs();
      break;
    case 'backup':
      loadBackupRestore();
      break;
    default:
      console.warn('Unknown admin view:', viewId);
  }
}

// Load admin dashboard overview
async function loadAdminDashboard() {
  const content = document.getElementById('adminContent');
  if (!content) return;
  
  uiManager.showLoading('adminContent', 'Loading dashboard...');
  
  try {
    // Load system statistics
    const stats = await api.get(API_ENDPOINTS.SYSTEM.STATS);
    adminState.systemStats = stats;
    
    content.innerHTML = `
      <div class="admin-dashboard">
        <div class="dashboard-stats">
          <div class="stat-card">
            <div class="stat-icon">👥</div>
            <div class="stat-content">
              <h3>${stats.totalUsers || 0}</h3>
              <p>Total Users</p>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">👨‍🎓</div>
            <div class="stat-content">
              <h3>${stats.totalStudents || 0}</h3>
              <p>Students</p>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">👨‍🏫</div>
            <div class="stat-content">
              <h3>${stats.totalTeachers || 0}</h3>
              <p>Teachers</p>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">📊</div>
            <div class="stat-content">
              <h3>${stats.totalScores || 0}</h3>
              <p>Score Records</p>
            </div>
          </div>
        </div>
        
        <div class="dashboard-grid">
          <div class="dashboard-section">
            <h3>Recent Activity</h3>
            <div class="activity-list">
              ${stats.recentActivity ? stats.recentActivity.map(activity => `
                <div class="activity-item">
                  <span class="activity-time">${uiManager.formatDate(activity.created_at)}</span>
                  <span class="activity-text">${activity.description}</span>
                </div>
              `).join('') : '<p>No recent activity</p>'}
            </div>
          </div>
          
          <div class="dashboard-section">
            <h3>System Health</h3>
            <div class="health-indicators">
              <div class="health-item ${stats.dbStatus === 'healthy' ? 'healthy' : 'warning'}">
                <span class="health-label">Database</span>
                <span class="health-status">${stats.dbStatus || 'Unknown'}</span>
              </div>
              <div class="health-item ${stats.apiStatus === 'healthy' ? 'healthy' : 'warning'}">
                <span class="health-label">API Server</span>
                <span class="health-status">${stats.apiStatus || 'Unknown'}</span>
              </div>
              <div class="health-item healthy">
                <span class="health-label">Frontend</span>
                <span class="health-status">Healthy</span>
              </div>
            </div>
          </div>
        </div>
        
        <div class="quick-actions">
          <h3>Quick Actions</h3>
          <div class="action-buttons">
            <button class="btn btn-primary" onclick="showAdminView('users')">
              👥 Manage Users
            </button>
            <button class="btn btn-secondary" onclick="showAdminView('system')">
              ⚙️ System Settings
            </button>
            <button class="btn btn-info" onclick="showAdminView('reports')">
              📈 View Reports
            </button>
            <button class="btn btn-warning" onclick="showAdminView('backup')">
              💾 Backup System
            </button>
          </div>
        </div>
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load admin dashboard:', error);
    content.innerHTML = `
      <div class="error-state">
        <h3>Failed to Load Dashboard</h3>
        <p>Unable to load system statistics. Please try refreshing the page.</p>
        <button class="btn btn-primary" onclick="loadAdminDashboard()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('adminContent');
  }
}

// Load user management interface
async function loadUserManagement() {
  const content = document.getElementById('adminContent');
  if (!content) return;
  
  uiManager.showLoading('adminContent', 'Loading users...');
  
  try {
    // Load all users
    const users = await api.get(API_ENDPOINTS.ADMIN.USERS);
    adminState.users = users;
    
    content.innerHTML = `
      <div class="user-management">
        <div class="section-header">
          <h3>User Management</h3>
          <div class="header-actions">
            <button class="btn btn-primary" onclick="showCreateUserModal()">
              ➕ Add User
            </button>
            <button class="btn btn-secondary" onclick="exportUsers()">
              📤 Export Users
            </button>
          </div>
        </div>
        
        <div class="filters-section">
          <div class="filter-group">
            <label for="roleFilter">Filter by Role:</label>
            <select id="roleFilter" onchange="filterUsers()">
              <option value="">All Roles</option>
              <option value="admin">Admin</option>
              <option value="registrar">Registrar</option>
              <option value="teacher">Teacher</option>
              <option value="student">Student</option>
            </select>
          </div>
          <div class="filter-group">
            <label for="statusFilter">Filter by Status:</label>
            <select id="statusFilter" onchange="filterUsers()">
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div class="filter-group">
            <input type="text" id="searchUsers" placeholder="Search users..." 
                   class="search-input" data-table-id="usersTable" />
          </div>
        </div>
        
        <div class="table-container">
          <table id="usersTable" class="data-table">
            <thead>
              <tr>
                <th class="sortable">Username</th>
                <th class="sortable">Role</th>
                <th class="sortable">Email</th>
                <th class="sortable">Status</th>
                <th class="sortable">Last Login</th>
                <th class="sortable">Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${users.map(user => `
                <tr data-user-id="${user.id}" data-role="${user.role}" data-status="${user.is_active ? 'active' : 'inactive'}">
                  <td>${user.username}</td>
                  <td>
                    <span class="role-badge role-${user.role}">${user.role}</span>
                  </td>
                  <td>${user.email || 'N/A'}</td>
                  <td>
                    <span class="status-badge ${user.is_active ? 'active' : 'inactive'}">
                      ${user.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>${user.last_login ? uiManager.formatDate(user.last_login) : 'Never'}</td>
                  <td>${uiManager.formatDate(user.created_at)}</td>
                  <td class="actions">
                    <button class="btn btn-sm btn-info" onclick="viewUser(${user.id})" title="View Details">
                      👁️
                    </button>
                    <button class="btn btn-sm btn-warning" onclick="editUser(${user.id})" title="Edit User">
                      ✏️
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteUser(${user.id})" title="Delete User">
                      🗑️
                    </button>
                    <button class="btn btn-sm ${user.is_active ? 'btn-secondary' : 'btn-success'}" 
                            onclick="toggleUserStatus(${user.id})" title="${user.is_active ? 'Deactivate' : 'Activate'}">
                      ${user.is_active ? '🔒' : '🔓'}
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load users:', error);
    content.innerHTML = `
      <div class="error-state">
        <h3>Failed to Load Users</h3>
        <p>Unable to load user data. Please try again.</p>
        <button class="btn btn-primary" onclick="loadUserManagement()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('adminContent');
  }
}

// Filter users based on selected criteria
function filterUsers() {
  const roleFilter = document.getElementById('roleFilter').value;
  const statusFilter = document.getElementById('statusFilter').value;
  const table = document.getElementById('usersTable');
  
  if (!table) return;
  
  const rows = table.querySelectorAll('tbody tr');
  
  rows.forEach(row => {
    const userRole = row.dataset.role;
    const userStatus = row.dataset.status;
    
    const roleMatch = !roleFilter || userRole === roleFilter;
    const statusMatch = !statusFilter || userStatus === statusFilter;
    
    row.style.display = (roleMatch && statusMatch) ? '' : 'none';
  });
}

// Show create user modal
function showCreateUserModal() {
  const modalHtml = `
    <div class="modal-overlay" id="createUserModal">
      <div class="modal-content">
        <div class="modal-header">
          <h3>Create New User</h3>
          <button class="modal-close" onclick="uiManager.closeModal('createUserModal')">&times;</button>
        </div>
        <form id="createUserForm" onsubmit="handleCreateUser(event)">
          <div class="form-group">
            <label for="newUsername">Username *</label>
            <input type="text" id="newUsername" name="username" required>
          </div>
          <div class="form-group">
            <label for="newEmail">Email</label>
            <input type="email" id="newEmail" name="email">
          </div>
          <div class="form-group">
            <label for="newRole">Role *</label>
            <select id="newRole" name="role" required>
              <option value="">Select Role</option>
              <option value="admin">Admin</option>
              <option value="registrar">Registrar</option>
              <option value="teacher">Teacher</option>
              <option value="student">Student</option>
            </select>
          </div>
          <div class="form-group">
            <label for="newPassword">Password *</label>
            <input type="password" id="newPassword" name="password" required minlength="8">
          </div>
          <div class="form-group">
            <label for="confirmPassword">Confirm Password *</label>
            <input type="password" id="confirmPassword" name="confirmPassword" required>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" onclick="uiManager.closeModal('createUserModal')">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary">
              Create User
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  document.getElementById('newUsername').focus();
}

// Handle create user form submission
async function handleCreateUser(event) {
  event.preventDefault();
  
  const formData = new FormData(event.target);
  const userData = Object.fromEntries(formData);
  
  // Validate passwords match
  if (userData.password !== userData.confirmPassword) {
    uiManager.showNotification('Passwords do not match', 'error');
    return;
  }
  
  try {
    const newUser = await api.post(API_ENDPOINTS.ADMIN.USERS, userData);
    
    uiManager.showNotification('User created successfully', 'success');
    uiManager.closeModal('createUserModal');
    
    // Refresh user list
    loadUserManagement();
    
  } catch (error) {
    console.error('Failed to create user:', error);
    uiManager.showNotification(error.message || 'Failed to create user', 'error');
  }
}

// View user details
async function viewUser(userId) {
  try {
    const user = await api.get(`${API_ENDPOINTS.ADMIN.USERS}/${userId}`);
    
    const modalHtml = `
      <div class="modal-overlay" id="viewUserModal">
        <div class="modal-content">
          <div class="modal-header">
            <h3>User Details</h3>
            <button class="modal-close" onclick="uiManager.closeModal('viewUserModal')">&times;</button>
          </div>
          <div class="user-details">
            <div class="detail-group">
              <label>Username:</label>
              <span>${user.username}</span>
            </div>
            <div class="detail-group">
              <label>Role:</label>
              <span class="role-badge role-${user.role}">${user.role}</span>
            </div>
            <div class="detail-group">
              <label>Email:</label>
              <span>${user.email || 'N/A'}</span>
            </div>
            <div class="detail-group">
              <label>Status:</label>
              <span class="status-badge ${user.is_active ? 'active' : 'inactive'}">
                ${user.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div class="detail-group">
              <label>Created:</label>
              <span>${uiManager.formatDate(user.created_at)}</span>
            </div>
            <div class="detail-group">
              <label>Last Login:</label>
              <span>${user.last_login ? uiManager.formatDate(user.last_login) : 'Never'}</span>
            </div>
            ${user.profile ? `
              <div class="detail-group">
                <label>Full Name:</label>
                <span>${user.profile.first_name} ${user.profile.middle_name} ${user.profile.last_name}</span>
              </div>
              <div class="detail-group">
                <label>Phone:</label>
                <span>${user.profile.phone || 'N/A'}</span>
              </div>
            ` : ''}
          </div>
          <div class="modal-actions">
            <button class="btn btn-secondary" onclick="uiManager.closeModal('viewUserModal')">
              Close
            </button>
            <button class="btn btn-warning" onclick="editUser(${user.id}); uiManager.closeModal('viewUserModal')">
              Edit User
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
  } catch (error) {
    console.error('Failed to load user details:', error);
    uiManager.showNotification('Failed to load user details', 'error');
  }
}

// Edit user
function editUser(userId) {
  const user = adminState.users.find(u => u.id === userId);
  if (!user) return;
  
  const modalHtml = `
    <div class="modal-overlay" id="editUserModal">
      <div class="modal-content">
        <div class="modal-header">
          <h3>Edit User</h3>
          <button class="modal-close" onclick="uiManager.closeModal('editUserModal')">&times;</button>
        </div>
        <form id="editUserForm" onsubmit="handleEditUser(event, ${userId})">
          <div class="form-group">
            <label for="editUsername">Username *</label>
            <input type="text" id="editUsername" name="username" value="${user.username}" required>
          </div>
          <div class="form-group">
            <label for="editEmail">Email</label>
            <input type="email" id="editEmail" name="email" value="${user.email || ''}">
          </div>
          <div class="form-group">
            <label for="editRole">Role *</label>
            <select id="editRole" name="role" required>
              <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
              <option value="registrar" ${user.role === 'registrar' ? 'selected' : ''}>Registrar</option>
              <option value="teacher" ${user.role === 'teacher' ? 'selected' : ''}>Teacher</option>
              <option value="student" ${user.role === 'student' ? 'selected' : ''}>Student</option>
            </select>
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" name="is_active" ${user.is_active ? 'checked' : ''}>
              Active User
            </label>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" onclick="uiManager.closeModal('editUserModal')">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary">
              Update User
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  document.getElementById('editUsername').focus();
}

// Handle edit user form submission
async function handleEditUser(event, userId) {
  event.preventDefault();
  
  const formData = new FormData(event.target);
  const userData = Object.fromEntries(formData);
  userData.is_active = formData.has('is_active');
  
  try {
    await api.put(`${API_ENDPOINTS.ADMIN.USERS}/${userId}`, userData);
    
    uiManager.showNotification('User updated successfully', 'success');
    uiManager.closeModal('editUserModal');
    
    // Refresh user list
    loadUserManagement();
    
  } catch (error) {
    console.error('Failed to update user:', error);
    uiManager.showNotification(error.message || 'Failed to update user', 'error');
  }
}

// Delete user
function deleteUser(userId) {
  const user = adminState.users.find(u => u.id === userId);
  if (!user) return;
  
  uiManager.showConfirmDialog(
    `Are you sure you want to delete user "${user.username}"? This action cannot be undone.`,
    async () => {
      try {
        await api.delete(`${API_ENDPOINTS.ADMIN.USERS}/${userId}`);
        uiManager.showNotification('User deleted successfully', 'success');
        loadUserManagement();
      } catch (error) {
        console.error('Failed to delete user:', error);
        uiManager.showNotification(error.message || 'Failed to delete user', 'error');
      }
    }
  );
}

// Toggle user status
async function toggleUserStatus(userId) {
  const user = adminState.users.find(u => u.id === userId);
  if (!user) return;
  
  try {
    await api.put(`${API_ENDPOINTS.ADMIN.USERS}/${userId}`, {
      is_active: !user.is_active
    });
    
    uiManager.showNotification(
      `User ${user.is_active ? 'deactivated' : 'activated'} successfully`, 
      'success'
    );
    loadUserManagement();
    
  } catch (error) {
    console.error('Failed to toggle user status:', error);
    uiManager.showNotification('Failed to update user status', 'error');
  }
}

// Export users to CSV
async function exportUsers() {
  try {
    const response = await api.get(`${API_ENDPOINTS.ADMIN.USERS}/export`);
    
    // Create and download CSV file
    const blob = new Blob([response], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    uiManager.showNotification('Users exported successfully', 'success');
    
  } catch (error) {
    console.error('Failed to export users:', error);
    uiManager.showNotification('Failed to export users', 'error');
  }
}

// Load system settings
async function loadSystemSettings() {
  const content = document.getElementById('adminContent');
  if (!content) return;
  
  uiManager.showLoading('adminContent', 'Loading system settings...');
  
  try {
    const config = await api.get(API_ENDPOINTS.SYSTEM.CONFIG);
    adminState.systemConfig = config;
    
    content.innerHTML = `
      <div class="system-settings">
        <div class="section-header">
          <h3>System Settings</h3>
          <button class="btn btn-primary" onclick="saveSystemSettings()">
            💾 Save Changes
          </button>
        </div>
        
        <div class="settings-grid">
          <div class="settings-section">
            <h4>Academic Configuration</h4>
            <div class="form-group">
              <label for="academicYear">Current Academic Year</label>
              <input type="number" id="academicYear" value="${config.academic_year || new Date().getFullYear()}" min="2020" max="2030">
            </div>
            <div class="form-group">
              <label for="gradingScale">Grading Scale</label>
              <select id="gradingScale">
                <option value="100" ${config.grading_scale === '100' ? 'selected' : ''}>0-100 Scale</option>
                <option value="letter" ${config.grading_scale === 'letter' ? 'selected' : ''}>Letter Grades</option>
              </select>
            </div>
          </div>
          
          <div class="settings-section">
            <h4>System Preferences</h4>
            <div class="form-group">
              <label>
                <input type="checkbox" id="maintenanceMode" ${config.maintenance_mode ? 'checked' : ''}>
                Maintenance Mode
              </label>
            </div>
            <div class="form-group">
              <label>
                <input type="checkbox" id="allowRegistration" ${config.allow_registration !== false ? 'checked' : ''}>
                Allow New Registrations
              </label>
            </div>
            <div class="form-group">
              <label for="sessionTimeout">Session Timeout (minutes)</label>
              <input type="number" id="sessionTimeout" value="${config.session_timeout || 60}" min="15" max="480">
            </div>
          </div>
          
          <div class="settings-section">
            <h4>Security Settings</h4>
            <div class="form-group">
              <label for="passwordMinLength">Minimum Password Length</label>
              <input type="number" id="passwordMinLength" value="${config.password_min_length || 8}" min="6" max="20">
            </div>
            <div class="form-group">
              <label for="maxLoginAttempts">Max Login Attempts</label>
              <input type="number" id="maxLoginAttempts" value="${config.max_login_attempts || 5}" min="3" max="10">
            </div>
          </div>
          
          <div class="settings-section">
            <h4>Notification Settings</h4>
            <div class="form-group">
              <label>
                <input type="checkbox" id="emailNotifications" ${config.email_notifications ? 'checked' : ''}>
                Email Notifications
              </label>
            </div>
            <div class="form-group">
              <label for="smtpServer">SMTP Server</label>
              <input type="text" id="smtpServer" value="${config.smtp_server || ''}" placeholder="smtp.example.com">
            </div>
          </div>
        </div>
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load system settings:', error);
    content.innerHTML = `
      <div class="error-state">
        <h3>Failed to Load Settings</h3>
        <p>Unable to load system settings. Please try again.</p>
        <button class="btn btn-primary" onclick="loadSystemSettings()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('adminContent');
  }
}

// Save system settings
async function saveSystemSettings() {
  const settings = {
    academic_year: parseInt(document.getElementById('academicYear').value),
    grading_scale: document.getElementById('gradingScale').value,
    maintenance_mode: document.getElementById('maintenanceMode').checked,
    allow_registration: document.getElementById('allowRegistration').checked,
    session_timeout: parseInt(document.getElementById('sessionTimeout').value),
    password_min_length: parseInt(document.getElementById('passwordMinLength').value),
    max_login_attempts: parseInt(document.getElementById('maxLoginAttempts').value),
    email_notifications: document.getElementById('emailNotifications').checked,
    smtp_server: document.getElementById('smtpServer').value
  };
  
  try {
    await api.put(API_ENDPOINTS.SYSTEM.CONFIG, settings);
    uiManager.showNotification('System settings saved successfully', 'success');
    adminState.systemConfig = { ...adminState.systemConfig, ...settings };
  } catch (error) {
    console.error('Failed to save system settings:', error);
    uiManager.showNotification('Failed to save system settings', 'error');
  }
}

// Load admin reports
async function loadAdminReports() {
  const content = document.getElementById('adminContent');
  if (!content) return;
  
  content.innerHTML = `
    <div class="admin-reports">
      <div class="section-header">
        <h3>System Reports</h3>
      </div>
      
      <div class="reports-grid">
        <div class="report-card" onclick="generateReport('user-activity')">
          <div class="report-icon">📊</div>
          <h4>User Activity Report</h4>
          <p>Login statistics and user engagement metrics</p>
        </div>
        
        <div class="report-card" onclick="generateReport('academic-performance')">
          <div class="report-icon">📈</div>
          <h4>Academic Performance</h4>
          <p>Overall student performance and grade distribution</p>
        </div>
        
        <div class="report-card" onclick="generateReport('system-usage')">
          <div class="report-icon">💻</div>
          <h4>System Usage</h4>
          <p>Feature usage statistics and system metrics</p>
        </div>
        
        <div class="report-card" onclick="generateReport('data-export')">
          <div class="report-icon">📤</div>
          <h4>Data Export</h4>
          <p>Export all system data for backup or analysis</p>
        </div>
      </div>
    </div>
  `;
}

// Generate specific report
async function generateReport(reportType) {
  try {
    uiManager.showNotification('Generating report...', 'info');
    
    const response = await api.get(`${API_ENDPOINTS.REPORTS.ADMIN}/${reportType}`);
    
    // Create and download report file
    const blob = new Blob([JSON.stringify(response, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportType}_report_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    uiManager.showNotification('Report generated successfully', 'success');
    
  } catch (error) {
    console.error('Failed to generate report:', error);
    uiManager.showNotification('Failed to generate report', 'error');
  }
}

// Load system logs
async function loadSystemLogs() {
  const content = document.getElementById('adminContent');
  if (!content) return;
  
  uiManager.showLoading('adminContent', 'Loading system logs...');
  
  try {
    const logs = await api.get(API_ENDPOINTS.SYSTEM.LOGS);
    
    content.innerHTML = `
      <div class="system-logs">
        <div class="section-header">
          <h3>System Logs</h3>
          <div class="header-actions">
            <select id="logLevel" onchange="filterLogs()">
              <option value="">All Levels</option>
              <option value="error">Error</option>
              <option value="warn">Warning</option>
              <option value="info">Info</option>
              <option value="debug">Debug</option>
            </select>
            <button class="btn btn-secondary" onclick="clearLogs()">Clear Logs</button>
            <button class="btn btn-primary" onclick="downloadLogs()">Download Logs</button>
          </div>
        </div>
        
        <div class="logs-container">
          <div class="logs-list" id="logsList">
            ${logs.map(log => `
              <div class="log-entry log-${log.level}" data-level="${log.level}">
                <div class="log-timestamp">${uiManager.formatDate(log.timestamp)}</div>
                <div class="log-level">${log.level.toUpperCase()}</div>
                <div class="log-message">${log.message}</div>
                ${log.details ? `<div class="log-details">${JSON.stringify(log.details, null, 2)}</div>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load system logs:', error);
    content.innerHTML = `
      <div class="error-state">
        <h3>Failed to Load Logs</h3>
        <p>Unable to load system logs. Please try again.</p>
        <button class="btn btn-primary" onclick="loadSystemLogs()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('adminContent');
  }
}

// Filter logs by level
function filterLogs() {
  const level = document.getElementById('logLevel').value;
  const logEntries = document.querySelectorAll('.log-entry');
  
  logEntries.forEach(entry => {
    if (!level || entry.dataset.level === level) {
      entry.style.display = 'block';
    } else {
      entry.style.display = 'none';
    }
  });
}

// Load backup and restore interface
async function loadBackupRestore() {
  const content = document.getElementById('adminContent');
  if (!content) return;
  
  content.innerHTML = `
    <div class="backup-restore">
      <div class="section-header">
        <h3>Backup & Restore</h3>
      </div>
      
      <div class="backup-grid">
        <div class="backup-section">
          <h4>Create Backup</h4>
          <p>Create a complete backup of the system data</p>
          <div class="backup-options">
            <label>
              <input type="checkbox" id="includeUsers" checked>
              Include User Data
            </label>
            <label>
              <input type="checkbox" id="includeScores" checked>
              Include Score Records
            </label>
            <label>
              <input type="checkbox" id="includeSettings" checked>
              Include System Settings
            </label>
          </div>
          <button class="btn btn-primary" onclick="createBackup()">
            💾 Create Backup
          </button>
        </div>
        
        <div class="backup-section">
          <h4>Restore from Backup</h4>
          <p>Restore system data from a backup file</p>
          <div class="restore-options">
            <input type="file" id="backupFile" accept=".json,.sql" style="margin-bottom: 10px;">
            <div class="warning-message">
              ⚠️ Warning: Restoring will overwrite existing data. Please ensure you have a current backup.
            </div>
          </div>
          <button class="btn btn-danger" onclick="restoreBackup()">
            🔄 Restore Backup
          </button>
        </div>
      </div>
      
      <div class="backup-history">
        <h4>Recent Backups</h4>
        <div class="backup-list">
          <p>Backup history will be displayed here...</p>
        </div>
      </div>
    </div>
  `;
}

// Create system backup
async function createBackup() {
  const options = {
    includeUsers: document.getElementById('includeUsers').checked,
    includeScores: document.getElementById('includeScores').checked,
    includeSettings: document.getElementById('includeSettings').checked
  };
  
  try {
    uiManager.showNotification('Creating backup...', 'info');
    
    const response = await api.post(API_ENDPOINTS.SYSTEM.BACKUP, options);
    
    // Download backup file
    const blob = new Blob([JSON.stringify(response, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `system_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    uiManager.showNotification('Backup created successfully', 'success');
    
  } catch (error) {
    console.error('Failed to create backup:', error);
    uiManager.showNotification('Failed to create backup', 'error');
  }
}

// Setup admin event listeners
function setupAdminEventListeners() {
  // Add any additional event listeners specific to admin functionality
  console.log('Admin event listeners setup complete');
}

// Handle admin navigation (called from app.js)
function handleadminNavigation(action) {
  showAdminView(action);
}

// Global admin navigation handler
window.handleadminNavigation = handleadminNavigation;
// Clear system logs
async function clearLogs() {
  uiManager.showConfirmDialog(
    'Are you sure you want to clear all system logs? This action cannot be undone.',
    async () => {
      try {
        await api.delete(API_ENDPOINTS.SYSTEM.LOGS);
        uiManager.showNotification('System logs cleared successfully', 'success');
        loadSystemLogs();
      } catch (error) {
        console.error('Failed to clear logs:', error);
        uiManager.showNotification('Failed to clear system logs', 'error');
      }
    }
  );
}

// Download system logs
async function downloadLogs() {
  try {
    const logs = await api.get(API_ENDPOINTS.SYSTEM.LOGS);
    
    // Convert logs to text format
    const logText = logs.map(log => 
      `[${log.timestamp}] ${log.level.toUpperCase()}: ${log.message}${log.details ? '\n' + JSON.stringify(log.details, null, 2) : ''}`
    ).join('\n\n');
    
    // Create and download log file
    const blob = new Blob([logText], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `system_logs_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    uiManager.showNotification('System logs downloaded successfully', 'success');
    
  } catch (error) {
    console.error('Failed to download logs:', error);
    uiManager.showNotification('Failed to download system logs', 'error');
  }
}

// Restore system backup
async function restoreBackup() {
  const fileInput = document.getElementById('backupFile');
  const file = fileInput.files[0];
  
  if (!file) {
    uiManager.showNotification('Please select a backup file', 'error');
    return;
  }
  
  uiManager.showConfirmDialog(
    'Are you sure you want to restore from this backup? This will overwrite all existing data and cannot be undone.',
    async () => {
      try {
        const formData = new FormData();
        formData.append('backup', file);
        
        const response = await fetch(`${CONFIG.API.BASE_URL}${API_ENDPOINTS.SYSTEM.RESTORE}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${api.token}`
          },
          body: formData
        });
        
        if (!response.ok) {
          throw new Error('Restore failed');
        }
        
        uiManager.showNotification('System restored successfully. Please refresh the page.', 'success');
        
        // Refresh page after delay
        setTimeout(() => {
          window.location.reload();
        }, 3000);
        
      } catch (error) {
        console.error('Failed to restore backup:', error);
        uiManager.showNotification('Failed to restore backup', 'error');
      }
    }
  );
}