-- School Score System - Sample Data
-- This file contains sample data for testing and demonstration

USE school_score_system;

-- Insert default admin user
INSERT INTO users (username, password_hash, role, email, is_active) VALUES
('admin', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'admin', 'admin@school.edu', TRUE);

-- Insert sample registrar
INSERT INTO users (username, password_hash, role, email, is_active) VALUES
('registrar', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'registrar', 'registrar@school.edu', TRUE);

INSERT INTO registrars (user_id, first_name, middle_name, last_name, gender, phone, year, nationality, region, zone, district, kebele) VALUES
(2, 'Sarah', 'M.', 'Johnson', 'Female', '+1234567890', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '01');

-- Insert sample teachers
INSERT INTO users (username, password_hash, role, email, is_active) VALUES
('teacher.math', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'teacher', 'math.teacher@school.edu', TRUE),
('teacher.english', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'teacher', 'english.teacher@school.edu', TRUE),
('teacher.physics', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'teacher', 'physics.teacher@school.edu', TRUE);

INSERT INTO teachers (user_id, first_name, middle_name, last_name, gender, phone, subject_specialty, year, nationality, region, zone, district, kebele) VALUES
(3, 'John', 'A.', 'Smith', 'Male', '+1234567891', 'Mathematics', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '02'),
(4, 'Mary', 'B.', 'Wilson', 'Female', '+1234567892', 'English', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '03'),
(5, 'David', 'C.', 'Brown', 'Male', '+1234567893', 'Physics', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '04');

-- Insert teacher assignments
INSERT INTO teacher_assignments (teacher_id, grade, section, subject, stream, academic_year) VALUES
(1, 9, 'A', 'Mathematics', NULL, 2024),
(1, 9, 'B', 'Mathematics', NULL, 2024),
(1, 10, 'A', 'Mathematics', NULL, 2024),
(2, 9, 'A', 'English', NULL, 2024),
(2, 9, 'B', 'English', NULL, 2024),
(2, 10, 'A', 'English', NULL, 2024),
(3, 11, 'A', 'Physics', 'Natural Science', 2024),
(3, 12, 'A', 'Physics', 'Natural Science', 2024);

-- Insert sample students
INSERT INTO users (username, password_hash, role, email, is_active) VALUES
('student.john12345', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'student', 'john.doe@student.school.edu', TRUE),
('student.jane12346', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'student', 'jane.smith@student.school.edu', TRUE),
('student.mike12347', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'student', 'mike.johnson@student.school.edu', TRUE),
('student.sarah12348', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'student', 'sarah.wilson@student.school.edu', TRUE),
('student.alex12349', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/VcSAg/9qm', 'student', 'alex.brown@student.school.edu', TRUE);

INSERT INTO students (user_id, first_name, middle_name, last_name, grade, section, stream, gender, phone, emergency_name, emergency_phone, year, nationality, region, zone, district, kebele) VALUES
(6, 'John', 'M.', 'Doe', 9, 'A', NULL, 'Male', '+1234567894', 'Robert Doe', '+1234567895', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '05'),
(7, 'Jane', 'L.', 'Smith', 9, 'A', NULL, 'Female', '+1234567896', 'Linda Smith', '+1234567897', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '06'),
(8, 'Mike', 'K.', 'Johnson', 10, 'A', NULL, 'Male', '+1234567898', 'Karen Johnson', '+1234567899', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '07'),
(9, 'Sarah', 'P.', 'Wilson', 11, 'A', 'Natural Science', 'Female', '+1234567900', 'Paul Wilson', '+1234567901', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '08'),
(10, 'Alex', 'R.', 'Brown', 12, 'A', 'Natural Science', 'Male', '+1234567902', 'Rachel Brown', '+1234567903', 2024, 'Ethiopian', 'Addis Ababa', 'Zone 1', 'Kirkos', '09');

-- Insert sample scores
INSERT INTO scores (student_id, teacher_id, subject, grade, section, stream, term, exam_type, score, academic_year) VALUES
-- John Doe (Grade 9A) - Mathematics
(1, 1, 'Mathematics', 9, 'A', NULL, 'Term 1', 'Quiz', '85', 2024),
(1, 1, 'Mathematics', 9, 'A', NULL, 'Term 1', 'Assignment', '78', 2024),
(1, 1, 'Mathematics', 9, 'A', NULL, 'Term 1', 'Midterm', '82', 2024),
(1, 1, 'Mathematics', 9, 'A', NULL, 'Term 1', 'Final', '88', 2024),
-- John Doe - English
(1, 2, 'English', 9, 'A', NULL, 'Term 1', 'Quiz', '75', 2024),
(1, 2, 'English', 9, 'A', NULL, 'Term 1', 'Assignment', '80', 2024),
(1, 2, 'English', 9, 'A', NULL, 'Term 1', 'Midterm', '77', 2024),
(1, 2, 'English', 9, 'A', NULL, 'Term 1', 'Final', '83', 2024),

-- Jane Smith (Grade 9A) - Mathematics
(2, 1, 'Mathematics', 9, 'A', NULL, 'Term 1', 'Quiz', '92', 2024),
(2, 1, 'Mathematics', 9, 'A', NULL, 'Term 1', 'Assignment', '89', 2024),
(2, 1, 'Mathematics', 9, 'A', NULL, 'Term 1', 'Midterm', '94', 2024),
(2, 1, 'Mathematics', 9, 'A', NULL, 'Term 1', 'Final', '91', 2024),
-- Jane Smith - English
(2, 2, 'English', 9, 'A', NULL, 'Term 1', 'Quiz', '88', 2024),
(2, 2, 'English', 9, 'A', NULL, 'Term 1', 'Assignment', '85', 2024),
(2, 2, 'English', 9, 'A', NULL, 'Term 1', 'Midterm', '90', 2024),
(2, 2, 'English', 9, 'A', NULL, 'Term 1', 'Final', '87', 2024),

-- Mike Johnson (Grade 10A) - Mathematics
(3, 1, 'Mathematics', 10, 'A', NULL, 'Term 1', 'Quiz', '70', 2024),
(3, 1, 'Mathematics', 10, 'A', NULL, 'Term 1', 'Assignment', '73', 2024),
(3, 1, 'Mathematics', 10, 'A', NULL, 'Term 1', 'Midterm', '68', 2024),
(3, 1, 'Mathematics', 10, 'A', NULL, 'Term 1', 'Final', '75', 2024),
-- Mike Johnson - English
(3, 2, 'English', 10, 'A', NULL, 'Term 1', 'Quiz', '82', 2024),
(3, 2, 'English', 10, 'A', NULL, 'Term 1', 'Assignment', '79', 2024),
(3, 2, 'English', 10, 'A', NULL, 'Term 1', 'Midterm', '84', 2024),
(3, 2, 'English', 10, 'A', NULL, 'Term 1', 'Final', '81', 2024),

-- Sarah Wilson (Grade 11A Natural Science) - Physics
(4, 3, 'Physics', 11, 'A', 'Natural Science', 'Term 1', 'Quiz', '86', 2024),
(4, 3, 'Physics', 11, 'A', 'Natural Science', 'Term 1', 'Assignment', '88', 2024),
(4, 3, 'Physics', 11, 'A', 'Natural Science', 'Term 1', 'Midterm', '85', 2024),
(4, 3, 'Physics', 11, 'A', 'Natural Science', 'Term 1', 'Final', '89', 2024),

-- Alex Brown (Grade 12A Natural Science) - Physics
(5, 3, 'Physics', 12, 'A', 'Natural Science', 'Term 1', 'Quiz', '93', 2024),
(5, 3, 'Physics', 12, 'A', 'Natural Science', 'Term 1', 'Assignment', '91', 2024),
(5, 3, 'Physics', 12, 'A', 'Natural Science', 'Term 1', 'Midterm', '95', 2024),
(5, 3, 'Physics', 12, 'A', 'Natural Science', 'Term 1', 'Final', '92', 2024);

-- Insert sample behavior scores
INSERT INTO scores (student_id, teacher_id, subject, grade, section, stream, term, exam_type, score, academic_year) VALUES
(1, 1, 'Behavior', 9, 'A', NULL, 'Term 1', 'Behavior', 'B', 2024),
(2, 1, 'Behavior', 9, 'A', NULL, 'Term 1', 'Behavior', 'A', 2024),
(3, 1, 'Behavior', 10, 'A', NULL, 'Term 1', 'Behavior', 'B', 2024),
(4, 3, 'Behavior', 11, 'A', 'Natural Science', 'Term 1', 'Behavior', 'A', 2024),
(5, 3, 'Behavior', 12, 'A', 'Natural Science', 'Term 1', 'Behavior', 'A', 2024);

-- Insert sample comments
INSERT INTO comments (student_id, teacher_id, comment, response, status, responded_by, response_date) VALUES
(1, 1, 'I need help understanding quadratic equations. Could you explain the concept again?', 'Sure! I recommend reviewing chapter 5 and practicing the examples. Come to my office hours on Tuesday.', 'Responded', 1, NOW()),
(2, 2, 'When is the next English essay due? I want to make sure I have enough time to prepare.', 'The essay is due next Friday. The topic will be announced on Monday. Start brainstorming ideas!', 'Responded', 2, NOW()),
(3, 1, 'I missed the last math class due to illness. What topics were covered?', NULL, 'Pending', NULL, NULL),
(4, 3, 'Could you recommend some additional physics resources for advanced study?', 'I recommend "University Physics" by Young and Freedman. Also check out Khan Academy for visual explanations.', 'Responded', 3, NOW());

-- Insert some pending registrations for demonstration
INSERT INTO pending_registrations (type, data, status) VALUES
('student', '{
    "firstName": "Emma",
    "middleName": "Grace",
    "lastName": "Davis",
    "grade": 9,
    "section": "B",
    "gender": "Female",
    "phone": "+1234567904",
    "emergencyName": "Grace Davis",
    "emergencyPhone": "+1234567905",
    "year": 2024,
    "nationality": "Ethiopian",
    "region": "Addis Ababa",
    "zone": "Zone 1",
    "district": "Kirkos",
    "kebele": "10",
    "email": "emma.davis@student.school.edu"
}', 'pending'),
('teacher', '{
    "firstName": "Robert",
    "middleName": "James",
    "lastName": "Taylor",
    "gender": "Male",
    "phone": "+1234567906",
    "subjectSpecialty": "Chemistry",
    "year": 2024,
    "nationality": "Ethiopian",
    "region": "Addis Ababa",
    "zone": "Zone 1",
    "district": "Kirkos",
    "kebele": "11",
    "email": "robert.taylor@school.edu",
    "gradeSectionPairs": [
        {"grade": 9, "section": "A", "subject": "Chemistry"},
        {"grade": 9, "section": "B", "subject": "Chemistry"}
    ]
}', 'pending');

-- Update last login times for active users
UPDATE users SET last_login = NOW() WHERE username IN ('admin', 'registrar', 'teacher.math', 'student.john12345');