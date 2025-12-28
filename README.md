# 🎓 School Score System

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D16.0.0-brightgreen)](https://nodejs.org/)
[![MySQL Version](https://img.shields.io/badge/mysql-%3E%3D8.0-blue)](https://www.mysql.com/)

A comprehensive, production-ready web-based school management system for tracking student academic performance, behavior grades, and facilitating seamless communication between students, teachers, registrars, and administrators.

## ✨ Features

### 👨‍🎓 For Students
- 📊 View academic scores by subject, term, and year with advanced filtering
- 📈 View behavior grades with detailed feedback and progress tracking
- 💬 Send messages to teachers and view responses in real-time
- 📄 Export personal academic records to CSV
- 👤 Update profile information and manage account settings

### 👩‍🏫 For Teachers
- ✏️ Enter and update student scores (individual and batch operations)
- 📝 Assign behavior grades with comprehensive A-E letter scale
- 💭 View and respond to student messages with threaded conversations
- 👥 Manage class rosters and view detailed student information
- 📊 Generate class performance reports and analytics

### 👩‍💼 For Registrars
- 📋 Manage student registrations with approval workflows
- 🏫 Manage teacher assignments and class schedules
- ✅ Process pending registrations with bulk operations
- 🎓 Perform grade promotions (bulk and selective)
- 📤 Import/export student and teacher data (CSV/Excel)
- 📈 Generate comprehensive academic and demographic reports

### 👨‍💻 For Administrators
- 🔧 Complete user management across all roles with advanced permissions
- ⚙️ System configuration and settings management
- 📋 View system logs with advanced filtering and search
- 💾 Perform system backup and restore operations
- 🔍 Monitor system health and performance metrics
- 📊 Generate comprehensive system reports and analytics

## 🚀 Technology Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES6+)
- **Backend**: Node.js 16+, Express.js 4.18+
- **Database**: MySQL 8.0+
- **Authentication**: JWT with refresh tokens
- **Security**: bcrypt, helmet, CORS, rate limiting, input validation
- **Architecture**: RESTful API, MVC pattern

## 📦 Installation

### Prerequisites
- Node.js 16+ and npm 8+
- MySQL 8.0+
- Git

### 🔧 Quick Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/school-score-system.git
   cd school-score-system
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env with your database credentials
   ```

3. **Database Setup**
   ```bash
   mysql -u root -p < database/schema.sql
   mysql -u root -p school_score_system < database/seed.sql
   ```

4. **Start the Backend**
   ```bash
   cd backend
   npm run dev  # Development mode
   # OR
   npm start    # Production mode
   ```

5. **Start the Frontend**
   ```bash
   cd frontend
   # Serve with any web server
   python -m http.server 8080
   # OR use nginx, apache, etc.
   ```

6. **Access the Application**
   - 🌐 Frontend: http://localhost:8080
   - 🔌 Backend API: http://localhost:3000/api
   - ❤️ Health Check: http://localhost:3000/health

## 🔐 Default Login Credentials

| Role | Username | Password | Access Level |
|------|----------|----------|--------------|
| **Admin** | `admin` | `admin123` | Full system access |
| **Registrar** | `registrar` | `registrar123` | Student/teacher management |
| **Teacher** | `teacher.math` | `teacher123` | Score entry, messaging |
| **Student** | `student.john12345` | `student123` | View scores, messaging |

> ⚠️ **Security Note**: Change default passwords immediately in production!

## 📚 API Documentation

### 🔐 Authentication Endpoints
```
POST /api/auth/login           - User login
POST /api/auth/change-password - Change password
POST /api/auth/refresh         - Refresh JWT token
GET  /api/auth/me             - Get current user profile
```

### 👨‍🎓 Student Management
```
GET    /api/students          - Get all students (admin/registrar)
GET    /api/students/me       - Get current student profile
POST   /api/students          - Create new student
PUT    /api/students/:id      - Update student
DELETE /api/students/:id      - Delete student
GET    /api/students/:id/scores - Get student scores
```

### 👩‍🏫 Teacher Management
```
GET    /api/teachers          - Get all teachers
GET    /api/teachers/me       - Get current teacher profile
POST   /api/teachers          - Create new teacher
PUT    /api/teachers/:id      - Update teacher
GET    /api/teachers/:id/assignments - Get teacher assignments
```

### 📊 Score Management
```
GET    /api/scores            - Get scores with filtering
POST   /api/scores            - Create new score
PUT    /api/scores/:id        - Update score
DELETE /api/scores/:id        - Delete score
POST   /api/scores/batch      - Batch score entry
```

### 📈 Reporting System
```
GET /api/reports/academic      - Academic performance reports
GET /api/reports/behavior      - Behavior grade reports
GET /api/reports/system        - System usage reports
GET /api/reports/export        - Export data to CSV/Excel
```

## 🗄️ Database Schema

The system uses 8 optimized tables with proper indexing:

- **`users`** - Unified authentication system
- **`students`** - Comprehensive student information
- **`teachers`** - Teacher profiles and assignments
- **`registrars`** - Registrar access and permissions
- **`scores`** - Academic performance tracking
- **`behavior_grades`** - Behavior assessment system
- **`comments`** - Student-teacher communication
- **`system_logs`** - Complete audit trail

## 🔒 Security Features

- 🔐 JWT-based authentication with refresh tokens
- 👥 Role-based access control (RBAC)
- 🔑 Password hashing with bcrypt (12 rounds)
- ✅ Comprehensive input validation and sanitization
- 🛡️ SQL injection prevention with parameterized queries
- 🚫 XSS protection with content security policies
- 🌐 CORS configuration for secure cross-origin requests
- ⏱️ Rate limiting to prevent abuse
- 🔒 Security headers with Helmet middleware
- 📝 Complete audit logging for all operations

## 📊 System Capabilities

- **👥 Users**: Supports hundreds of concurrent users
- **📚 Data**: Handles thousands of students and academic records
- **⚡ Performance**: Optimized queries with proper database indexing
- **🔒 Security**: Enterprise-grade authentication and authorization
- **📱 Responsive**: Works seamlessly on desktop, tablet, and mobile
- **🌍 Scalable**: Designed for growth and multi-school deployment

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. 🍴 Fork the repository
2. 🌿 Create a feature branch (`git checkout -b feature/amazing-feature`)
3. 💾 Commit your changes (`git commit -m 'Add some amazing feature'`)
4. 📤 Push to the branch (`git push origin feature/amazing-feature`)
5. 🔄 Open a Pull Request

### Development Guidelines
- Follow JavaScript ES6+ standards
- Write comprehensive tests for new features
- Update documentation for API changes
- Ensure responsive design for UI changes

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support & Documentation

- 📧 **Email**: support@schoolsystem.edu
- 🐛 **Issues**: Create an issue on GitHub
- 📖 **Documentation**: Check the `/docs` folder
- 💬 **Discussions**: Use GitHub Discussions for questions

## 📋 System Requirements

### Minimum Requirements
- **CPU**: 2 cores, 2.0 GHz
- **RAM**: 4 GB
- **Storage**: 10 GB available space
- **Network**: Broadband internet connection

### Recommended Requirements
- **CPU**: 4 cores, 2.5 GHz or higher
- **RAM**: 8 GB or more
- **Storage**: 20 GB SSD
- **Network**: High-speed internet connection

## 🔄 Changelog

### Version 1.0.0 (December 2024) 🎉
- ✅ Initial production release
- 🎓 Complete student management system
- 👩‍🏫 Teacher dashboard with advanced score entry
- 👩‍💼 Registrar tools for academic management
- 👨‍💻 Admin panel for comprehensive system oversight
- 📊 Advanced reporting and analytics system
- 🔐 Multi-role authentication with JWT
- 📱 Fully responsive web interface
- 🔒 Enterprise-grade security implementation
- 📈 Performance optimizations and caching
- 🌍 Multi-language support ready
- 📤 Data import/export capabilities

---

## 🌟 Why Choose School Score System?

- **🚀 Production Ready**: Thoroughly tested and validated
- **🔒 Secure**: Enterprise-grade security implementation
- **📱 Modern**: Responsive design works on all devices
- **⚡ Fast**: Optimized performance with proper caching
- **🔧 Maintainable**: Clean, well-documented codebase
- **📈 Scalable**: Designed to grow with your institution
- **💰 Cost-Effective**: Open source with no licensing fees
- **🤝 Community**: Active development and support

**Ready to transform your school's academic management? Get started today!** 🚀