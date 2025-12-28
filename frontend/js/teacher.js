// School Score System - Teacher Module
// Handles teacher dashboard functionality and interactions

// Teacher state management
let teacherState = {
  profile: null,
  assignments: [],
  students: [],
  comments: [],
  currentClass: null,
  currentView: 'dashboard'
};

// Initialize teacher dashboard
async function initializeTeacherDashboard() {
  console.log('👨‍🏫 Initializing teacher dashboard');
  
  try {
    // Load teacher profile and assignments
    await loadTeacherProfile();
    await loadTeacherAssignments();
    
    // Load initial data
    await renderTeacherComments();
    
    console.log('✅ Teacher dashboard initialized');
  } catch (error) {
    console.error('❌ Teacher dashboard initialization failed:', error);
    uiManager.showNotification('Failed to load teacher dashboard', 'error');
  }
}

// Load teacher profile
async function loadTeacherProfile() {
  try {
    const profile = await api.get(API_ENDPOINTS.AUTH.PROFILE);
    teacherState.profile = profile;
    
    // Update profile display
    updateTeacherProfileDisplay();
    
  } catch (error) {
    console.error('Failed to load teacher profile:', error);
    uiManager.showNotification('Failed to load profile', 'error');
  }
}

// Update teacher profile display
function updateTeacherProfileDisplay() {
  const teacherInfo = document.getElementById('teacherInfo');
  if (!teacherInfo || !teacherState.profile) return;
  
  const profile = teacherState.profile;
  teacherInfo.innerHTML = `
    <div class="teacher-summary">
      <h4>${profile.first_name} ${profile.last_name}</h4>
      <p><strong>Subject:</strong> ${profile.subject_specialty}</p>
      <p><strong>Phone:</strong> ${profile.phone}</p>
      <p><strong>Assignments:</strong> ${teacherState.assignments.length} classes</p>
    </div>
  `;
}

// View teacher profile
function viewMyTeacherProfile() {
  const profileInfo = document.getElementById('myTeacherProfileInfo');
  if (!profileInfo) return;
  
  if (profileInfo.classList.contains('hidden')) {
    profileInfo.classList.remove('hidden');
    updateTeacherFullProfileDisplay();
  } else {
    profileInfo.classList.add('hidden');
  }
}

// Update full teacher profile display
function updateTeacherFullProfileDisplay() {
  const profileInfo = document.getElementById('myTeacherProfileInfo');
  if (!profileInfo || !teacherState.profile) return;
  
  const profile = teacherState.profile;
  profileInfo.innerHTML = `
    <div class="profile-details">
      <div class="profile-item">
        <label>Full Name:</label>
        <span>${profile.first_name} ${profile.middle_name} ${profile.last_name}</span>
      </div>
      <div class="profile-item">
        <label>Subject Specialty:</label>
        <span>${profile.subject_specialty}</span>
      </div>
      <div class="profile-item">
        <label>Gender:</label>
        <span>${profile.gender}</span>
      </div>
      <div class="profile-item">
        <label>Phone:</label>
        <span>${profile.phone}</span>
      </div>
      <div class="profile-item">
        <label>Academic Year:</label>
        <span>${profile.year}</span>
      </div>
      <div class="profile-item">
        <label>Region:</label>
        <span>${profile.region}</span>
      </div>
      <div class="profile-item">
        <label>Zone:</label>
        <span>${profile.zone}</span>
      </div>
      <div class="profile-item">
        <label>District:</label>
        <span>${profile.district}</span>
      </div>
    </div>
    
    <div class="assignments-summary">
      <h5>Current Assignments</h5>
      ${teacherState.assignments.length > 0 ? `
        <div class="assignments-list">
          ${teacherState.assignments.map(assignment => `
            <div class="assignment-item">
              <span>Grade ${assignment.grade} - Section ${assignment.section}</span>
              <span>${assignment.subject}</span>
              ${assignment.stream ? `<span>(${assignment.stream})</span>` : ''}
            </div>
          `).join('')}
        </div>
      ` : '<p>No current assignments</p>'}
    </div>
  `;
}

// Load teacher assignments
async function loadTeacherAssignments() {
  try {
    const assignments = await api.get(API_ENDPOINTS.TEACHERS.ASSIGNMENTS(teacherState.profile?.id || 'me'));
    teacherState.assignments = assignments;
    
    // Populate grade and section selects
    populateTeacherSelects();
    populateBehaviorSelects();
    
    // Update profile display
    updateTeacherProfileDisplay();
    
  } catch (error) {
    console.error('Failed to load teacher assignments:', error);
    uiManager.showNotification('Failed to load assignments', 'error');
  }
}

// Populate teacher grade/section/subject selects
function populateTeacherSelects() {
  const gradeSelect = document.getElementById('teacherGrade');
  const sectionSelect = document.getElementById('teacherSection');
  const subjectSelect = document.getElementById('teacherSubject');
  
  if (!gradeSelect || !sectionSelect || !subjectSelect) return;
  
  // Get unique grades, sections, and subjects from assignments
  const grades = [...new Set(teacherState.assignments.map(a => a.grade))].sort();
  const sections = [...new Set(teacherState.assignments.map(a => a.section))].sort();
  const subjects = [...new Set(teacherState.assignments.map(a => a.subject))].sort();
  
  // Populate selects
  gradeSelect.innerHTML = `
    <option value="">Select Grade</option>
    ${grades.map(grade => `<option value="${grade}">Grade ${grade}</option>`).join('')}
  `;
  
  sectionSelect.innerHTML = `
    <option value="">Select Section</option>
    ${sections.map(section => `<option value="${section}">Section ${section}</option>`).join('')}
  `;
  
  subjectSelect.innerHTML = `
    <option value="">Select Subject</option>
    ${subjects.map(subject => `<option value="${subject}">${subject}</option>`).join('')}
  `;
  
  // Add event listeners for dynamic loading
  gradeSelect.addEventListener('change', loadStudentsForScoreEntry);
  sectionSelect.addEventListener('change', loadStudentsForScoreEntry);
  subjectSelect.addEventListener('change', loadStudentsForScoreEntry);
}

// Populate behavior grading selects
function populateBehaviorSelects() {
  const gradeSelect = document.getElementById('teacherBehaviorGrade');
  const sectionSelect = document.getElementById('teacherBehaviorSection');
  
  if (!gradeSelect || !sectionSelect) return;
  
  // Get unique grades and sections from assignments
  const grades = [...new Set(teacherState.assignments.map(a => a.grade))].sort();
  const sections = [...new Set(teacherState.assignments.map(a => a.section))].sort();
  
  // Populate selects
  gradeSelect.innerHTML = `
    <option value="">Select Grade</option>
    ${grades.map(grade => `<option value="${grade}">Grade ${grade}</option>`).join('')}
  `;
  
  sectionSelect.innerHTML = `
    <option value="">Select Section</option>
    ${sections.map(section => `<option value="${section}">Section ${section}</option>`).join('')}
  `;
}

// Load students for score entry
async function loadStudentsForScoreEntry() {
  const gradeSelect = document.getElementById('teacherGrade');
  const sectionSelect = document.getElementById('teacherSection');
  const subjectSelect = document.getElementById('teacherSubject');
  const termSelect = document.getElementById('teacherTerm');
  const examSelect = document.getElementById('teacherExam');
  const container = document.getElementById('studentScoresTableContainer');
  
  if (!gradeSelect || !sectionSelect || !subjectSelect || !container) return;
  
  const grade = gradeSelect.value;
  const section = sectionSelect.value;
  const subject = subjectSelect.value;
  const term = termSelect.value;
  const examType = examSelect.value;
  
  if (!grade || !section || !subject || !term || !examType) {
    container.innerHTML = '<p>Please select all criteria to load students.</p>';
    return;
  }
  
  try {
    uiManager.showLoading('studentScoresTableContainer', 'Loading students...');
    
    // Load students for the selected class
    const students = await api.get(`${API_ENDPOINTS.STUDENTS.LIST}?grade=${grade}&section=${section}`);
    teacherState.students = students;
    
    // Load existing scores for this exam
    const existingScores = await api.get(`${API_ENDPOINTS.SCORES.CLASS_SCORES}?grade=${grade}&section=${section}&subject=${subject}&term=${term}&exam_type=${examType}`);
    
    // Create scores lookup
    const scoresLookup = {};
    existingScores.forEach(score => {
      scoresLookup[score.student_id] = score.score;
    });
    
    if (students.length === 0) {
      container.innerHTML = '<p>No students found for the selected class.</p>';
      return;
    }
    
    // Create score entry table
    container.innerHTML = `
      <div class="score-entry-container">
        <div class="class-info">
          <h4>Score Entry: Grade ${grade} - Section ${section}</h4>
          <p><strong>Subject:</strong> ${subject} | <strong>Term:</strong> ${term} | <strong>Exam:</strong> ${examType}</p>
        </div>
        
        <div class="score-entry-actions">
          <button class="btn btn-primary" onclick="saveAllScores()">Save All Scores</button>
          <button class="btn btn-secondary" onclick="clearAllScores()">Clear All</button>
          <button class="btn btn-info" onclick="fillSampleScores()">Fill Sample Scores</button>
        </div>
        
        <table class="score-entry-table">
          <thead>
            <tr>
              <th>Student Name</th>
              <th>Current Score</th>
              <th>New Score</th>
              <th>Grade</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${students.map(student => {
              const currentScore = scoresLookup[student.id] || '';
              return `
                <tr data-student-id="${student.id}">
                  <td>${student.first_name} ${student.last_name}</td>
                  <td class="current-score">${currentScore}</td>
                  <td>
                    <input type="number" 
                           class="score-input" 
                           min="0" 
                           max="100" 
                           value="${currentScore}"
                           onchange="updateScoreGrade(this)"
                           data-student-id="${student.id}">
                  </td>
                  <td class="score-grade">${currentScore ? uiManager.formatGrade(currentScore) : '-'}</td>
                  <td>
                    <button class="btn btn-sm btn-success" onclick="saveIndividualScore(${student.id})">
                      Save
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
        
        <div class="batch-actions">
          <h5>Batch Actions</h5>
          <div class="batch-controls">
            <input type="number" id="batchScore" placeholder="Score" min="0" max="100">
            <button class="btn btn-warning" onclick="applyBatchScore()">Apply to All</button>
          </div>
        </div>
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load students:', error);
    container.innerHTML = `
      <div class="error-state">
        <p>Failed to load students. Please try again.</p>
        <button class="btn btn-primary" onclick="loadStudentsForScoreEntry()">Retry</button>
      </div>
    `;
  } finally {
    uiManager.hideLoading('studentScoresTableContainer');
  }
}

// Update score grade display
function updateScoreGrade(input) {
  const score = parseFloat(input.value);
  const row = input.closest('tr');
  const gradeCell = row.querySelector('.score-grade');
  
  if (gradeCell) {
    if (isNaN(score) || input.value === '') {
      gradeCell.textContent = '-';
      gradeCell.className = 'score-grade';
    } else {
      gradeCell.textContent = uiManager.formatGrade(score);
      gradeCell.className = `score-grade grade-${getGradeClass(score)}`;
    }
  }
}

// Save individual score
async function saveIndividualScore(studentId) {
  const row = document.querySelector(`tr[data-student-id="${studentId}"]`);
  const scoreInput = row.querySelector('.score-input');
  const score = scoreInput.value.trim();
  
  if (!score) {
    uiManager.showNotification('Please enter a score', 'error');
    return;
  }
  
  const scoreValue = parseFloat(score);
  if (isNaN(scoreValue) || scoreValue < 0 || scoreValue > 100) {
    uiManager.showNotification('Score must be between 0 and 100', 'error');
    return;
  }
  
  try {
    await saveScore(studentId, scoreValue);
    
    // Update current score display
    const currentScoreCell = row.querySelector('.current-score');
    currentScoreCell.textContent = scoreValue;
    
    uiManager.showNotification('Score saved successfully!', 'success');
    
  } catch (error) {
    console.error('Failed to save score:', error);
    uiManager.showNotification(error.message || 'Failed to save score', 'error');
  }
}

// Save all scores
async function saveAllScores() {
  const scoreInputs = document.querySelectorAll('.score-input');
  const scores = [];
  let hasErrors = false;
  
  scoreInputs.forEach(input => {
    const studentId = parseInt(input.dataset.studentId);
    const score = input.value.trim();
    
    if (score) {
      const scoreValue = parseFloat(score);
      if (isNaN(scoreValue) || scoreValue < 0 || scoreValue > 100) {
        hasErrors = true;
        return;
      }
      
      scores.push({
        student_id: studentId,
        score: scoreValue
      });
    }
  });
  
  if (hasErrors) {
    uiManager.showNotification('Please check all scores. Values must be between 0 and 100.', 'error');
    return;
  }
  
  if (scores.length === 0) {
    uiManager.showNotification('No scores to save', 'error');
    return;
  }
  
  try {
    await saveBatchScores(scores);
    
    // Update current score displays
    scores.forEach(scoreData => {
      const row = document.querySelector(`tr[data-student-id="${scoreData.student_id}"]`);
      const currentScoreCell = row.querySelector('.current-score');
      currentScoreCell.textContent = scoreData.score;
    });
    
    uiManager.showNotification(`Successfully saved ${scores.length} scores!`, 'success');
    
  } catch (error) {
    console.error('Failed to save scores:', error);
    uiManager.showNotification(error.message || 'Failed to save scores', 'error');
  }
}

// Clear all scores
function clearAllScores() {
  const scoreInputs = document.querySelectorAll('.score-input');
  scoreInputs.forEach(input => {
    input.value = '';
    updateScoreGrade(input);
  });
}

// Fill sample scores for testing
function fillSampleScores() {
  const scoreInputs = document.querySelectorAll('.score-input');
  scoreInputs.forEach(input => {
    const randomScore = Math.floor(Math.random() * 41) + 60; // 60-100
    input.value = randomScore;
    updateScoreGrade(input);
  });
}

// Apply batch score
function applyBatchScore() {
  const batchScoreInput = document.getElementById('batchScore');
  const batchScore = batchScoreInput.value.trim();
  
  if (!batchScore) {
    uiManager.showNotification('Please enter a batch score', 'error');
    return;
  }
  
  const scoreValue = parseFloat(batchScore);
  if (isNaN(scoreValue) || scoreValue < 0 || scoreValue > 100) {
    uiManager.showNotification('Batch score must be between 0 and 100', 'error');
    return;
  }
  
  const scoreInputs = document.querySelectorAll('.score-input');
  scoreInputs.forEach(input => {
    input.value = scoreValue;
    updateScoreGrade(input);
  });
  
  batchScoreInput.value = '';
}

// Populate behavior student selects
function populateBehaviorStudentSelects() {
  const gradeSelect = document.getElementById('teacherBehaviorGrade');
  const sectionSelect = document.getElementById('teacherBehaviorSection');
  const studentSelect = document.getElementById('teacherBehaviorStudentSelect');
  
  if (!gradeSelect || !sectionSelect || !studentSelect) return;
  
  const grade = gradeSelect.value;
  const section = sectionSelect.value;
  
  if (!grade || !section) {
    studentSelect.innerHTML = '<option value="">Select Grade and Section first</option>';
    return;
  }
  
  // Load students for the selected class
  loadBehaviorStudents(grade, section);
}

// Load students for behavior grading
async function loadBehaviorStudents(grade, section) {
  const studentSelect = document.getElementById('teacherBehaviorStudentSelect');
  if (!studentSelect) return;
  
  try {
    const students = await api.get(`${API_ENDPOINTS.STUDENTS.LIST}?grade=${grade}&section=${section}`);
    
    studentSelect.innerHTML = `
      <option value="">Select Student</option>
      ${students.map(student => `
        <option value="${student.id}">${student.first_name} ${student.last_name}</option>
      `).join('')}
    `;
    
  } catch (error) {
    console.error('Failed to load students for behavior grading:', error);
    studentSelect.innerHTML = '<option value="">Failed to load students</option>';
  }
}

// Submit behavior grade
async function submitBehaviorGrade() {
  const gradeSelect = document.getElementById('teacherBehaviorGrade');
  const sectionSelect = document.getElementById('teacherBehaviorSection');
  const studentSelect = document.getElementById('teacherBehaviorStudentSelect');
  const scoreSelect = document.getElementById('teacherBehaviorScore');
  const termSelect = document.getElementById('teacherBehaviorTerm');
  const messageDiv = document.getElementById('teacherBehaviorMsg');
  
  if (!gradeSelect || !sectionSelect || !studentSelect || !scoreSelect || !termSelect) return;
  
  const grade = gradeSelect.value;
  const section = sectionSelect.value;
  const studentId = studentSelect.value;
  const behaviorScore = scoreSelect.value;
  const term = termSelect.value;
  
  if (!grade || !section || !studentId || !behaviorScore || !term) {
    uiManager.showNotification('Please fill in all fields', 'error');
    return;
  }
  
  try {
    await api.post(API_ENDPOINTS.SCORES.CREATE, {
      student_id: parseInt(studentId),
      subject: 'Behavior',
      grade: parseInt(grade),
      section: section,
      term: term,
      exam_type: 'Behavior',
      score: behaviorScore,
      academic_year: new Date().getFullYear()
    });
    
    uiManager.showNotification('Behavior grade submitted successfully!', 'success');
    
    // Reset form
    studentSelect.value = '';
    scoreSelect.value = '';
    
  } catch (error) {
    console.error('Failed to submit behavior grade:', error);
    uiManager.showNotification(error.message || 'Failed to submit behavior grade', 'error');
  }
}

// Render teacher comments
async function renderTeacherComments() {
  const commentsContainer = document.getElementById('teacherCommentsContainer');
  if (!commentsContainer) return;
  
  try {
    const comments = await api.get(API_ENDPOINTS.COMMENTS.LIST);
    teacherState.comments = comments;
    
    if (comments.length === 0) {
      commentsContainer.innerHTML = `
        <div class="no-comments">
          <p>No student messages yet.</p>
        </div>
      `;
      return;
    }
    
    commentsContainer.innerHTML = `
      <div class="teacher-comments-list">
        ${comments.map(comment => `
          <div class="teacher-comment-item ${comment.status.toLowerCase()}">
            <div class="comment-header">
              <div class="comment-info">
                <strong>From: ${comment.student_name}</strong>
                <span class="comment-date">${uiManager.formatDate(comment.created_at)}</span>
              </div>
              <span class="comment-status status-${comment.status.toLowerCase()}">${comment.status}</span>
            </div>
            <div class="comment-content">
              <div class="student-message">
                <strong>Student's message:</strong>
                <p>${comment.comment}</p>
              </div>
              ${comment.response ? `
                <div class="teacher-response">
                  <strong>Your response:</strong>
                  <p>${comment.response}</p>
                  <small>Responded on: ${uiManager.formatDate(comment.response_date)}</small>
                </div>
              ` : `
                <div class="response-form">
                  <textarea id="response-${comment.id}" placeholder="Type your response..." rows="3"></textarea>
                  <button class="btn btn-primary btn-sm" onclick="respondToComment(${comment.id})">
                    Send Response
                  </button>
                </div>
              `}
            </div>
          </div>
        `).join('')}
      </div>
    `;
    
  } catch (error) {
    console.error('Failed to load comments:', error);
    commentsContainer.innerHTML = `
      <div class="error-state">
        <p>Failed to load messages. Please try again.</p>
        <button class="btn btn-primary" onclick="renderTeacherComments()">Retry</button>
      </div>
    `;
  }
}

// Respond to student comment
async function respondToComment(commentId) {
  const responseTextarea = document.getElementById(`response-${commentId}`);
  if (!responseTextarea) return;
  
  const response = responseTextarea.value.trim();
  if (!response) {
    uiManager.showNotification('Please enter a response', 'error');
    return;
  }
  
  try {
    await api.post(API_ENDPOINTS.COMMENTS.RESPOND(commentId), {
      response: response
    });
    
    uiManager.showNotification('Response sent successfully!', 'success');
    
    // Refresh comments
    await renderTeacherComments();
    
  } catch (error) {
    console.error('Failed to send response:', error);
    uiManager.showNotification(error.message || 'Failed to send response', 'error');
  }
}

// Helper Functions

// Save individual score
async function saveScore(studentId, score) {
  const gradeSelect = document.getElementById('teacherGrade');
  const sectionSelect = document.getElementById('teacherSection');
  const subjectSelect = document.getElementById('teacherSubject');
  const termSelect = document.getElementById('teacherTerm');
  const examSelect = document.getElementById('teacherExam');
  
  return await api.post(API_ENDPOINTS.SCORES.CREATE, {
    student_id: studentId,
    subject: subjectSelect.value,
    grade: parseInt(gradeSelect.value),
    section: sectionSelect.value,
    term: termSelect.value,
    exam_type: examSelect.value,
    score: score,
    academic_year: new Date().getFullYear()
  });
}

// Save batch scores
async function saveBatchScores(scores) {
  const gradeSelect = document.getElementById('teacherGrade');
  const sectionSelect = document.getElementById('teacherSection');
  const subjectSelect = document.getElementById('teacherSubject');
  const termSelect = document.getElementById('teacherTerm');
  const examSelect = document.getElementById('teacherExam');
  
  const batchData = scores.map(scoreData => ({
    student_id: scoreData.student_id,
    subject: subjectSelect.value,
    grade: parseInt(gradeSelect.value),
    section: sectionSelect.value,
    term: termSelect.value,
    exam_type: examSelect.value,
    score: scoreData.score,
    academic_year: new Date().getFullYear()
  }));
  
  return await api.post(API_ENDPOINTS.SCORES.BATCH_CREATE, {
    scores: batchData
  });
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

// Global functions for backward compatibility
window.viewMyTeacherProfile = viewMyTeacherProfile;
window.loadTeacherAssignments = loadTeacherAssignments;
window.loadStudentsForScoreEntry = loadStudentsForScoreEntry;
window.updateScoreGrade = updateScoreGrade;
window.saveIndividualScore = saveIndividualScore;
window.saveAllScores = saveAllScores;
window.clearAllScores = clearAllScores;
window.fillSampleScores = fillSampleScores;
window.applyBatchScore = applyBatchScore;
window.populateBehaviorStudentSelects = populateBehaviorStudentSelects;
window.submitBehaviorGrade = submitBehaviorGrade;
window.renderTeacherComments = renderTeacherComments;
window.respondToComment = respondToComment;