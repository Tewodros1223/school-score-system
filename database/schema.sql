-- School Score System Database Schema
-- Version: 1.0
-- Created: December 2024

-- Create database
CREATE DATABASE IF NOT EXISTS school_score_system;
USE school_score_system;

-- Users table (unified authentication)
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'registrar', 'teacher', 'student') NOT NULL,
    email VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL
);

-- Students table
CREATE TABLE students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    first_name VARCHAR(50) NOT NULL,
    middle_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    grade INT NOT NULL CHECK (grade BETWEEN 9 AND 12),
    section VARCHAR(10) NOT NULL,
    stream ENUM('Natural Science', 'Social Science'),
    gender ENUM('Male', 'Female', 'Other') NOT NULL,
    phone VARCHAR(20) NOT NULL,
    emergency_name VARCHAR(100) NOT NULL,
    emergency_phone VARCHAR(20) NOT NULL,
    year INT NOT NULL,
    nationality VARCHAR(50) NOT NULL,
    region VARCHAR(50) NOT NULL,
    zone VARCHAR(50) NOT NULL,
    district VARCHAR(50) NOT NULL,
    kebele VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Teachers table
CREATE TABLE teachers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    first_name VARCHAR(50) NOT NULL,
    middle_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    gender ENUM('Male', 'Female', 'Other') NOT NULL,
    phone VARCHAR(20) NOT NULL,
    subject_specialty VARCHAR(50) NOT NULL,
    year INT NOT NULL,
    nationality VARCHAR(50) NOT NULL,
    region VARCHAR(50) NOT NULL,
    zone VARCHAR(50) NOT NULL,
    district VARCHAR(50) NOT NULL,
    kebele VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Registrars table
CREATE TABLE registrars (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    first_name VARCHAR(50) NOT NULL,
    middle_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    gender ENUM('Male', 'Female', 'Other') NOT NULL,
    phone VARCHAR(20) NOT NULL,
    year INT NOT NULL,
    nationality VARCHAR(50) NOT NULL,
    region VARCHAR(50) NOT NULL,
    zone VARCHAR(50) NOT NULL,
    district VARCHAR(50) NOT NULL,
    kebele VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Teacher assignments (grade-section pairs)
CREATE TABLE teacher_assignments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    teacher_id INT NOT NULL,
    grade INT NOT NULL CHECK (grade BETWEEN 9 AND 12),
    section VARCHAR(10) NOT NULL,
    subject VARCHAR(50) NOT NULL,
    stream ENUM('Natural Science', 'Social Science'),
    academic_year INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
    UNIQUE KEY unique_assignment (teacher_id, grade, section, subject, stream, academic_year)
);

-- Scores table
CREATE TABLE scores (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    teacher_id INT NOT NULL,
    subject VARCHAR(50) NOT NULL,
    grade INT NOT NULL,
    section VARCHAR(10) NOT NULL,
    stream ENUM('Natural Science', 'Social Science'),
    term ENUM('Term 1', 'Term 2') NOT NULL,
    exam_type ENUM('Quiz', 'Assignment', 'Midterm', 'Final', 'Behavior') NOT NULL,
    score VARCHAR(10) NOT NULL, -- Can be numeric (0-100) or letter (A-E for behavior)
    academic_year INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
    UNIQUE KEY unique_score (student_id, subject, term, exam_type, academic_year)
);

-- Comments table
CREATE TABLE comments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    teacher_id INT NOT NULL,
    comment TEXT NOT NULL,
    response TEXT,
    status ENUM('Pending', 'Responded') DEFAULT 'Pending',
    responded_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    response_date TIMESTAMP NULL,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
    FOREIGN KEY (responded_by) REFERENCES teachers(id) ON DELETE SET NULL
);

-- System configuration
CREATE TABLE system_config (
    id INT PRIMARY KEY AUTO_INCREMENT,
    config_key VARCHAR(50) UNIQUE NOT NULL,
    config_value JSON NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Pending registrations table
CREATE TABLE pending_registrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    type ENUM('student', 'teacher', 'registrar') NOT NULL,
    data JSON NOT NULL,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP NULL,
    processed_by INT,
    FOREIGN KEY (processed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Insert default configurations
INSERT INTO system_config (config_key, config_value) VALUES
('sections', '["A", "B", "C", "D", "E", "F", "G", "H"]'),
('grade_subjects', '{
    "9": ["Mathematics", "English", "Physics", "Chemistry", "Biology", "History", "Geography", "Computer", "Civics"],
    "10": ["Mathematics", "English", "Chemistry", "Biology", "Geography", "History", "Economics", "Computer", "Physical Education"],
    "11": {
        "Natural Science": ["Mathematics", "Physics", "Chemistry", "Biology", "English", "Computer"],
        "Social Science": ["History", "Geography", "Economics", "English", "Civics", "Computer"]
    },
    "12": {
        "Natural Science": ["Mathematics", "Physics", "Chemistry", "Biology", "English", "Computer"],
        "Social Science": ["History", "Geography", "Business", "English", "Civics", "Computer"]
    }
}'),
('permissions', '{
    "studentRegistration": true,
    "teacherRegistration": true,
    "registrarRegistration": true,
    "scoreSubmission": true,
    "behaviorGrading": true,
    "commentSystem": true,
    "reportGeneration": true,
    "userManagement": true,
    "systemSettings": true,
    "dataExport": true,
    "passwordReset": true,
    "studentProfileEdit": true,
    "teacherProfileEdit": true
}');

-- Create indexes for performance
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_students_grade_section ON students(grade, section);
CREATE INDEX idx_students_user_id ON students(user_id);
CREATE INDEX idx_teachers_user_id ON teachers(user_id);
CREATE INDEX idx_teachers_subject ON teachers(subject_specialty);
CREATE INDEX idx_registrars_user_id ON registrars(user_id);
CREATE INDEX idx_scores_student_term ON scores(student_id, term, academic_year);
CREATE INDEX idx_scores_teacher_subject ON scores(teacher_id, subject, academic_year);
CREATE INDEX idx_scores_grade_section ON scores(grade, section, academic_year);
CREATE INDEX idx_comments_status ON comments(status);
CREATE INDEX idx_comments_student ON comments(student_id);
CREATE INDEX idx_comments_teacher ON comments(teacher_id);
CREATE INDEX idx_teacher_assignments_teacher ON teacher_assignments(teacher_id);
CREATE INDEX idx_teacher_assignments_grade_section ON teacher_assignments(grade, section, academic_year);
CREATE INDEX idx_pending_registrations_status ON pending_registrations(status);

-- Create views for common queries
CREATE VIEW student_details AS
SELECT 
    s.*,
    u.username,
    u.email,
    u.is_active,
    u.last_login
FROM students s
LEFT JOIN users u ON s.user_id = u.id;

CREATE VIEW teacher_details AS
SELECT 
    t.*,
    u.username,
    u.email,
    u.is_active,
    u.last_login
FROM teachers t
LEFT JOIN users u ON t.user_id = u.id;

CREATE VIEW registrar_details AS
SELECT 
    r.*,
    u.username,
    u.email,
    u.is_active,
    u.last_login
FROM registrars r
LEFT JOIN users u ON r.user_id = u.id;