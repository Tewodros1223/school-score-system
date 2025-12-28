// School Score System - Utility Functions
// Common utility functions used throughout the application

// Date and time utilities
const DateUtils = {
  // Format date for display
  formatDate(date, format = 'short') {
    if (!date) return '';
    
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    
    const options = {
      short: { year: 'numeric', month: 'short', day: 'numeric' },
      long: { year: 'numeric', month: 'long', day: 'numeric' },
      datetime: { 
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      },
      time: { hour: '2-digit', minute: '2-digit' }
    };
    
    return d.toLocaleDateString('en-US', options[format] || options.short);
  },

  // Format date for input fields
  formatDateForInput(date) {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  },

  // Get current academic year
  getCurrentAcademicYear() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1; // JavaScript months are 0-indexed
    
    // Academic year starts in September (month 9)
    return month >= 9 ? year : year - 1;
  },

  // Get academic year options for select elements
  getAcademicYearOptions(startYear = 2020, endYear = null) {
    const currentYear = new Date().getFullYear();
    const finalYear = endYear || currentYear + 2;
    const years = [];
    
    for (let year = finalYear; year >= startYear; year--) {
      years.push({
        value: year,
        label: `${year}/${year + 1}`,
        isCurrent: year === this.getCurrentAcademicYear()
      });
    }
    
    return years;
  },

  // Calculate age from birth date
  calculateAge(birthDate) {
    if (!birthDate) return null;
    const birth = new Date(birthDate);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    
    return age;
  }
};

// String utilities
const StringUtils = {
  // Capitalize first letter
  capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  },

  // Convert to title case
  toTitleCase(str) {
    if (!str) return '';
    return str.replace(/\w\S*/g, (txt) => 
      txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
    );
  },

  // Truncate string with ellipsis
  truncate(str, length = 50, suffix = '...') {
    if (!str || str.length <= length) return str;
    return str.substring(0, length) + suffix;
  },

  // Generate initials from name
  getInitials(firstName, lastName, middleName = '') {
    const first = firstName ? firstName.charAt(0).toUpperCase() : '';
    const middle = middleName ? middleName.charAt(0).toUpperCase() : '';
    const last = lastName ? lastName.charAt(0).toUpperCase() : '';
    return `${first}${middle}${last}`.substring(0, 3);
  },

  // Clean and format phone number
  formatPhoneNumber(phone) {
    if (!phone) return '';
    const cleaned = phone.replace(/\D/g, '');
    
    if (cleaned.length === 10) {
      return cleaned.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3');
    } else if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return cleaned.replace(/(\d{1})(\d{3})(\d{3})(\d{4})/, '+$1 ($2) $3-$4');
    }
    
    return phone; // Return original if can't format
  },

  // Generate slug from string
  slugify(str) {
    if (!str) return '';
    return str
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  },

  // Escape HTML characters
  escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};

// Number utilities
const NumberUtils = {
  // Format number with commas
  formatNumber(num, decimals = 0) {
    if (num === null || num === undefined || isNaN(num)) return '';
    return Number(num).toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  },

  // Format percentage
  formatPercentage(num, decimals = 1) {
    if (num === null || num === undefined || isNaN(num)) return '';
    return `${Number(num).toFixed(decimals)}%`;
  },

  // Calculate percentage
  calculatePercentage(value, total) {
    if (!total || total === 0) return 0;
    return (value / total) * 100;
  },

  // Round to specified decimal places
  round(num, decimals = 2) {
    if (num === null || num === undefined || isNaN(num)) return 0;
    return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
  },

  // Clamp number between min and max
  clamp(num, min, max) {
    return Math.min(Math.max(num, min), max);
  },

  // Generate random number between min and max
  random(min = 0, max = 100) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
};

// Array utilities
const ArrayUtils = {
  // Remove duplicates from array
  unique(arr) {
    return [...new Set(arr)];
  },

  // Group array by property
  groupBy(arr, key) {
    return arr.reduce((groups, item) => {
      const group = item[key];
      groups[group] = groups[group] || [];
      groups[group].push(item);
      return groups;
    }, {});
  },

  // Sort array by property
  sortBy(arr, key, direction = 'asc') {
    return [...arr].sort((a, b) => {
      const aVal = a[key];
      const bVal = b[key];
      
      if (aVal < bVal) return direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return direction === 'asc' ? 1 : -1;
      return 0;
    });
  },

  // Chunk array into smaller arrays
  chunk(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  },

  // Find item by property value
  findBy(arr, key, value) {
    return arr.find(item => item[key] === value);
  },

  // Filter array by multiple criteria
  filterBy(arr, criteria) {
    return arr.filter(item => {
      return Object.keys(criteria).every(key => {
        const criterion = criteria[key];
        const value = item[key];
        
        if (typeof criterion === 'function') {
          return criterion(value);
        }
        
        return value === criterion;
      });
    });
  }
};

// Validation utilities
const ValidationUtils = {
  // Validate email
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  // Validate phone number
  isValidPhone(phone) {
    const phoneRegex = /^\+?[\d\s\-\(\)]{10,20}$/;
    return phoneRegex.test(phone);
  },

  // Validate password strength
  isValidPassword(password) {
    return CONFIG.VALIDATION.PASSWORD.PATTERN.test(password) && 
           password.length >= CONFIG.VALIDATION.PASSWORD.MIN_LENGTH;
  },

  // Validate required fields
  validateRequired(data, requiredFields) {
    const errors = [];
    
    requiredFields.forEach(field => {
      if (!data[field] || (typeof data[field] === 'string' && !data[field].trim())) {
        errors.push(`${StringUtils.toTitleCase(field.replace(/([A-Z])/g, ' $1'))} is required`);
      }
    });
    
    return errors;
  },

  // Validate score value
  isValidScore(score, examType = 'Quiz') {
    if (examType === 'Behavior') {
      return ['A', 'B', 'C', 'D', 'E'].includes(score);
    }
    
    const numScore = parseFloat(score);
    return !isNaN(numScore) && numScore >= 0 && numScore <= 100;
  },

  // Validate grade level
  isValidGrade(grade) {
    const gradeNum = parseInt(grade);
    return !isNaN(gradeNum) && gradeNum >= 9 && gradeNum <= 12;
  }
};

// DOM utilities
const DOMUtils = {
  // Create element with attributes
  createElement(tag, attributes = {}, textContent = '') {
    const element = document.createElement(tag);
    
    Object.keys(attributes).forEach(key => {
      if (key === 'className') {
        element.className = attributes[key];
      } else if (key === 'dataset') {
        Object.keys(attributes[key]).forEach(dataKey => {
          element.dataset[dataKey] = attributes[key][dataKey];
        });
      } else {
        element.setAttribute(key, attributes[key]);
      }
    });
    
    if (textContent) {
      element.textContent = textContent;
    }
    
    return element;
  },

  // Show/hide element
  toggle(element, show) {
    if (!element) return;
    
    if (show === undefined) {
      element.classList.toggle('hidden');
    } else {
      element.classList.toggle('hidden', !show);
    }
  },

  // Add loading state to button
  setButtonLoading(button, loading) {
    if (!button) return;

    const textSpan = button.querySelector('.btn-text');
    const spinner = button.querySelector('.btn-spinner');

    if (loading) {
      button.disabled = true;
      button.classList.add('loading');
      if (textSpan) textSpan.style.display = 'none';
      if (spinner) spinner.classList.remove('hidden');
    } else {
      button.disabled = false;
      button.classList.remove('loading');
      if (textSpan) textSpan.style.display = 'inline';
      if (spinner) spinner.classList.add('hidden');
    }
  },

  // Scroll to element
  scrollTo(element, behavior = 'smooth') {
    if (!element) return;
    element.scrollIntoView({ behavior, block: 'start' });
  },

  // Get form data as object
  getFormData(form) {
    if (!form) return {};
    
    const formData = new FormData(form);
    const data = {};
    
    for (const [key, value] of formData.entries()) {
      data[key] = value;
    }
    
    return data;
  },

  // Populate form with data
  populateForm(form, data) {
    if (!form || !data) return;
    
    Object.keys(data).forEach(key => {
      const field = form.querySelector(`[name="${key}"]`);
      if (field) {
        if (field.type === 'checkbox') {
          field.checked = !!data[key];
        } else if (field.type === 'radio') {
          const radio = form.querySelector(`[name="${key}"][value="${data[key]}"]`);
          if (radio) radio.checked = true;
        } else {
          field.value = data[key] || '';
        }
      }
    });
  }
};

// Storage utilities
const StorageUtils = {
  // Set item with expiration
  setWithExpiry(key, value, ttl) {
    const now = new Date();
    const item = {
      value: value,
      expiry: now.getTime() + ttl
    };
    localStorage.setItem(key, JSON.stringify(item));
  },

  // Get item with expiration check
  getWithExpiry(key) {
    const itemStr = localStorage.getItem(key);
    if (!itemStr) return null;

    try {
      const item = JSON.parse(itemStr);
      const now = new Date();

      if (now.getTime() > item.expiry) {
        localStorage.removeItem(key);
        return null;
      }

      return item.value;
    } catch (error) {
      localStorage.removeItem(key);
      return null;
    }
  },

  // Clear expired items
  clearExpired() {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      this.getWithExpiry(key); // This will remove expired items
    });
  }
};

// Export utilities
const ExportUtils = {
  // Convert data to CSV
  toCSV(data, headers = null) {
    if (!data || !data.length) return '';
    
    const csvHeaders = headers || Object.keys(data[0]);
    const csvRows = [csvHeaders.join(',')];
    
    data.forEach(row => {
      const values = csvHeaders.map(header => {
        const value = row[header] || '';
        // Escape commas and quotes
        return `"${String(value).replace(/"/g, '""')}"`;
      });
      csvRows.push(values.join(','));
    });
    
    return csvRows.join('\n');
  },

  // Download data as CSV file
  downloadCSV(data, filename = 'export.csv', headers = null) {
    const csv = this.toCSV(data, headers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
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
  },

  // Download JSON file
  downloadJSON(data, filename = 'export.json') {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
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
};

// Grade utilities
const GradeUtils = {
  // Convert numeric score to letter grade
  getLetterGrade(score, examType = 'Quiz') {
    if (examType === 'Behavior') {
      return score; // Behavior grades are already letters
    }
    
    const numScore = parseFloat(score);
    if (isNaN(numScore)) return 'N/A';
    
    if (numScore >= 90) return 'A';
    if (numScore >= 80) return 'B';
    if (numScore >= 70) return 'C';
    if (numScore >= 60) return 'D';
    return 'F';
  },

  // Get grade point for letter grade
  getGradePoint(letterGrade) {
    const gradePoints = {
      'A': 4.0,
      'B': 3.0,
      'C': 2.0,
      'D': 1.0,
      'F': 0.0
    };
    
    return gradePoints[letterGrade] || 0.0;
  },

  // Calculate GPA from scores
  calculateGPA(scores) {
    if (!scores || !scores.length) return 0;
    
    const validScores = scores.filter(score => 
      score.exam_type !== 'Behavior' && !isNaN(parseFloat(score.score))
    );
    
    if (!validScores.length) return 0;
    
    const totalPoints = validScores.reduce((sum, score) => {
      const letterGrade = this.getLetterGrade(score.score);
      return sum + this.getGradePoint(letterGrade);
    }, 0);
    
    return NumberUtils.round(totalPoints / validScores.length, 2);
  },

  // Get grade color for display
  getGradeColor(grade) {
    const colors = {
      'A': '#22c55e', // green
      'B': '#3b82f6', // blue
      'C': '#f59e0b', // yellow
      'D': '#f97316', // orange
      'F': '#ef4444', // red
      'E': '#ef4444'  // red (for behavior)
    };
    
    return colors[grade] || '#6b7280'; // gray default
  }
};

// Global utility object
const Utils = {
  Date: DateUtils,
  String: StringUtils,
  Number: NumberUtils,
  Array: ArrayUtils,
  Validation: ValidationUtils,
  DOM: DOMUtils,
  Storage: StorageUtils,
  Export: ExportUtils,
  Grade: GradeUtils
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Utils;
}

// Global access
window.Utils = Utils;