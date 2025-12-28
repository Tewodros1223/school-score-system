// School Score System - Student Module
// Handles student dashboard functionality and interactions

// Student state management
let studentState = {
  profile: null,
  scores: [],
  behaviorGrades: [],
  comments: [],
  teachers: [],
  currentView: 'dashboard'
};

// Initialize student dashboard
async function initializeStudentDashboard() {
  console.log('📚 Initializing student dashboard');
  
  try {
    // Load student profile
    await loadStudentProfile();
    
    // Populate year selects
    populateYearSelects();
    
    // Load teachers for comment system
    await populateCommentTeacherSelect();
    
    // Load initial data
    await renderStudentComments();
    
    console.log('✅ Student dashboard initialized');
  } catch (error) {
    console.error('❌ Student dashboard initialization failed:', error);
    uiManager.showNotification('Failed to load student dashboard', 'error');
  }
}

// Load student profile
async function loadStudentProfile() {
  try {
    const profile = await api.get(API_ENDPOINTS.AUTH.PROFILE);
    studentState.profile = profile;
    
    // Update profile display
    updateStudentProfileDisplay();
    
  } catch (error) {
    console.error('Failed to load student profile:', error);
    uiManager.showNotification('Failed to load profile', 'error');
  }
}

// Update student profile display
function updateStudentProfileDisplay() {
  const profileInfo = document.getElementById('myStudentProfileInfo');
  if (!profileInfo || !studentState.profile) return;
  
  const profile = studentState.profile;
  profileInfo.innerHTML = `
    <div class="profile-details">
      <div class="profile-item">
        <label>Name:</label>
        <span>${profile.first_name} ${profile.middle_name} ${profile.last_name}</span>
      </div>
      <div class="profile-item">
        <label>Grade:</label>
        <span>${profile.grade}</span>
      </div>
      <div class="profile-item">
        <label>Section:</label>
        <span>${profile.section}</span>
      </div>
      <div class="profile-item">
        <label>Stream:</label>
        <span>${profile.stream || 'N/A'}</span>
      </div>
      <div class="profile-item">
        <label>Phone:</label>
        <span>${profile.phone}</span>
      </div>
      <div class="profile-item">
        <label>Academic Year:</label>
        <span>${profile.year}</span>
      </div>
    </div>
  `;
}

// View student profile
function viewMyProfile() {
  const profileInfo = document.getElementById('myStudentProfileInfo');
  if (!profileInfo) return;
  
  if (profileInfo.classList.contains('hidden')) {
    profileInfo.classList.remove('hidden');
    updateStudentProfileDisplay();
  } else {
    profileInfo.classList.add('hidden');
  }
}

// Populate year selects
function populateYearSelects() {
  const currentYear = new Date().getFullYear();
  const years = [];
  
  // Add current year and previous years
  for (let i = 0; i < 5; i++) {
    years.push(currentYear - i);
  }
  
  // Populate score year select
  const viewYearSelect = document.getElementById('viewYear');
  if (viewYearSelect) {
    viewYearSelect.innerHTML = years.map(year => 
      `<option value="${year}" ${year === currentYear ? 'selected' : ''}>${year}</option>`
    ).join('');
  }
  
  // Populate behavior year select
  const viewBehaviorYearSelect = document.getElementById('viewBehaviorYear');
  if (viewBehaviorYearSelect) {
    viewBehaviorYearSelect.innerHTML = years.map(year => 
      `<option value="${year}" ${year === currentYear ? 'selected' : ''}>${year}</option>`
    ).join('');
  }
}

// Populate grade history select for scores
function populateStudentGradeHistorySelect() {
  const yearSelect = document.getElementById('viewYear');
  const gradeSelect = document.getElementById('viewGrade');
  
  if (!yearSelect || !gradeSelect || !studentState.profile) return;
  
  const selectedYear = parseInt(yearSelect.value);
  const currentYear = new Date().getFullYear();
  const currentGrade = studentState.profile.grade;
  
  // Calculate grade for selected year
  const yearDiff = currentYear - selectedYear;
  const gradeForYear = Math.max(9, currentGrade - yearDiff);
  
  // Populate grade options (only the calculated grade for that year)
  gradeSelect.innerHTML = `<option value="${gradeForYear}">Grade ${gradeForYear}</option>`;
}

// Populate grade history select for behavior
function populateBehaviorGradeHistorySelect() {
  const yearSelect = document.getElementById('viewBehaviorYear');
  const gradeSelect = document.getElementById('viewBehaviorGrade');
  
  if (!yearSelect || !gradeSelect || !studentState.profile) return;
  
  const selectedYear = parseInt(yearSelect.value);
  const currentYear = new Date().getFullYear();
  const currentGrade = studentState.profile.grade;
  
  // Calculate grade for selected year
  const yearDiff = currentYear - selectedYear;
  const gradeForYear = Math.max(9, currentGrade - yearDiff);
  
  // Populate grade options
  gradeSelect.innerHTML = `<option value="${gradeForYear}">Grade ${gradeForYear}</option>`;
}

// View student scores
async function viewScores() {
  const yearSelect = document.getElementById('viewYear');
  const gradeSelect = document.getElementById('viewGrade');
  const termSelect = document.getElementById('viewTerm');
  const scoresTable = document.getElementById('scoresTable');
  
  if (!yearSelect || !gradeSelect || !termSelect || !scoresTable) return;
  
  const year = yearSelect.value;
  const grade = gradeSelect.value;
  const term = termSelect.value;
  
  if (!year || !grade) {
    uiManager.showNotification('Please select year and grade', 'error');
    return;
  }
  
  try {
    uiManager.showLoading('scoresTable', 'Loading scores...');
    
    // Build query parameters
    const params = new URLSearchParams({
      year: year,
      grade: grade
    });
    
    if (term !== 'All') {
      params.append('term', term);
    }
    
    const scores = await api.get(`${API_ENDPOINTS.SCORES.MY_SCORES}?${params}`);
    studentState.scores = scores;
    
    if (scores.length === 0) {
      scoresTable.innerHTML = `
        <div class="no-data">
          <p>No scores found for the selected criteria.</p>
        </div>
      `;
      return;
    }
    
    // Group scores by subject and term
    const groupedScores = groupScoresBySubjectAndTerm(scores);
    
    scoresTable.innerHTML = `
      <div class="scores-container">
        <h4>Academic Scores - Grade ${grade} (${year})</h4>
        ${Object.keys(groupedScores).map(subject => `
          <div class="subject-scores">
            <h5>${subject}</h5>
            ${Object.keys(groupedScores[subject]).map(termKey => `
              <div class="term-scores">
                <h6>${termKey}</h6>
                <table class="scores-table">
                  <thead>
                    <tr>
                      <th>Exam Type</th>
                      <th>Score</th>
                      <th>Grade</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${groupedScores[subject][termKey].map(score => `
                      <tr>
                        <td>${score.exam_type}</td>
                        <td>${score.score}</td>
                        <td class="grade-${getGradeClass(score.score)}">${uiManager.formatGrade(score.score)}</td>
                        <td>${uiManager.formatDate(score.created_at)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
                <div class="term-average">
                  Average: ${calculateTermAverage(groupedScores[subject][termKey]).toFixed(1)}
                </div>
              </div>
            `).join('')}
          </div>
        `).join('')}
        
        <div class="overall-summary">
          <h5>Overall Summary</h5>
          <div class="summary-stats">
            <div class="stat-item">
              <label>Total Subjects:</label>
              <span>${Object.keys(groupedScores).length}</span>
            </div>
            <div class="stat-item">
              <label>Overall Average:</label>
              <span>${calculateOverallAverage(scores).toFixed(1)}</span>
            </div>
            <div class="stat-item">
              <label>Overall Grade:</label>
              <span class="grade-${getGradeClass(calculateOverallAverage(scores))}">${uiManager.formatGrade(calculateOverallAverage(scores))}</span>
            </div>
          </div>
        </div>
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load scores:', error);
    scoresTable.innerHTML = `
      <div class="error-state">
        <p>Failed to load scores. Please try again.</p>
        <button class="btn btn-primary" onclick="viewScores()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('scoresTable');
  }
}

// View behavior grades
async function viewBehaviorGrades() {
  const yearSelect = document.getElementById('viewBehaviorYear');
  const gradeSelect = document.getElementById('viewBehaviorGrade');
  const termSelect = document.getElementById('viewBehaviorTerm');
  const behaviorTable = document.getElementById('behaviorTable');
  
  if (!yearSelect || !gradeSelect || !termSelect || !behaviorTable) return;
  
  const year = yearSelect.value;
  const grade = gradeSelect.value;
  const term = termSelect.value;
  
  if (!year || !grade) {
    uiManager.showNotification('Please select year and grade', 'error');
    return;
  }
  
  try {
    uiManager.showLoading('behaviorTable', 'Loading behavior grades...');
    
    // Build query parameters
    const params = new URLSearchParams({
      year: year,
      grade: grade,
      exam_type: 'Behavior'
    });
    
    if (term !== 'All') {
      params.append('term', term);
    }
    
    const behaviorGrades = await api.get(`${API_ENDPOINTS.SCORES.MY_SCORES}?${params}`);
    studentState.behaviorGrades = behaviorGrades;
    
    if (behaviorGrades.length === 0) {
      behaviorTable.innerHTML = `
        <div class="no-data">
          <p>No behavior grades found for the selected criteria.</p>
        </div>
      `;
      return;
    }
    
    behaviorTable.innerHTML = `
      <div class="behavior-container">
        <h4>Behavior Grades - Grade ${grade} (${year})</h4>
        <table class="behavior-table">
          <thead>
            <tr>
              <th>Term</th>
              <th>Grade</th>
              <th>Teacher</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${behaviorGrades.map(grade => `
              <tr>
                <td>${grade.term}</td>
                <td class="behavior-grade behavior-${grade.score.toLowerCase()}">${grade.score}</td>
                <td>${grade.teacher_name || 'N/A'}</td>
                <td>${uiManager.formatDate(grade.created_at)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="behavior-legend">
          <h5>Behavior Grade Scale:</h5>
          <div class="legend-items">
            <span class="legend-item"><span class="behavior-grade behavior-a">A</span> Excellent</span>
            <span class="legend-item"><span class="behavior-grade behavior-b">B</span> Good</span>
            <span class="legend-item"><span class="behavior-grade behavior-c">C</span> Satisfactory</span>
            <span class="legend-item"><span class="behavior-grade behavior-d">D</span> Needs Improvement</span>
            <span class="legend-item"><span class="behavior-grade behavior-e">E</span> Unsatisfactory</span>
          </div>
        </div>
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load behavior grades:', error);
    behaviorTable.innerHTML = `
      <div class="error-state">
        <p>Failed to load behavior grades. Please try again.</p>
        <button class="btn btn-primary" onclick="viewBehaviorGrades()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('behaviorTable');
  }
}

// Populate teacher select for comments
async function populateCommentTeacherSelect() {
  const teacherSelect = document.getElementById('commentTeacher');
  if (!teacherSelect) return;
  
  try {
    const teachers = await api.get(API_ENDPOINTS.TEACHERS.LIST);
    studentState.teachers = teachers;
    
    teacherSelect.innerHTML = `
      <option value="">Select a teacher</option>
      ${teachers.map(teacher => `
        <option value="${teacher.id}">
          ${teacher.first_name} ${teacher.last_name} - ${teacher.subject_specialty}
        </option>
      `).join('')}
    `;
    
  } catch (error) {
    console.error('Failed to load teachers:', error);
    teacherSelect.innerHTML = '<option value="">Failed to load teachers</option>';
  }
}

// Send comment to teacher
async function sendComment() {
  const teacherSelect = document.getElementById('commentTeacher');
  const commentTextarea = document.getElementById('studentComment');
  const messageDiv = document.getElementById('studentCommentMsg');
  
  if (!teacherSelect || !commentTextarea || !messageDiv) return;
  
  const teacherId = teacherSelect.value;
  const comment = commentTextarea.value.trim();
  
  if (!teacherId) {
    uiManager.showNotification('Please select a teacher', 'error');
    return;
  }
  
  if (!comment) {
    uiManager.showNotification('Please enter a message', 'error');
    return;
  }
  
  try {
    await api.post(API_ENDPOINTS.COMMENTS.CREATE, {
      teacher_id: parseInt(teacherId),
      comment: comment
    });
    
    uiManager.showNotification('Message sent successfully!', 'success');
    
    // Clear form
    commentTextarea.value = '';
    teacherSelect.value = '';
    
    // Refresh comments list
    await renderStudentComments();
    
  } catch (error) {
    console.error('Failed to send comment:', error);
    uiManager.showNotification(error.message || 'Failed to send message', 'error');
  }
}

// Render student comments
async function renderStudentComments() {
  const commentsList = document.getElementById('studentCommentsList');
  if (!commentsList) return;
  
  try {
    const comments = await api.get(API_ENDPOINTS.COMMENTS.MY_COMMENTS);
    studentState.comments = comments;
    
    if (comments.length === 0) {
      commentsList.innerHTML = `
        <div class="no-comments">
          <p>No messages yet. Send a message to your teachers!</p>
        </div>
      `;
      return;
    }
    
    commentsList.innerHTML = `
      <div class="comments-list">
        ${comments.map(comment => `
          <div class="comment-item ${comment.status.toLowerCase()}">
            <div class="comment-header">
              <div class="comment-info">
                <strong>To: ${comment.teacher_name}</strong>
                <span class="comment-date">${uiManager.formatDate(comment.created_at)}</span>
              </div>
              <span class="comment-status status-${comment.status.toLowerCase()}">${comment.status}</span>
            </div>
            <div class="comment-content">
              <div class="original-comment">
                <strong>Your message:</strong>
                <p>${comment.comment}</p>
              </div>
              ${comment.response ? `
                <div class="comment-response">
                  <strong>Teacher's response:</strong>
                  <p>${comment.response}</p>
                  <small>Responded on: ${uiManager.formatDate(comment.response_date)}</small>
                </div>
              ` : `
                <div class="pending-response">
                  <em>Waiting for teacher's response...</em>
                </div>
              `}
            </div>
          </div>
        `).join('')}
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load comments:', error);
    commentsList.innerHTML = `
      <div class="error-state">
        <p>Failed to load messages. Please try again.</p>
        <button class="btn btn-primary" onclick="renderStudentComments()">Retry</button>
      </div>
    `;
  }
}

// Export scores to CSV
async function exportScores() {
  if (!studentState.scores || studentState.scores.length === 0) {
    uiManager.showNotification('No scores to export. Please view scores first.', 'error');
    return;
  }
  
  try {
    const csvData = convertScoresToCSV(studentState.scores);
    downloadCSV(csvData, `my_scores_${new Date().toISOString().split('T')[0]}.csv`);
    uiManager.showNotification('Scores exported successfully!', 'success');
    
  } catch (error) {
    console.error('Failed to export scores:', error);
    uiManager.showNotification('Failed to export scores', 'error');
  }
}

// Helper Functions

// Group scores by subject and term
function groupScoresBySubjectAndTerm(scores) {
  const grouped = {};
  
  scores.forEach(score => {
    if (!grouped[score.subject]) {
      grouped[score.subject] = {};
    }
    
    if (!grouped[score.subject][score.term]) {
      grouped[score.subject][score.term] = [];
    }
    
    grouped[score.subject][score.term].push(score);
  });
  
  return grouped;
}

// Calculate term average
function calculateTermAverage(termScores) {
  if (!termScores || termScores.length === 0) return 0;
  
  const total = termScores.reduce((sum, score) => sum + parseFloat(score.score), 0);
  return total / termScores.length;
}

// Calculate overall average
function calculateOverallAverage(scores) {
  if (!scores || scores.length === 0) return 0;
  
  const total = scores.reduce((sum, score) => sum + parseFloat(score.score), 0);
  return total / scores.length;
}

// Get grade class for styling
function getGradeClass(score) {
  const numScore = parseFloat(score);
  if (numScore >= 90) return 'a';
  if (numScore >= 80) return 'b';
  if (numScore >= 70) return 'c';
  if (numScore >= 60) return 'd';
  return 'f';
}

// Convert scores to CSV
function convertScoresToCSV(scores) {
  const headers = ['Subject', 'Term', 'Exam Type', 'Score', 'Grade', 'Date'];
  const rows = scores.map(score => [
    score.subject,
    score.term,
    score.exam_type,
    score.score,
    uiManager.formatGrade(score.score),
    uiManager.formatDate(score.created_at)
  ]);
  
  const csvContent = [headers, ...rows]
    .map(row => row.map(field => `"${field}"`).join(','))
    .join('\n');
  
  return csvContent;
}

// Download CSV file
function downloadCSV(csvContent, filename) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  
  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  // Initialize year selects immediately
  populateYearSelects();
  
  // Set up grade history population
  const viewYearSelect = document.getElementById('viewYear');
  const viewBehaviorYearSelect = document.getElementById('viewBehaviorYear');
  
  if (viewYearSelect) {
    viewYearSelect.addEventListener('change', populateStudentGradeHistorySelect);
    // Populate initially
    setTimeout(populateStudentGradeHistorySelect, 100);
  }
  
  if (viewBehaviorYearSelect) {
    viewBehaviorYearSelect.addEventListener('change', populateBehaviorGradeHistorySelect);
    // Populate initially
    setTimeout(populateBehaviorGradeHistorySelect, 100);
  }
});

// Global functions for backward compatibility
window.viewMyProfile = viewMyProfile;
window.populateStudentGradeHistorySelect = populateStudentGradeHistorySelect;
window.populateBehaviorGradeHistorySelect = populateBehaviorGradeHistorySelect;
window.viewScores = viewScores;
window.viewBehaviorGrades = viewBehaviorGrades;
window.populateCommentTeacherSelect = populateCommentTeacherSelect;
window.sendComment = sendComment;
window.renderStudentComments = renderStudentComments;
window.exportScores = exportScores;