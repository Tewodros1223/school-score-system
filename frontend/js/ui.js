// School Score System - UI Components and Interactions
// Handles common UI components, modals, notifications, and interactions

class UIManager {
  constructor() {
    this.modals = new Map();
    this.notifications = [];
    this.loadingStates = new Map();
  }

  // Initialize UI components
  init() {
    this.setupModals();
    this.setupNotifications();
    this.setupFormValidation();
    this.setupTableSorting();
    this.setupSearchFilters();
  }

  // Modal Management
  setupModals() {
    // Close modal when clicking outside
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-overlay')) {
        this.closeModal(e.target.dataset.modalId);
      }
    });

    // Close modal with escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeAllModals();
      }
    });
  }

  showModal(modalId, data = {}) {
    const modal = document.getElementById(modalId);
    if (!modal) {
      console.error(`Modal with id ${modalId} not found`);
      return;
    }

    // Populate modal with data if provided
    if (data && Object.keys(data).length > 0) {
      this.populateModalData(modal, data);
    }

    modal.style.display = 'flex';
    modal.classList.add('active');
    this.modals.set(modalId, { element: modal, data });
    
    // Focus first input
    const firstInput = modal.querySelector('input, select, textarea');
    if (firstInput) {
      setTimeout(() => firstInput.focus(), 100);
    }
  }

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.style.display = 'none';
      modal.classList.remove('active');
      this.modals.delete(modalId);
      
      // Clear form data
      const form = modal.querySelector('form');
      if (form) {
        form.reset();
      }
    }
  }

  closeAllModals() {
    this.modals.forEach((_, modalId) => {
      this.closeModal(modalId);
    });
  }

  populateModalData(modal, data) {
    Object.keys(data).forEach(key => {
      const element = modal.querySelector(`[name="${key}"], #${key}`);
      if (element) {
        if (element.type === 'checkbox') {
          element.checked = data[key];
        } else {
          element.value = data[key];
        }
      }
    });
  }

  // Notification System
  setupNotifications() {
    // Create notification container if it doesn't exist
    if (!document.getElementById('notification-container')) {
      const container = document.createElement('div');
      container.id = 'notification-container';
      container.className = 'notification-container';
      document.body.appendChild(container);
    }
  }

  showNotification(message, type = 'info', duration = 5000) {
    const container = document.getElementById('notification-container');
    const notification = document.createElement('div');
    const id = Date.now().toString();
    
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
      <div class="notification-content">
        <span class="notification-message">${message}</span>
        <button class="notification-close" onclick="uiManager.closeNotification('${id}')">&times;</button>
      </div>
    `;
    
    notification.id = `notification-${id}`;
    container.appendChild(notification);
    
    // Auto-remove after duration
    if (duration > 0) {
      setTimeout(() => {
        this.closeNotification(id);
      }, duration);
    }
    
    this.notifications.push({ id, element: notification });
    return id;
  }

  closeNotification(id) {
    const notification = document.getElementById(`notification-${id}`);
    if (notification) {
      notification.classList.add('notification-fade-out');
      setTimeout(() => {
        notification.remove();
        this.notifications = this.notifications.filter(n => n.id !== id);
      }, 300);
    }
  }

  // Loading States
  showLoading(elementId, message = 'Loading...') {
    const element = document.getElementById(elementId);
    if (!element) return;

    const loadingOverlay = document.createElement('div');
    loadingOverlay.className = 'loading-overlay';
    loadingOverlay.innerHTML = `
      <div class="loading-spinner">
        <div class="spinner"></div>
        <span class="loading-message">${message}</span>
      </div>
    `;
    
    element.style.position = 'relative';
    element.appendChild(loadingOverlay);
    this.loadingStates.set(elementId, loadingOverlay);
  }

  hideLoading(elementId) {
    const loadingOverlay = this.loadingStates.get(elementId);
    if (loadingOverlay) {
      loadingOverlay.remove();
      this.loadingStates.delete(elementId);
    }
  }

  // Form Validation
  setupFormValidation() {
    document.addEventListener('submit', (e) => {
      const form = e.target;
      if (form.tagName === 'FORM' && !this.validateForm(form)) {
        e.preventDefault();
      }
    });
  }

  validateForm(form) {
    let isValid = true;
    const requiredFields = form.querySelectorAll('[required]');
    
    requiredFields.forEach(field => {
      if (!field.value.trim()) {
        this.showFieldError(field, 'This field is required');
        isValid = false;
      } else {
        this.clearFieldError(field);
      }
    });

    // Email validation
    const emailFields = form.querySelectorAll('input[type="email"]');
    emailFields.forEach(field => {
      if (field.value && !this.isValidEmail(field.value)) {
        this.showFieldError(field, 'Please enter a valid email address');
        isValid = false;
      }
    });

    return isValid;
  }

  showFieldError(field, message) {
    this.clearFieldError(field);
    
    const errorElement = document.createElement('div');
    errorElement.className = 'field-error';
    errorElement.textContent = message;
    
    field.classList.add('field-invalid');
    field.parentNode.appendChild(errorElement);
  }

  clearFieldError(field) {
    field.classList.remove('field-invalid');
    const existingError = field.parentNode.querySelector('.field-error');
    if (existingError) {
      existingError.remove();
    }
  }

  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // Table Sorting
  setupTableSorting() {
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('sortable')) {
        this.sortTable(e.target);
      }
    });
  }

  sortTable(header) {
    const table = header.closest('table');
    const tbody = table.querySelector('tbody');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    const columnIndex = Array.from(header.parentNode.children).indexOf(header);
    const isAscending = !header.classList.contains('sort-asc');
    
    // Clear all sort classes
    header.parentNode.querySelectorAll('.sortable').forEach(h => {
      h.classList.remove('sort-asc', 'sort-desc');
    });
    
    // Add appropriate sort class
    header.classList.add(isAscending ? 'sort-asc' : 'sort-desc');
    
    rows.sort((a, b) => {
      const aValue = a.children[columnIndex].textContent.trim();
      const bValue = b.children[columnIndex].textContent.trim();
      
      // Try to parse as numbers
      const aNum = parseFloat(aValue);
      const bNum = parseFloat(bValue);
      
      if (!isNaN(aNum) && !isNaN(bNum)) {
        return isAscending ? aNum - bNum : bNum - aNum;
      }
      
      // String comparison
      return isAscending 
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    });
    
    // Reorder rows
    rows.forEach(row => tbody.appendChild(row));
  }

  // Search and Filter
  setupSearchFilters() {
    document.addEventListener('input', (e) => {
      if (e.target.classList.contains('search-input')) {
        this.filterTable(e.target);
      }
    });
  }

  filterTable(searchInput) {
    const searchTerm = searchInput.value.toLowerCase();
    const tableId = searchInput.dataset.tableId;
    const table = document.getElementById(tableId);
    
    if (!table) return;
    
    const rows = table.querySelectorAll('tbody tr');
    
    rows.forEach(row => {
      const text = row.textContent.toLowerCase();
      row.style.display = text.includes(searchTerm) ? '' : 'none';
    });
  }

  // Utility Methods
  formatDate(date) {
    return new Date(date).toLocaleDateString();
  }

  formatScore(score) {
    return parseFloat(score).toFixed(1);
  }

  formatGrade(score) {
    if (score >= 90) return 'A';
    if (score >= 80) return 'B';
    if (score >= 70) return 'C';
    if (score >= 60) return 'D';
    return 'F';
  }

  // Confirmation Dialog
  showConfirmDialog(message, onConfirm, onCancel = null) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-content confirm-dialog">
        <h3>Confirm Action</h3>
        <p>${message}</p>
        <div class="dialog-buttons">
          <button class="btn btn-secondary cancel-btn">Cancel</button>
          <button class="btn btn-danger confirm-btn">Confirm</button>
        </div>
      </div>
    `;
    
    document.body.appendChild(overlay);
    
    const confirmBtn = overlay.querySelector('.confirm-btn');
    const cancelBtn = overlay.querySelector('.cancel-btn');
    
    confirmBtn.onclick = () => {
      overlay.remove();
      if (onConfirm) onConfirm();
    };
    
    cancelBtn.onclick = () => {
      overlay.remove();
      if (onCancel) onCancel();
    };
    
    overlay.onclick = (e) => {
      if (e.target === overlay) {
        overlay.remove();
        if (onCancel) onCancel();
      }
    };
  }
}

// Initialize UI Manager
const uiManager = new UIManager();

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  uiManager.init();
});