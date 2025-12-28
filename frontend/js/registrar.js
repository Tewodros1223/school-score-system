// School Score System - Registrar Module
// Handles registrar dashboard functionality and student/teacher management

// Registrar state management
let registrarState = {
  students: [],
  teachers: [],
  pendingRegistrations: [],
  currentView: 'dashboard',
  selectedStudent: null,
  selectedTeacher: null,
  stats: null
};

// Initialize registrar dashboard
async function setupRegistrarView() {
  console.log('📋 Setting up registrar dashboard');
  
  try {
    // Setup sidebar navigation
    setupRegistrarSidebar();
    
    // Load initial data
    await loadRegistrarDashboard();
    
    // Setup event listeners
    setupRegistrarEventListeners();
    
    console.log('✅ Registrar dashboard setup complete');
  } catch (error) {
    console.error('❌ Registrar dashboard setup failed:', error);
    uiManager.showNotification('Failed to load registrar dashboard', 'error');
  }
}

// Setup registrar sidebar navigation
function setupRegistrarSidebar() {
  const sidebar = document.getElementById('registrarSidebar');
  if (!sidebar) return;
  
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'students', label: 'Student Management', icon: '👨‍🎓' },
    { id: 'teachers', label: 'Teacher Management', icon: '👨‍🏫' },
    { id: 'registrations', label: 'Pending Registrations', icon: '📝' },
    { id: 'promotions', label: 'Grade Promotions', icon: '⬆️' },
    { id: 'reports', label: 'Reports', icon: '📈' },
    { id: 'bulk-operations', label: 'Bulk Operations', icon: '📦' }
  ];
  
  sidebar.innerHTML = `
    <div class="sidebar-header">
      <h3>Registrar Panel</h3>
    </div>
    <ul class="sidebar-nav">
      ${navItems.map(item => `
        <li>
          <a href="#" class="sidebar-link ${item.id === 'dashboard' ? 'active' : ''}" 
             data-view="${item.id}" onclick="showRegistrarView('${item.id}')">
            <span class="sidebar-icon">${item.icon}</span>
            <span class="sidebar-text">${item.label}</span>
          </a>
        </li>
      `).join('')}
    </ul>
  `;
}

// Show specific registrar view
function showRegistrarView(viewId) {
  // Update active sidebar link
  document.querySelectorAll('#registrarSidebar .sidebar-link').forEach(link => {
    link.classList.remove('active');
  });
  document.querySelector(`#registrarSidebar .sidebar-link[data-view="${viewId}"]`)?.classList.add('active');
  
  // Update state
  registrarState.currentView = viewId;
  
  // Load appropriate view
  switch (viewId) {
    case 'dashboard':
      loadRegistrarDashboard();
      break;
    case 'students':
      loadStudentManagement();
      break;
    case 'teachers':
      loadTeacherManagement();
      break;
    case 'registrations':
      loadPendingRegistrations();
      break;
    case 'promotions':
      loadGradePromotions();
      break;
    case 'reports':
      loadRegistrarReports();
      break;
    case 'bulk-operations':
      loadBulkOperations();
      break;
    default:
      console.warn('Unknown registrar view:', viewId);
  }
}

// Load registrar dashboard overview
async function loadRegistrarDashboard() {
  const content = document.getElementById('registrarContent');
  if (!content) return;
  
  uiManager.showLoading('registrarContent', 'Loading dashboard...');
  
  try {
    // Load registrar statistics
    const stats = await api.get(API_ENDPOINTS.REGISTRAR.STATS);
    registrarState.stats = stats;
    
    content.innerHTML = `
      <div class="registrar-dashboard">
        <div class="dashboard-stats">
          <div class="stat-card">
            <div class="stat-icon">👨‍🎓</div>
            <div class="stat-content">
              <h3>${stats.totalStudents || 0}</h3>
              <p>Total Students</p>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">👨‍🏫</div>
            <div class="stat-content">
              <h3>${stats.totalTeachers || 0}</h3>
              <p>Total Teachers</p>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">📝</div>
            <div class="stat-content">
              <h3>${stats.pendingRegistrations || 0}</h3>
              <p>Pending Registrations</p>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">📊</div>
            <div class="stat-content">
              <h3>${stats.activeClasses || 0}</h3>
              <p>Active Classes</p>
            </div>
          </div>
        </div>
        
        <div class="dashboard-grid">
          <div class="dashboard-section">
            <h3>Recent Registrations</h3>
            <div class="recent-list">
              ${stats.recentRegistrations ? stats.recentRegistrations.map(reg => `
                <div class="recent-item">
                  <div class="recent-info">
                    <strong>${reg.first_name} ${reg.last_name}</strong>
                    <span class="recent-meta">Grade ${reg.grade} - ${reg.section}</span>
                  </div>
                  <span class="recent-date">${uiManager.formatDate(reg.created_at)}</span>
                </div>
              `).join('') : '<p>No recent registrations</p>'}
            </div>
          </div>
          
          <div class="dashboard-section">
            <h3>Grade Distribution</h3>
            <div class="grade-distribution">
              ${stats.gradeDistribution ? Object.entries(stats.gradeDistribution).map(([grade, count]) => `
                <div class="grade-item">
                  <span class="grade-label">Grade ${grade}</span>
                  <span class="grade-count">${count} students</span>
                </div>
              `).join('') : '<p>No data available</p>'}
            </div>
          </div>
          
          <div class="dashboard-section">
            <h3>Pending Actions</h3>
            <div class="pending-actions">
              ${stats.pendingRegistrations > 0 ? `
                <div class="action-item urgent">
                  <span>📝 ${stats.pendingRegistrations} registration(s) awaiting approval</span>
                  <button class="btn btn-sm btn-primary" onclick="showRegistrarView('registrations')">
                    Review
                  </button>
                </div>
              ` : ''}
              ${stats.incompleteProfiles > 0 ? `
                <div class="action-item">
                  <span>⚠️ ${stats.incompleteProfiles} incomplete profile(s)</span>
                  <button class="btn btn-sm btn-warning" onclick="showRegistrarView('students')">
                    Review
                  </button>
                </div>
              ` : ''}
              ${stats.pendingActions === 0 ? '<p>No pending actions</p>' : ''}
            </div>
          </div>
        </div>
        
        <div class="quick-actions">
          <h3>Quick Actions</h3>
          <div class="action-buttons">
            <button class="btn btn-primary" onclick="showAddStudentModal()">
              ➕ Add Student
            </button>
            <button class="btn btn-secondary" onclick="showAddTeacherModal()">
              ➕ Add Teacher
            </button>
            <button class="btn btn-info" onclick="showRegistrarView('reports')">
              📈 Generate Report
            </button>
            <button class="btn btn-warning" onclick="showRegistrarView('bulk-operations')">
              📦 Bulk Operations
            </button>
          </div>
        </div>
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load registrar dashboard:', error);
    content.innerHTML = `
      <div class="error-state">
        <h3>Failed to Load Dashboard</h3>
        <p>Unable to load registrar statistics. Please try refreshing the page.</p>
        <button class="btn btn-primary" onclick="loadRegistrarDashboard()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('registrarContent');
  }
}

// Load student management interface
async function loadStudentManagement() {
  const content = document.getElementById('registrarContent');
  if (!content) return;
  
  uiManager.showLoading('registrarContent', 'Loading students...');
  
  try {
    // Load all students
    const students = await api.get(API_ENDPOINTS.REGISTRAR.STUDENTS);
    registrarState.students = students;
    
    content.innerHTML = `
      <div class="student-management">
        <div class="section-header">
          <h3>Student Management</h3>
          <div class="header-actions">
            <button class="btn btn-primary" onclick="showAddStudentModal()">
              ➕ Add Student
            </button>
            <button class="btn btn-secondary" onclick="exportStudents()">
              📤 Export Students
            </button>
            <button class="btn btn-info" onclick="importStudents()">
              📥 Import Students
            </button>
          </div>
        </div>
        
        <div class="filters-section">
          <div class="filter-group">
            <label for="gradeFilter">Filter by Grade:</label>
            <select id="gradeFilter" onchange="filterStudents()">
              <option value="">All Grades</option>
              <option value="9">Grade 9</option>
              <option value="10">Grade 10</option>
              <option value="11">Grade 11</option>
              <option value="12">Grade 12</option>
            </select>
          </div>
          <div class="filter-group">
            <label for="sectionFilter">Filter by Section:</label>
            <select id="sectionFilter" onchange="filterStudents()">
              <option value="">All Sections</option>
              ${CONFIG.ACADEMIC.SECTIONS.map(section => `
                <option value="${section}">${section}</option>
              `).join('')}
            </select>
          </div>
          <div class="filter-group">
            <label for="streamFilter">Filter by Stream:</label>
            <select id="streamFilter" onchange="filterStudents()">
              <option value="">All Streams</option>
              <option value="Natural Science">Natural Science</option>
              <option value="Social Science">Social Science</option>
            </select>
          </div>
          <div class="filter-group">
            <input type="text" id="searchStudents" placeholder="Search students..." 
                   class="search-input" data-table-id="studentsTable" />
          </div>
        </div>
        
        <div class="table-container">
          <table id="studentsTable" class="data-table">
            <thead>
              <tr>
                <th class="sortable">Name</th>
                <th class="sortable">Grade</th>
                <th class="sortable">Section</th>
                <th class="sortable">Stream</th>
                <th class="sortable">Gender</th>
                <th class="sortable">Phone</th>
                <th class="sortable">Year</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${students.map(student => `
                <tr data-student-id="${student.id}" data-grade="${student.grade}" 
                    data-section="${student.section}" data-stream="${student.stream || ''}">
                  <td>${student.first_name} ${student.middle_name} ${student.last_name}</td>
                  <td>${student.grade}</td>
                  <td>${student.section}</td>
                  <td>${student.stream || 'N/A'}</td>
                  <td>${student.gender}</td>
                  <td>${student.phone}</td>
                  <td>${student.year}</td>
                  <td class="actions">
                    <button class="btn btn-sm btn-info" onclick="viewStudent(${student.id})" title="View Details">
                      👁️
                    </button>
                    <button class="btn btn-sm btn-warning" onclick="editStudent(${student.id})" title="Edit Student">
                      ✏️
                    </button>
                    <button class="btn btn-sm btn-success" onclick="viewStudentScores(${student.id})" title="View Scores">
                      📊
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteStudent(${student.id})" title="Delete Student">
                      🗑️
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
    console.error('Failed to load students:', error);
    content.innerHTML = `
      <div class="error-state">
        <h3>Failed to Load Students</h3>
        <p>Unable to load student data. Please try again.</p>
        <button class="btn btn-primary" onclick="loadStudentManagement()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('registrarContent');
  }
}

// Filter students based on selected criteria
function filterStudents() {
  const gradeFilter = document.getElementById('gradeFilter').value;
  const sectionFilter = document.getElementById('sectionFilter').value;
  const streamFilter = document.getElementById('streamFilter').value;
  const table = document.getElementById('studentsTable');
  
  if (!table) return;
  
  const rows = table.querySelectorAll('tbody tr');
  
  rows.forEach(row => {
    const studentGrade = row.dataset.grade;
    const studentSection = row.dataset.section;
    const studentStream = row.dataset.stream;
    
    const gradeMatch = !gradeFilter || studentGrade === gradeFilter;
    const sectionMatch = !sectionFilter || studentSection === sectionFilter;
    const streamMatch = !streamFilter || studentStream === streamFilter;
    
    row.style.display = (gradeMatch && sectionMatch && streamMatch) ? '' : 'none';
  });
}

// Show add student modal
function showAddStudentModal() {
  const modalHtml = `
    <div class="modal-overlay" id="addStudentModal">
      <div class="modal-content large-modal">
        <div class="modal-header">
          <h3>Add New Student</h3>
          <button class="modal-close" onclick="uiManager.closeModal('addStudentModal')">&times;</button>
        </div>
        <form id="addStudentForm" onsubmit="handleAddStudent(event)">
          <div class="form-grid">
            <div class="form-group">
              <label for="studentFirstName">First Name *</label>
              <input type="text" id="studentFirstName" name="first_name" required>
            </div>
            <div class="form-group">
              <label for="studentMiddleName">Middle Name *</label>
              <input type="text" id="studentMiddleName" name="middle_name" required>
            </div>
            <div class="form-group">
              <label for="studentLastName">Last Name *</label>
              <input type="text" id="studentLastName" name="last_name" required>
            </div>
            <div class="form-group">
              <label for="studentGrade">Grade *</label>
              <select id="studentGrade" name="grade" required>
                <option value="">Select Grade</option>
                <option value="9">Grade 9</option>
                <option value="10">Grade 10</option>
                <option value="11">Grade 11</option>
                <option value="12">Grade 12</option>
              </select>
            </div>
            <div class="form-group">
              <label for="studentSection">Section *</label>
              <select id="studentSection" name="section" required>
                <option value="">Select Section</option>
                ${CONFIG.ACADEMIC.SECTIONS.map(section => `
                  <option value="${section}">${section}</option>
                `).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="studentStream">Stream</label>
              <select id="studentStream" name="stream">
                <option value="">Select Stream</option>
                <option value="Natural Science">Natural Science</option>
                <option value="Social Science">Social Science</option>
              </select>
            </div>
            <div class="form-group">
              <label for="studentGender">Gender *</label>
              <select id="studentGender" name="gender" required>
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div class="form-group">
              <label for="studentPhone">Phone *</label>
              <input type="tel" id="studentPhone" name="phone" required>
            </div>
            <div class="form-group">
              <label for="studentYear">Academic Year *</label>
              <input type="number" id="studentYear" name="year" value="${new Date().getFullYear()}" required>
            </div>
            <div class="form-group">
              <label for="studentNationality">Nationality *</label>
              <input type="text" id="studentNationality" name="nationality" value="Ethiopian" required>
            </div>
            <div class="form-group">
              <label for="studentRegion">Region *</label>
              <input type="text" id="studentRegion" name="region" required>
            </div>
            <div class="form-group">
              <label for="studentZone">Zone *</label>
              <input type="text" id="studentZone" name="zone" required>
            </div>
            <div class="form-group">
              <label for="studentDistrict">District *</label>
              <input type="text" id="studentDistrict" name="district" required>
            </div>
            <div class="form-group">
              <label for="studentKebele">Kebele *</label>
              <input type="text" id="studentKebele" name="kebele" required>
            </div>
            <div class="form-group">
              <label for="emergencyName">Emergency Contact Name *</label>
              <input type="text" id="emergencyName" name="emergency_name" required>
            </div>
            <div class="form-group">
              <label for="emergencyPhone">Emergency Contact Phone *</label>
              <input type="tel" id="emergencyPhone" name="emergency_phone" required>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" onclick="uiManager.closeModal('addStudentModal')">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary">
              Add Student
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  document.getElementById('studentFirstName').focus();
}

// Handle add student form submission
async function handleAddStudent(event) {
  event.preventDefault();
  
  const formData = new FormData(event.target);
  const studentData = Object.fromEntries(formData);
  
  try {
    const newStudent = await api.post(API_ENDPOINTS.REGISTRAR.STUDENTS, studentData);
    
    uiManager.showNotification('Student added successfully', 'success');
    uiManager.closeModal('addStudentModal');
    
    // Refresh student list
    loadStudentManagement();
    
  } catch (error) {
    console.error('Failed to add student:', error);
    uiManager.showNotification(error.message || 'Failed to add student', 'error');
  }
}

// View student details
async function viewStudent(studentId) {
  try {
    const student = await api.get(`${API_ENDPOINTS.REGISTRAR.STUDENTS}/${studentId}`);
    
    const modalHtml = `
      <div class="modal-overlay" id="viewStudentModal">
        <div class="modal-content large-modal">
          <div class="modal-header">
            <h3>Student Details</h3>
            <button class="modal-close" onclick="uiManager.closeModal('viewStudentModal')">&times;</button>
          </div>
          <div class="student-details">
            <div class="details-grid">
              <div class="detail-group">
                <label>Full Name:</label>
                <span>${student.first_name} ${student.middle_name} ${student.last_name}</span>
              </div>
              <div class="detail-group">
                <label>Grade:</label>
                <span>${student.grade}</span>
              </div>
              <div class="detail-group">
                <label>Section:</label>
                <span>${student.section}</span>
              </div>
              <div class="detail-group">
                <label>Stream:</label>
                <span>${student.stream || 'N/A'}</span>
              </div>
              <div class="detail-group">
                <label>Gender:</label>
                <span>${student.gender}</span>
              </div>
              <div class="detail-group">
                <label>Phone:</label>
                <span>${student.phone}</span>
              </div>
              <div class="detail-group">
                <label>Academic Year:</label>
                <span>${student.year}</span>
              </div>
              <div class="detail-group">
                <label>Nationality:</label>
                <span>${student.nationality}</span>
              </div>
              <div class="detail-group">
                <label>Region:</label>
                <span>${student.region}</span>
              </div>
              <div class="detail-group">
                <label>Zone:</label>
                <span>${student.zone}</span>
              </div>
              <div class="detail-group">
                <label>District:</label>
                <span>${student.district}</span>
              </div>
              <div class="detail-group">
                <label>Kebele:</label>
                <span>${student.kebele}</span>
              </div>
              <div class="detail-group">
                <label>Emergency Contact:</label>
                <span>${student.emergency_name}</span>
              </div>
              <div class="detail-group">
                <label>Emergency Phone:</label>
                <span>${student.emergency_phone}</span>
              </div>
              <div class="detail-group">
                <label>Created:</label>
                <span>${uiManager.formatDate(student.created_at)}</span>
              </div>
            </div>
          </div>
          <div class="modal-actions">
            <button class="btn btn-secondary" onclick="uiManager.closeModal('viewStudentModal')">
              Close
            </button>
            <button class="btn btn-warning" onclick="editStudent(${student.id}); uiManager.closeModal('viewStudentModal')">
              Edit Student
            </button>
            <button class="btn btn-info" onclick="viewStudentScores(${student.id}); uiManager.closeModal('viewStudentModal')">
              View Scores
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
  } catch (error) {
    console.error('Failed to load student details:', error);
    uiManager.showNotification('Failed to load student details', 'error');
  }
}

// Edit student
function editStudent(studentId) {
  const student = registrarState.students.find(s => s.id === studentId);
  if (!student) return;
  
  const modalHtml = `
    <div class="modal-overlay" id="editStudentModal">
      <div class="modal-content large-modal">
        <div class="modal-header">
          <h3>Edit Student</h3>
          <button class="modal-close" onclick="uiManager.closeModal('editStudentModal')">&times;</button>
        </div>
        <form id="editStudentForm" onsubmit="handleEditStudent(event, ${studentId})">
          <div class="form-grid">
            <div class="form-group">
              <label for="editFirstName">First Name *</label>
              <input type="text" id="editFirstName" name="first_name" value="${student.first_name}" required>
            </div>
            <div class="form-group">
              <label for="editMiddleName">Middle Name *</label>
              <input type="text" id="editMiddleName" name="middle_name" value="${student.middle_name}" required>
            </div>
            <div class="form-group">
              <label for="editLastName">Last Name *</label>
              <input type="text" id="editLastName" name="last_name" value="${student.last_name}" required>
            </div>
            <div class="form-group">
              <label for="editGrade">Grade *</label>
              <select id="editGrade" name="grade" required>
                <option value="9" ${student.grade == 9 ? 'selected' : ''}>Grade 9</option>
                <option value="10" ${student.grade == 10 ? 'selected' : ''}>Grade 10</option>
                <option value="11" ${student.grade == 11 ? 'selected' : ''}>Grade 11</option>
                <option value="12" ${student.grade == 12 ? 'selected' : ''}>Grade 12</option>
              </select>
            </div>
            <div class="form-group">
              <label for="editSection">Section *</label>
              <select id="editSection" name="section" required>
                ${CONFIG.ACADEMIC.SECTIONS.map(section => `
                  <option value="${section}" ${student.section === section ? 'selected' : ''}>${section}</option>
                `).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="editStream">Stream</label>
              <select id="editStream" name="stream">
                <option value="">Select Stream</option>
                <option value="Natural Science" ${student.stream === 'Natural Science' ? 'selected' : ''}>Natural Science</option>
                <option value="Social Science" ${student.stream === 'Social Science' ? 'selected' : ''}>Social Science</option>
              </select>
            </div>
            <div class="form-group">
              <label for="editPhone">Phone *</label>
              <input type="tel" id="editPhone" name="phone" value="${student.phone}" required>
            </div>
            <div class="form-group">
              <label for="editEmergencyName">Emergency Contact Name *</label>
              <input type="text" id="editEmergencyName" name="emergency_name" value="${student.emergency_name}" required>
            </div>
            <div class="form-group">
              <label for="editEmergencyPhone">Emergency Contact Phone *</label>
              <input type="tel" id="editEmergencyPhone" name="emergency_phone" value="${student.emergency_phone}" required>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" onclick="uiManager.closeModal('editStudentModal')">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary">
              Update Student
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  document.getElementById('editFirstName').focus();
}

// Handle edit student form submission
async function handleEditStudent(event, studentId) {
  event.preventDefault();
  
  const formData = new FormData(event.target);
  const studentData = Object.fromEntries(formData);
  
  try {
    await api.put(`${API_ENDPOINTS.REGISTRAR.STUDENTS}/${studentId}`, studentData);
    
    uiManager.showNotification('Student updated successfully', 'success');
    uiManager.closeModal('editStudentModal');
    
    // Refresh student list
    loadStudentManagement();
    
  } catch (error) {
    console.error('Failed to update student:', error);
    uiManager.showNotification(error.message || 'Failed to update student', 'error');
  }
}

// Delete student
function deleteStudent(studentId) {
  const student = registrarState.students.find(s => s.id === studentId);
  if (!student) return;
  
  uiManager.showConfirmDialog(
    `Are you sure you want to delete student "${student.first_name} ${student.last_name}"? This action cannot be undone and will remove all associated scores and records.`,
    async () => {
      try {
        await api.delete(`${API_ENDPOINTS.REGISTRAR.STUDENTS}/${studentId}`);
        uiManager.showNotification('Student deleted successfully', 'success');
        loadStudentManagement();
      } catch (error) {
        console.error('Failed to delete student:', error);
        uiManager.showNotification(error.message || 'Failed to delete student', 'error');
      }
    }
  );
}

// View student scores
async function viewStudentScores(studentId) {
  try {
    const scores = await api.get(`${API_ENDPOINTS.SCORES.STUDENT}/${studentId}`);
    const student = registrarState.students.find(s => s.id === studentId);
    
    const modalHtml = `
      <div class="modal-overlay" id="studentScoresModal">
        <div class="modal-content large-modal">
          <div class="modal-header">
            <h3>Scores for ${student.first_name} ${student.last_name}</h3>
            <button class="modal-close" onclick="uiManager.closeModal('studentScoresModal')">&times;</button>
          </div>
          <div class="scores-content">
            ${scores.length > 0 ? `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Exam Type</th>
                    <th>Score</th>
                    <th>Grade</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  ${scores.map(score => `
                    <tr>
                      <td>${score.subject}</td>
                      <td>${score.exam_type}</td>
                      <td>${score.score}</td>
                      <td>${uiManager.formatGrade(score.score)}</td>
                      <td>${uiManager.formatDate(score.created_at)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : '<p>No scores recorded for this student.</p>'}
          </div>
          <div class="modal-actions">
            <button class="btn btn-secondary" onclick="uiManager.closeModal('studentScoresModal')">
              Close
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
  } catch (error) {
    console.error('Failed to load student scores:', error);
    uiManager.showNotification('Failed to load student scores', 'error');
  }
}

// Load pending registrations
async function loadPendingRegistrations() {
  const content = document.getElementById('registrarContent');
  if (!content) return;
  
  uiManager.showLoading('registrarContent', 'Loading pending registrations...');
  
  try {
    const pendingRegs = await api.get(API_ENDPOINTS.REGISTRAR.PENDING);
    registrarState.pendingRegistrations = pendingRegs;
    
    content.innerHTML = `
      <div class="pending-registrations">
        <div class="section-header">
          <h3>Pending Registrations</h3>
          <div class="header-actions">
            <button class="btn btn-success" onclick="approveAllRegistrations()" 
                    ${pendingRegs.length === 0 ? 'disabled' : ''}>
              ✅ Approve All
            </button>
            <button class="btn btn-danger" onclick="rejectAllRegistrations()" 
                    ${pendingRegs.length === 0 ? 'disabled' : ''}>
              ❌ Reject All
            </button>
          </div>
        </div>
        
        ${pendingRegs.length > 0 ? `
          <div class="registrations-list">
            ${pendingRegs.map(reg => `
              <div class="registration-card">
                <div class="registration-header">
                  <h4>${reg.first_name} ${reg.middle_name} ${reg.last_name}</h4>
                  <span class="registration-date">${uiManager.formatDate(reg.created_at)}</span>
                </div>
                <div class="registration-details">
                  <div class="detail-row">
                    <span class="label">Role:</span>
                    <span class="value">${reg.role}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">Grade:</span>
                    <span class="value">${reg.grade || 'N/A'}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">Section:</span>
                    <span class="value">${reg.section || 'N/A'}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">Phone:</span>
                    <span class="value">${reg.phone}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">Gender:</span>
                    <span class="value">${reg.gender}</span>
                  </div>
                </div>
                <div class="registration-actions">
                  <button class="btn btn-info btn-sm" onclick="viewRegistrationDetails(${reg.id})">
                    👁️ View Details
                  </button>
                  <button class="btn btn-success btn-sm" onclick="approveRegistration(${reg.id})">
                    ✅ Approve
                  </button>
                  <button class="btn btn-danger btn-sm" onclick="rejectRegistration(${reg.id})">
                    ❌ Reject
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <h4>No Pending Registrations</h4>
            <p>All registrations have been processed.</p>
          </div>
        `}
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load pending registrations:', error);
    content.innerHTML = `
      <div class="error-state">
        <h3>Failed to Load Registrations</h3>
        <p>Unable to load pending registrations. Please try again.</p>
        <button class="btn btn-primary" onclick="loadPendingRegistrations()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('registrarContent');
  }
}

// Approve registration
async function approveRegistration(registrationId) {
  try {
    await api.post(`${API_ENDPOINTS.REGISTRAR.PENDING}/${registrationId}/approve`);
    uiManager.showNotification('Registration approved successfully', 'success');
    loadPendingRegistrations();
  } catch (error) {
    console.error('Failed to approve registration:', error);
    uiManager.showNotification('Failed to approve registration', 'error');
  }
}

// Reject registration
function rejectRegistration(registrationId) {
  uiManager.showConfirmDialog(
    'Are you sure you want to reject this registration? This action cannot be undone.',
    async () => {
      try {
        await api.post(`${API_ENDPOINTS.REGISTRAR.PENDING}/${registrationId}/reject`);
        uiManager.showNotification('Registration rejected', 'success');
        loadPendingRegistrations();
      } catch (error) {
        console.error('Failed to reject registration:', error);
        uiManager.showNotification('Failed to reject registration', 'error');
      }
    }
  );
}

// Load registrar reports
async function loadRegistrarReports() {
  const content = document.getElementById('registrarContent');
  if (!content) return;
  
  content.innerHTML = `
    <div class="registrar-reports">
      <div class="section-header">
        <h3>Registrar Reports</h3>
      </div>
      
      <div class="reports-grid">
        <div class="report-card" onclick="generateRegistrarReport('enrollment')">
          <div class="report-icon">📊</div>
          <h4>Enrollment Report</h4>
          <p>Student enrollment statistics by grade and section</p>
        </div>
        
        <div class="report-card" onclick="generateRegistrarReport('demographics')">
          <div class="report-icon">👥</div>
          <h4>Demographics Report</h4>
          <p>Student demographics and distribution analysis</p>
        </div>
        
        <div class="report-card" onclick="generateRegistrarReport('teacher-assignments')">
          <div class="report-icon">👨‍🏫</div>
          <h4>Teacher Assignments</h4>
          <p>Teacher-class assignments and workload distribution</p>
        </div>
        
        <div class="report-card" onclick="generateRegistrarReport('academic-summary')">
          <div class="report-icon">📈</div>
          <h4>Academic Summary</h4>
          <p>Overall academic performance summary</p>
        </div>
      </div>
    </div>
  `;
}

// Generate registrar report
async function generateRegistrarReport(reportType) {
  try {
    uiManager.showNotification('Generating report...', 'info');
    
    const response = await api.get(`${API_ENDPOINTS.REPORTS.REGISTRAR}/${reportType}`);
    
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

// Load bulk operations
async function loadBulkOperations() {
  const content = document.getElementById('registrarContent');
  if (!content) return;
  
  content.innerHTML = `
    <div class="bulk-operations">
      <div class="section-header">
        <h3>Bulk Operations</h3>
      </div>
      
      <div class="operations-grid">
        <div class="operation-card">
          <h4>📥 Import Students</h4>
          <p>Import multiple students from CSV file</p>
          <input type="file" id="studentsFile" accept=".csv" style="margin: 10px 0;">
          <button class="btn btn-primary" onclick="importStudentsFromFile()">
            Import Students
          </button>
        </div>
        
        <div class="operation-card">
          <h4>📥 Import Teachers</h4>
          <p>Import multiple teachers from CSV file</p>
          <input type="file" id="teachersFile" accept=".csv" style="margin: 10px 0;">
          <button class="btn btn-primary" onclick="importTeachersFromFile()">
            Import Teachers
          </button>
        </div>
        
        <div class="operation-card">
          <h4>⬆️ Grade Promotion</h4>
          <p>Promote students to next grade level</p>
          <div class="promotion-controls">
            <select id="promoteFromGrade">
              <option value="">Select Grade to Promote From</option>
              <option value="9">Grade 9</option>
              <option value="10">Grade 10</option>
              <option value="11">Grade 11</option>
            </select>
            <button class="btn btn-warning" onclick="promoteGrade()">
              Promote Grade
            </button>
          </div>
        </div>
        
        <div class="operation-card">
          <h4>📤 Export Data</h4>
          <p>Export student and teacher data</p>
          <div class="export-controls">
            <button class="btn btn-secondary" onclick="exportAllStudents()">
              Export Students
            </button>
            <button class="btn btn-secondary" onclick="exportAllTeachers()">
              Export Teachers
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

// Setup registrar event listeners
function setupRegistrarEventListeners() {
  // Add any additional event listeners specific to registrar functionality
  console.log('Registrar event listeners setup complete');
}

// Handle registrar navigation (called from app.js)
function handleregistrarNavigation(action) {
  showRegistrarView(action);
}

// Global registrar navigation handler
window.handleregistrarNavigation = handleregistrarNavigation;

// Load teacher management interface
async function loadTeacherManagement() {
  const content = document.getElementById('registrarContent');
  if (!content) return;
  
  uiManager.showLoading('registrarContent', 'Loading teachers...');
  
  try {
    // Load all teachers
    const teachers = await api.get(API_ENDPOINTS.REGISTRAR.TEACHERS);
    registrarState.teachers = teachers;
    
    content.innerHTML = `
      <div class="teacher-management">
        <div class="section-header">
          <h3>Teacher Management</h3>
          <div class="header-actions">
            <button class="btn btn-primary" onclick="showAddTeacherModal()">
              ➕ Add Teacher
            </button>
            <button class="btn btn-secondary" onclick="exportTeachers()">
              📤 Export Teachers
            </button>
            <button class="btn btn-info" onclick="importTeachers()">
              📥 Import Teachers
            </button>
          </div>
        </div>
        
        <div class="filters-section">
          <div class="filter-group">
            <label for="subjectFilter">Filter by Subject:</label>
            <select id="subjectFilter" onchange="filterTeachers()">
              <option value="">All Subjects</option>
              ${Object.values(CONFIG.SUBJECTS).flat().filter((subject, index, arr) => arr.indexOf(subject) === index).map(subject => `
                <option value="${subject}">${subject}</option>
              `).join('')}
            </select>
          </div>
          <div class="filter-group">
            <label for="genderFilter">Filter by Gender:</label>
            <select id="genderFilter" onchange="filterTeachers()">
              <option value="">All Genders</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div class="filter-group">
            <input type="text" id="searchTeachers" placeholder="Search teachers..." 
                   class="search-input" data-table-id="teachersTable" />
          </div>
        </div>
        
        <div class="table-container">
          <table id="teachersTable" class="data-table">
            <thead>
              <tr>
                <th class="sortable">Name</th>
                <th class="sortable">Subject Specialty</th>
                <th class="sortable">Gender</th>
                <th class="sortable">Phone</th>
                <th class="sortable">Year</th>
                <th class="sortable">Assignments</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${teachers.map(teacher => `
                <tr data-teacher-id="${teacher.id}" data-subject="${teacher.subject_specialty}" 
                    data-gender="${teacher.gender}">
                  <td>${teacher.first_name} ${teacher.middle_name} ${teacher.last_name}</td>
                  <td>${teacher.subject_specialty}</td>
                  <td>${teacher.gender}</td>
                  <td>${teacher.phone}</td>
                  <td>${teacher.year}</td>
                  <td>
                    <span class="assignment-count">${teacher.assignments ? teacher.assignments.length : 0} classes</span>
                  </td>
                  <td class="actions">
                    <button class="btn btn-sm btn-info" onclick="viewTeacher(${teacher.id})" title="View Details">
                      👁️
                    </button>
                    <button class="btn btn-sm btn-warning" onclick="editTeacher(${teacher.id})" title="Edit Teacher">
                      ✏️
                    </button>
                    <button class="btn btn-sm btn-success" onclick="manageAssignments(${teacher.id})" title="Manage Assignments">
                      📚
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteTeacher(${teacher.id})" title="Delete Teacher">
                      🗑️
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
    console.error('Failed to load teachers:', error);
    content.innerHTML = `
      <div class="error-state">
        <h3>Failed to Load Teachers</h3>
        <p>Unable to load teacher data. Please try again.</p>
        <button class="btn btn-primary" onclick="loadTeacherManagement()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('registrarContent');
  }
}

// Filter teachers based on selected criteria
function filterTeachers() {
  const subjectFilter = document.getElementById('subjectFilter').value;
  const genderFilter = document.getElementById('genderFilter').value;
  const table = document.getElementById('teachersTable');
  
  if (!table) return;
  
  const rows = table.querySelectorAll('tbody tr');
  
  rows.forEach(row => {
    const teacherSubject = row.dataset.subject;
    const teacherGender = row.dataset.gender;
    
    const subjectMatch = !subjectFilter || teacherSubject === subjectFilter;
    const genderMatch = !genderFilter || teacherGender === genderFilter;
    
    row.style.display = (subjectMatch && genderMatch) ? '' : 'none';
  });
}

// Show add teacher modal
function showAddTeacherModal() {
  const modalHtml = `
    <div class="modal-overlay" id="addTeacherModal">
      <div class="modal-content large-modal">
        <div class="modal-header">
          <h3>Add New Teacher</h3>
          <button class="modal-close" onclick="uiManager.closeModal('addTeacherModal')">&times;</button>
        </div>
        <form id="addTeacherForm" onsubmit="handleAddTeacher(event)">
          <div class="form-grid">
            <div class="form-group">
              <label for="teacherFirstName">First Name *</label>
              <input type="text" id="teacherFirstName" name="first_name" required>
            </div>
            <div class="form-group">
              <label for="teacherMiddleName">Middle Name *</label>
              <input type="text" id="teacherMiddleName" name="middle_name" required>
            </div>
            <div class="form-group">
              <label for="teacherLastName">Last Name *</label>
              <input type="text" id="teacherLastName" name="last_name" required>
            </div>
            <div class="form-group">
              <label for="teacherGender">Gender *</label>
              <select id="teacherGender" name="gender" required>
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div class="form-group">
              <label for="teacherPhone">Phone *</label>
              <input type="tel" id="teacherPhone" name="phone" required>
            </div>
            <div class="form-group">
              <label for="teacherSubject">Subject Specialty *</label>
              <select id="teacherSubject" name="subject_specialty" required>
                <option value="">Select Subject</option>
                ${Object.values(CONFIG.SUBJECTS).flat().filter((subject, index, arr) => arr.indexOf(subject) === index).map(subject => `
                  <option value="${subject}">${subject}</option>
                `).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="teacherYear">Academic Year *</label>
              <input type="number" id="teacherYear" name="year" value="${new Date().getFullYear()}" required>
            </div>
            <div class="form-group">
              <label for="teacherNationality">Nationality *</label>
              <input type="text" id="teacherNationality" name="nationality" value="Ethiopian" required>
            </div>
            <div class="form-group">
              <label for="teacherRegion">Region *</label>
              <input type="text" id="teacherRegion" name="region" required>
            </div>
            <div class="form-group">
              <label for="teacherZone">Zone *</label>
              <input type="text" id="teacherZone" name="zone" required>
            </div>
            <div class="form-group">
              <label for="teacherDistrict">District *</label>
              <input type="text" id="teacherDistrict" name="district" required>
            </div>
            <div class="form-group">
              <label for="teacherKebele">Kebele *</label>
              <input type="text" id="teacherKebele" name="kebele" required>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" onclick="uiManager.closeModal('addTeacherModal')">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary">
              Add Teacher
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  document.getElementById('teacherFirstName').focus();
}

// Handle add teacher form submission
async function handleAddTeacher(event) {
  event.preventDefault();
  
  const formData = new FormData(event.target);
  const teacherData = Object.fromEntries(formData);
  
  try {
    const newTeacher = await api.post(API_ENDPOINTS.REGISTRAR.TEACHERS, teacherData);
    
    uiManager.showNotification('Teacher added successfully', 'success');
    uiManager.closeModal('addTeacherModal');
    
    // Refresh teacher list
    loadTeacherManagement();
    
  } catch (error) {
    console.error('Failed to add teacher:', error);
    uiManager.showNotification(error.message || 'Failed to add teacher', 'error');
  }
}

// View teacher details
async function viewTeacher(teacherId) {
  try {
    const teacher = await api.get(`${API_ENDPOINTS.REGISTRAR.TEACHERS}/${teacherId}`);
    
    const modalHtml = `
      <div class="modal-overlay" id="viewTeacherModal">
        <div class="modal-content large-modal">
          <div class="modal-header">
            <h3>Teacher Details</h3>
            <button class="modal-close" onclick="uiManager.closeModal('viewTeacherModal')">&times;</button>
          </div>
          <div class="teacher-details">
            <div class="details-grid">
              <div class="detail-group">
                <label>Full Name:</label>
                <span>${teacher.first_name} ${teacher.middle_name} ${teacher.last_name}</span>
              </div>
              <div class="detail-group">
                <label>Subject Specialty:</label>
                <span>${teacher.subject_specialty}</span>
              </div>
              <div class="detail-group">
                <label>Gender:</label>
                <span>${teacher.gender}</span>
              </div>
              <div class="detail-group">
                <label>Phone:</label>
                <span>${teacher.phone}</span>
              </div>
              <div class="detail-group">
                <label>Academic Year:</label>
                <span>${teacher.year}</span>
              </div>
              <div class="detail-group">
                <label>Nationality:</label>
                <span>${teacher.nationality}</span>
              </div>
              <div class="detail-group">
                <label>Region:</label>
                <span>${teacher.region}</span>
              </div>
              <div class="detail-group">
                <label>Zone:</label>
                <span>${teacher.zone}</span>
              </div>
              <div class="detail-group">
                <label>District:</label>
                <span>${teacher.district}</span>
              </div>
              <div class="detail-group">
                <label>Kebele:</label>
                <span>${teacher.kebele}</span>
              </div>
              <div class="detail-group">
                <label>Created:</label>
                <span>${uiManager.formatDate(teacher.created_at)}</span>
              </div>
            </div>
            
            ${teacher.assignments && teacher.assignments.length > 0 ? `
              <div class="assignments-section">
                <h4>Current Assignments</h4>
                <div class="assignments-list">
                  ${teacher.assignments.map(assignment => `
                    <div class="assignment-item">
                      <span>Grade ${assignment.grade} - Section ${assignment.section}</span>
                      <span>${assignment.subject}</span>
                      ${assignment.stream ? `<span>(${assignment.stream})</span>` : ''}
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : '<p>No current assignments</p>'}
          </div>
          <div class="modal-actions">
            <button class="btn btn-secondary" onclick="uiManager.closeModal('viewTeacherModal')">
              Close
            </button>
            <button class="btn btn-warning" onclick="editTeacher(${teacher.id}); uiManager.closeModal('viewTeacherModal')">
              Edit Teacher
            </button>
            <button class="btn btn-info" onclick="manageAssignments(${teacher.id}); uiManager.closeModal('viewTeacherModal')">
              Manage Assignments
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
  } catch (error) {
    console.error('Failed to load teacher details:', error);
    uiManager.showNotification('Failed to load teacher details', 'error');
  }
}

// Edit teacher
function editTeacher(teacherId) {
  const teacher = registrarState.teachers.find(t => t.id === teacherId);
  if (!teacher) return;
  
  const modalHtml = `
    <div class="modal-overlay" id="editTeacherModal">
      <div class="modal-content large-modal">
        <div class="modal-header">
          <h3>Edit Teacher</h3>
          <button class="modal-close" onclick="uiManager.closeModal('editTeacherModal')">&times;</button>
        </div>
        <form id="editTeacherForm" onsubmit="handleEditTeacher(event, ${teacherId})">
          <div class="form-grid">
            <div class="form-group">
              <label for="editTeacherFirstName">First Name *</label>
              <input type="text" id="editTeacherFirstName" name="first_name" value="${teacher.first_name}" required>
            </div>
            <div class="form-group">
              <label for="editTeacherMiddleName">Middle Name *</label>
              <input type="text" id="editTeacherMiddleName" name="middle_name" value="${teacher.middle_name}" required>
            </div>
            <div class="form-group">
              <label for="editTeacherLastName">Last Name *</label>
              <input type="text" id="editTeacherLastName" name="last_name" value="${teacher.last_name}" required>
            </div>
            <div class="form-group">
              <label for="editTeacherSubject">Subject Specialty *</label>
              <select id="editTeacherSubject" name="subject_specialty" required>
                ${Object.values(CONFIG.SUBJECTS).flat().filter((subject, index, arr) => arr.indexOf(subject) === index).map(subject => `
                  <option value="${subject}" ${teacher.subject_specialty === subject ? 'selected' : ''}>${subject}</option>
                `).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="editTeacherPhone">Phone *</label>
              <input type="tel" id="editTeacherPhone" name="phone" value="${teacher.phone}" required>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" onclick="uiManager.closeModal('editTeacherModal')">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary">
              Update Teacher
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  document.getElementById('editTeacherFirstName').focus();
}

// Handle edit teacher form submission
async function handleEditTeacher(event, teacherId) {
  event.preventDefault();
  
  const formData = new FormData(event.target);
  const teacherData = Object.fromEntries(formData);
  
  try {
    await api.put(`${API_ENDPOINTS.REGISTRAR.TEACHERS}/${teacherId}`, teacherData);
    
    uiManager.showNotification('Teacher updated successfully', 'success');
    uiManager.closeModal('editTeacherModal');
    
    // Refresh teacher list
    loadTeacherManagement();
    
  } catch (error) {
    console.error('Failed to update teacher:', error);
    uiManager.showNotification(error.message || 'Failed to update teacher', 'error');
  }
}

// Delete teacher
function deleteTeacher(teacherId) {
  const teacher = registrarState.teachers.find(t => t.id === teacherId);
  if (!teacher) return;
  
  uiManager.showConfirmDialog(
    `Are you sure you want to delete teacher "${teacher.first_name} ${teacher.last_name}"? This action cannot be undone and will remove all associated assignments.`,
    async () => {
      try {
        await api.delete(`${API_ENDPOINTS.REGISTRAR.TEACHERS}/${teacherId}`);
        uiManager.showNotification('Teacher deleted successfully', 'success');
        loadTeacherManagement();
      } catch (error) {
        console.error('Failed to delete teacher:', error);
        uiManager.showNotification(error.message || 'Failed to delete teacher', 'error');
      }
    }
  );
}

// Manage teacher assignments
async function manageAssignments(teacherId) {
  try {
    const teacher = await api.get(`${API_ENDPOINTS.REGISTRAR.TEACHERS}/${teacherId}`);
    
    const modalHtml = `
      <div class="modal-overlay" id="assignmentsModal">
        <div class="modal-content large-modal">
          <div class="modal-header">
            <h3>Manage Assignments - ${teacher.first_name} ${teacher.last_name}</h3>
            <button class="modal-close" onclick="uiManager.closeModal('assignmentsModal')">&times;</button>
          </div>
          <div class="assignments-content">
            <div class="current-assignments">
              <h4>Current Assignments</h4>
              ${teacher.assignments && teacher.assignments.length > 0 ? `
                <div class="assignments-list">
                  ${teacher.assignments.map(assignment => `
                    <div class="assignment-item">
                      <div class="assignment-info">
                        <strong>Grade ${assignment.grade} - Section ${assignment.section}</strong>
                        <span>${assignment.subject}</span>
                        ${assignment.stream ? `<span>(${assignment.stream})</span>` : ''}
                      </div>
                      <button class="btn btn-sm btn-danger" onclick="removeAssignment(${assignment.id})">
                        Remove
                      </button>
                    </div>
                  `).join('')}
                </div>
              ` : '<p>No current assignments</p>'}
            </div>
            
            <div class="add-assignment">
              <h4>Add New Assignment</h4>
              <form id="addAssignmentForm" onsubmit="handleAddAssignment(event, ${teacherId})">
                <div class="form-grid">
                  <div class="form-group">
                    <label for="assignmentGrade">Grade *</label>
                    <select id="assignmentGrade" name="grade" required>
                      <option value="">Select Grade</option>
                      <option value="9">Grade 9</option>
                      <option value="10">Grade 10</option>
                      <option value="11">Grade 11</option>
                      <option value="12">Grade 12</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="assignmentSection">Section *</label>
                    <select id="assignmentSection" name="section" required>
                      <option value="">Select Section</option>
                      ${CONFIG.ACADEMIC.SECTIONS.map(section => `
                        <option value="${section}">${section}</option>
                      `).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="assignmentSubject">Subject *</label>
                    <select id="assignmentSubject" name="subject" required>
                      <option value="">Select Subject</option>
                      <option value="${teacher.subject_specialty}" selected>${teacher.subject_specialty}</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="assignmentStream">Stream</label>
                    <select id="assignmentStream" name="stream">
                      <option value="">Select Stream</option>
                      <option value="Natural Science">Natural Science</option>
                      <option value="Social Science">Social Science</option>
                    </select>
                  </div>
                </div>
                <button type="submit" class="btn btn-primary">Add Assignment</button>
              </form>
            </div>
          </div>
          <div class="modal-actions">
            <button class="btn btn-secondary" onclick="uiManager.closeModal('assignmentsModal')">
              Close
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
  } catch (error) {
    console.error('Failed to load teacher assignments:', error);
    uiManager.showNotification('Failed to load teacher assignments', 'error');
  }
}

// Handle add assignment form submission
async function handleAddAssignment(event, teacherId) {
  event.preventDefault();
  
  const formData = new FormData(event.target);
  const assignmentData = Object.fromEntries(formData);
  assignmentData.teacher_id = teacherId;
  assignmentData.academic_year = new Date().getFullYear();
  
  try {
    await api.post(`${API_ENDPOINTS.TEACHERS.ASSIGNMENTS(teacherId)}`, assignmentData);
    
    uiManager.showNotification('Assignment added successfully', 'success');
    
    // Refresh the assignments modal
    uiManager.closeModal('assignmentsModal');
    manageAssignments(teacherId);
    
  } catch (error) {
    console.error('Failed to add assignment:', error);
    uiManager.showNotification(error.message || 'Failed to add assignment', 'error');
  }
}

// Remove assignment
async function removeAssignment(assignmentId) {
  uiManager.showConfirmDialog(
    'Are you sure you want to remove this assignment?',
    async () => {
      try {
        await api.delete(`${API_ENDPOINTS.TEACHERS.ASSIGNMENTS}/${assignmentId}`);
        uiManager.showNotification('Assignment removed successfully', 'success');
        
        // Refresh the current modal
        const modal = document.getElementById('assignmentsModal');
        if (modal) {
          const teacherId = modal.querySelector('[onclick*="handleAddAssignment"]').onclick.toString().match(/\d+/)[0];
          uiManager.closeModal('assignmentsModal');
          manageAssignments(parseInt(teacherId));
        }
        
      } catch (error) {
        console.error('Failed to remove assignment:', error);
        uiManager.showNotification('Failed to remove assignment', 'error');
      }
    }
  );
}

// Load grade promotions interface
async function loadGradePromotions() {
  const content = document.getElementById('registrarContent');
  if (!content) return;
  
  content.innerHTML = `
    <div class="grade-promotions">
      <div class="section-header">
        <h3>Grade Promotions</h3>
      </div>
      
      <div class="promotion-warning">
        <div class="warning-message">
          ⚠️ <strong>Warning:</strong> Grade promotion is a critical operation that affects multiple students. 
          Please ensure you have a backup before proceeding.
        </div>
      </div>
      
      <div class="promotion-options">
        <div class="promotion-card">
          <h4>Promote Entire Grade</h4>
          <p>Promote all students from one grade to the next</p>
          <div class="promotion-controls">
            <select id="promoteFromGrade">
              <option value="">Select Grade to Promote From</option>
              <option value="9">Grade 9 → Grade 10</option>
              <option value="10">Grade 10 → Grade 11</option>
              <option value="11">Grade 11 → Grade 12</option>
            </select>
            <button class="btn btn-warning" onclick="promoteEntireGrade()">
              Promote Grade
            </button>
          </div>
        </div>
        
        <div class="promotion-card">
          <h4>Selective Promotion</h4>
          <p>Promote selected students based on performance criteria</p>
          <div class="promotion-controls">
            <select id="selectiveGrade">
              <option value="">Select Grade</option>
              <option value="9">Grade 9</option>
              <option value="10">Grade 10</option>
              <option value="11">Grade 11</option>
            </select>
            <input type="number" id="minimumScore" placeholder="Minimum average score" min="0" max="100">
            <button class="btn btn-info" onclick="showSelectivePromotion()">
              Review Eligible Students
            </button>
          </div>
        </div>
        
        <div class="promotion-card">
          <h4>Graduation</h4>
          <p>Graduate Grade 12 students who meet requirements</p>
          <div class="promotion-controls">
            <input type="number" id="graduationScore" placeholder="Minimum graduation score" min="0" max="100" value="50">
            <button class="btn btn-success" onclick="processGraduation()">
              Process Graduation
            </button>
          </div>
        </div>
      </div>
      
      <div class="promotion-history">
        <h4>Recent Promotions</h4>
        <p>Promotion history will be displayed here...</p>
      </div>
    </div>
  `;
}

// Promote entire grade
async function promoteEntireGrade() {
  const fromGrade = document.getElementById('promoteFromGrade').value;
  if (!fromGrade) {
    uiManager.showNotification('Please select a grade to promote from', 'error');
    return;
  }
  
  const toGrade = parseInt(fromGrade) + 1;
  
  uiManager.showConfirmDialog(
    `Are you sure you want to promote all Grade ${fromGrade} students to Grade ${toGrade}? This action cannot be undone.`,
    async () => {
      try {
        const result = await api.post(`${API_ENDPOINTS.REGISTRAR.PROMOTE}/grade`, {
          from_grade: parseInt(fromGrade),
          to_grade: toGrade
        });
        
        uiManager.showNotification(
          `Successfully promoted ${result.promoted_count} students from Grade ${fromGrade} to Grade ${toGrade}`, 
          'success'
        );
        
      } catch (error) {
        console.error('Failed to promote grade:', error);
        uiManager.showNotification('Failed to promote grade', 'error');
      }
    }
  );
}

// Export functions for students and teachers
async function exportStudents() {
  try {
    const response = await api.get(`${API_ENDPOINTS.REGISTRAR.STUDENTS}/export`);
    
    // Create and download CSV file
    const blob = new Blob([response], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `students_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    uiManager.showNotification('Students exported successfully', 'success');
    
  } catch (error) {
    console.error('Failed to export students:', error);
    uiManager.showNotification('Failed to export students', 'error');
  }
}

async function exportTeachers() {
  try {
    const response = await api.get(`${API_ENDPOINTS.REGISTRAR.TEACHERS}/export`);
    
    // Create and download CSV file
    const blob = new Blob([response], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teachers_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    uiManager.showNotification('Teachers exported successfully', 'success');
    
  } catch (error) {
    console.error('Failed to export teachers:', error);
    uiManager.showNotification('Failed to export teachers', 'error');
  }
}
// Import students from CSV file
async function importStudentsFromFile() {
  const fileInput = document.getElementById('studentsFile');
  const file = fileInput.files[0];
  
  if (!file) {
    uiManager.showNotification('Please select a CSV file', 'error');
    return;
  }
  
  if (!file.name.endsWith('.csv')) {
    uiManager.showNotification('Please select a valid CSV file', 'error');
    return;
  }
  
  try {
    const formData = new FormData();
    formData.append('students', file);
    
    uiManager.showNotification('Importing students...', 'info');
    
    const response = await fetch(`${CONFIG.API.BASE_URL}${API_ENDPOINTS.REGISTRAR.STUDENTS}/import`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${api.token}`
      },
      body: formData
    });
    
    if (!response.ok) {
      throw new Error('Import failed');
    }
    
    const result = await response.json();
    
    uiManager.showNotification(
      `Successfully imported ${result.imported_count} students. ${result.failed_count || 0} failed.`, 
      'success'
    );
    
    // Clear file input
    fileInput.value = '';
    
    // Refresh dashboard if we're on it
    if (registrarState.currentView === 'dashboard') {
      loadRegistrarDashboard();
    }
    
  } catch (error) {
    console.error('Failed to import students:', error);
    uiManager.showNotification('Failed to import students', 'error');
  }
}

// Import teachers from CSV file
async function importTeachersFromFile() {
  const fileInput = document.getElementById('teachersFile');
  const file = fileInput.files[0];
  
  if (!file) {
    uiManager.showNotification('Please select a CSV file', 'error');
    return;
  }
  
  if (!file.name.endsWith('.csv')) {
    uiManager.showNotification('Please select a valid CSV file', 'error');
    return;
  }
  
  try {
    const formData = new FormData();
    formData.append('teachers', file);
    
    uiManager.showNotification('Importing teachers...', 'info');
    
    const response = await fetch(`${CONFIG.API.BASE_URL}${API_ENDPOINTS.REGISTRAR.TEACHERS}/import`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${api.token}`
      },
      body: formData
    });
    
    if (!response.ok) {
      throw new Error('Import failed');
    }
    
    const result = await response.json();
    
    uiManager.showNotification(
      `Successfully imported ${result.imported_count} teachers. ${result.failed_count || 0} failed.`, 
      'success'
    );
    
    // Clear file input
    fileInput.value = '';
    
    // Refresh dashboard if we're on it
    if (registrarState.currentView === 'dashboard') {
      loadRegistrarDashboard();
    }
    
  } catch (error) {
    console.error('Failed to import teachers:', error);
    uiManager.showNotification('Failed to import teachers', 'error');
  }
}

// Promote grade (from bulk operations)
async function promoteGrade() {
  const fromGrade = document.getElementById('promoteFromGrade').value;
  if (!fromGrade) {
    uiManager.showNotification('Please select a grade to promote from', 'error');
    return;
  }
  
  const toGrade = parseInt(fromGrade) + 1;
  if (toGrade > 12) {
    uiManager.showNotification('Grade 12 students should be graduated, not promoted', 'error');
    return;
  }
  
  uiManager.showConfirmDialog(
    `Are you sure you want to promote all Grade ${fromGrade} students to Grade ${toGrade}? This action cannot be undone.`,
    async () => {
      try {
        const result = await api.post(`${API_ENDPOINTS.REGISTRAR.PROMOTE}/grade`, {
          from_grade: parseInt(fromGrade),
          to_grade: toGrade
        });
        
        uiManager.showNotification(
          `Successfully promoted ${result.promoted_count} students from Grade ${fromGrade} to Grade ${toGrade}`, 
          'success'
        );
        
        // Reset the select
        document.getElementById('promoteFromGrade').value = '';
        
      } catch (error) {
        console.error('Failed to promote grade:', error);
        uiManager.showNotification('Failed to promote grade', 'error');
      }
    }
  );
}

// Export all students
async function exportAllStudents() {
  try {
    uiManager.showNotification('Exporting students...', 'info');
    
    const response = await fetch(`${CONFIG.API.BASE_URL}${API_ENDPOINTS.REGISTRAR.STUDENTS}/export`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${api.token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('Export failed');
    }
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `all_students_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    uiManager.showNotification('Students exported successfully', 'success');
    
  } catch (error) {
    console.error('Failed to export students:', error);
    uiManager.showNotification('Failed to export students', 'error');
  }
}

// Export all teachers
async function exportAllTeachers() {
  try {
    uiManager.showNotification('Exporting teachers...', 'info');
    
    const response = await fetch(`${CONFIG.API.BASE_URL}${API_ENDPOINTS.REGISTRAR.TEACHERS}/export`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${api.token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('Export failed');
    }
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `all_teachers_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    uiManager.showNotification('Teachers exported successfully', 'success');
    
  } catch (error) {
    console.error('Failed to export teachers:', error);
    uiManager.showNotification('Failed to export teachers', 'error');
  }
}

// Show selective promotion interface
async function showSelectivePromotion() {
  const grade = document.getElementById('selectiveGrade').value;
  const minimumScore = document.getElementById('minimumScore').value;
  
  if (!grade) {
    uiManager.showNotification('Please select a grade', 'error');
    return;
  }
  
  if (!minimumScore || minimumScore < 0 || minimumScore > 100) {
    uiManager.showNotification('Please enter a valid minimum score (0-100)', 'error');
    return;
  }
  
  try {
    const eligibleStudents = await api.get(`${API_ENDPOINTS.REGISTRAR.PROMOTE}/eligible`, {
      params: {
        grade: parseInt(grade),
        minimum_score: parseFloat(minimumScore)
      }
    });
    
    const modalHtml = `
      <div class="modal-overlay" id="selectivePromotionModal">
        <div class="modal-content large-modal">
          <div class="modal-header">
            <h3>Selective Promotion - Grade ${grade}</h3>
            <button class="modal-close" onclick="uiManager.closeModal('selectivePromotionModal')">&times;</button>
          </div>
          <div class="selective-promotion-content">
            <p>Students eligible for promotion (minimum score: ${minimumScore}):</p>
            
            ${eligibleStudents.length > 0 ? `
              <div class="eligible-students">
                <div class="students-header">
                  <label>
                    <input type="checkbox" id="selectAllEligible" onchange="toggleAllEligible()">
                    Select All (${eligibleStudents.length} students)
                  </label>
                </div>
                <div class="students-list">
                  ${eligibleStudents.map(student => `
                    <div class="student-item">
                      <label>
                        <input type="checkbox" class="student-checkbox" value="${student.id}">
                        ${student.first_name} ${student.last_name} - Average: ${student.average_score}
                      </label>
                    </div>
                  `).join('')}
                </div>
              </div>
              
              <div class="promotion-actions">
                <button class="btn btn-success" onclick="promoteSelectedStudents(${grade})">
                  Promote Selected Students
                </button>
              </div>
            ` : `
              <div class="no-eligible">
                <p>No students meet the minimum score requirement for promotion.</p>
              </div>
            `}
          </div>
          <div class="modal-actions">
            <button class="btn btn-secondary" onclick="uiManager.closeModal('selectivePromotionModal')">
              Close
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
  } catch (error) {
    console.error('Failed to load eligible students:', error);
    uiManager.showNotification('Failed to load eligible students', 'error');
  }
}

// Toggle all eligible students selection
function toggleAllEligible() {
  const selectAll = document.getElementById('selectAllEligible');
  const checkboxes = document.querySelectorAll('.student-checkbox');
  
  checkboxes.forEach(checkbox => {
    checkbox.checked = selectAll.checked;
  });
}

// Promote selected students
async function promoteSelectedStudents(fromGrade) {
  const selectedCheckboxes = document.querySelectorAll('.student-checkbox:checked');
  const studentIds = Array.from(selectedCheckboxes).map(cb => parseInt(cb.value));
  
  if (studentIds.length === 0) {
    uiManager.showNotification('Please select at least one student to promote', 'error');
    return;
  }
  
  const toGrade = parseInt(fromGrade) + 1;
  
  uiManager.showConfirmDialog(
    `Are you sure you want to promote ${studentIds.length} selected students from Grade ${fromGrade} to Grade ${toGrade}?`,
    async () => {
      try {
        const result = await api.post(`${API_ENDPOINTS.REGISTRAR.PROMOTE}/selective`, {
          student_ids: studentIds,
          from_grade: parseInt(fromGrade),
          to_grade: toGrade
        });
        
        uiManager.showNotification(
          `Successfully promoted ${result.promoted_count} students to Grade ${toGrade}`, 
          'success'
        );
        
        uiManager.closeModal('selectivePromotionModal');
        
      } catch (error) {
        console.error('Failed to promote selected students:', error);
        uiManager.showNotification('Failed to promote selected students', 'error');
      }
    }
  );
}

// Process graduation for Grade 12 students
async function processGraduation() {
  const graduationScore = document.getElementById('graduationScore').value;
  
  if (!graduationScore || graduationScore < 0 || graduationScore > 100) {
    uiManager.showNotification('Please enter a valid graduation score (0-100)', 'error');
    return;
  }
  
  uiManager.showConfirmDialog(
    `Are you sure you want to process graduation for Grade 12 students with minimum score of ${graduationScore}?`,
    async () => {
      try {
        const result = await api.post(`${API_ENDPOINTS.REGISTRAR.PROMOTE}/graduate`, {
          minimum_score: parseFloat(graduationScore)
        });
        
        uiManager.showNotification(
          `Successfully processed graduation for ${result.graduated_count} students`, 
          'success'
        );
        
      } catch (error) {
        console.error('Failed to process graduation:', error);
        uiManager.showNotification('Failed to process graduation', 'error');
      }
    }
  );
}

// View registration details
async function viewRegistrationDetails(registrationId) {
  try {
    const registration = await api.get(`${API_ENDPOINTS.REGISTRAR.PENDING}/${registrationId}`);
    
    const modalHtml = `
      <div class="modal-overlay" id="registrationDetailsModal">
        <div class="modal-content large-modal">
          <div class="modal-header">
            <h3>Registration Details</h3>
            <button class="modal-close" onclick="uiManager.closeModal('registrationDetailsModal')">&times;</button>
          </div>
          <div class="registration-full-details">
            <div class="details-grid">
              <div class="detail-group">
                <label>Full Name:</label>
                <span>${registration.first_name} ${registration.middle_name} ${registration.last_name}</span>
              </div>
              <div class="detail-group">
                <label>Role:</label>
                <span class="role-badge role-${registration.role}">${registration.role}</span>
              </div>
              <div class="detail-group">
                <label>Gender:</label>
                <span>${registration.gender}</span>
              </div>
              <div class="detail-group">
                <label>Phone:</label>
                <span>${registration.phone}</span>
              </div>
              ${registration.role === 'student' ? `
                <div class="detail-group">
                  <label>Grade:</label>
                  <span>${registration.grade}</span>
                </div>
                <div class="detail-group">
                  <label>Section:</label>
                  <span>${registration.section}</span>
                </div>
                <div class="detail-group">
                  <label>Stream:</label>
                  <span>${registration.stream || 'N/A'}</span>
                </div>
                <div class="detail-group">
                  <label>Emergency Contact:</label>
                  <span>${registration.emergency_name}</span>
                </div>
                <div class="detail-group">
                  <label>Emergency Phone:</label>
                  <span>${registration.emergency_phone}</span>
                </div>
              ` : ''}
              ${registration.role === 'teacher' ? `
                <div class="detail-group">
                  <label>Subject Specialty:</label>
                  <span>${registration.subject_specialty}</span>
                </div>
              ` : ''}
              <div class="detail-group">
                <label>Year:</label>
                <span>${registration.year}</span>
              </div>
              <div class="detail-group">
                <label>Nationality:</label>
                <span>${registration.nationality}</span>
              </div>
              <div class="detail-group">
                <label>Region:</label>
                <span>${registration.region}</span>
              </div>
              <div class="detail-group">
                <label>Zone:</label>
                <span>${registration.zone}</span>
              </div>
              <div class="detail-group">
                <label>District:</label>
                <span>${registration.district}</span>
              </div>
              <div class="detail-group">
                <label>Kebele:</label>
                <span>${registration.kebele}</span>
              </div>
              <div class="detail-group">
                <label>Submitted:</label>
                <span>${uiManager.formatDate(registration.created_at)}</span>
              </div>
            </div>
          </div>
          <div class="modal-actions">
            <button class="btn btn-secondary" onclick="uiManager.closeModal('registrationDetailsModal')">
              Close
            </button>
            <button class="btn btn-success" onclick="approveRegistration(${registration.id}); uiManager.closeModal('registrationDetailsModal')">
              Approve
            </button>
            <button class="btn btn-danger" onclick="rejectRegistration(${registration.id}); uiManager.closeModal('registrationDetailsModal')">
              Reject
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
  } catch (error) {
    console.error('Failed to load registration details:', error);
    uiManager.showNotification('Failed to load registration details', 'error');
  }
}

// Approve all registrations
async function approveAllRegistrations() {
  if (registrarState.pendingRegistrations.length === 0) {
    uiManager.showNotification('No pending registrations to approve', 'info');
    return;
  }
  
  uiManager.showConfirmDialog(
    `Are you sure you want to approve all ${registrarState.pendingRegistrations.length} pending registrations?`,
    async () => {
      try {
        const result = await api.post(`${API_ENDPOINTS.REGISTRAR.PENDING}/approve-all`);
        
        uiManager.showNotification(
          `Successfully approved ${result.approved_count} registrations`, 
          'success'
        );
        
        loadPendingRegistrations();
        
      } catch (error) {
        console.error('Failed to approve all registrations:', error);
        uiManager.showNotification('Failed to approve all registrations', 'error');
      }
    }
  );
}

// Reject all registrations
async function rejectAllRegistrations() {
  if (registrarState.pendingRegistrations.length === 0) {
    uiManager.showNotification('No pending registrations to reject', 'info');
    return;
  }
  
  uiManager.showConfirmDialog(
    `Are you sure you want to reject all ${registrarState.pendingRegistrations.length} pending registrations? This action cannot be undone.`,
    async () => {
      try {
        const result = await api.post(`${API_ENDPOINTS.REGISTRAR.PENDING}/reject-all`);
        
        uiManager.showNotification(
          `Rejected ${result.rejected_count} registrations`, 
          'success'
        );
        
        loadPendingRegistrations();
        
      } catch (error) {
        console.error('Failed to reject all registrations:', error);
        uiManager.showNotification('Failed to reject all registrations', 'error');
      }
    }
  );
}