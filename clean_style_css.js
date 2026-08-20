const fs = require('fs');

let css = fs.readFileSync('public/style.css', 'utf8');

// Replace the messy end with clean CSS
const cssEndIndex = css.indexOf('.search-input, .form-input, .form-select, .btn {');
if (cssEndIndex !== -1) {
  css = css.substring(0, cssEndIndex);
}

css += `
/* =========================================================================
   STANDARDIZED CONTROLS & ALIGNMENT
   ========================================================================= */
.search-input, .form-input, .form-select, .btn, .dashboard-filter-toggle {
  height: 28px !important;
  line-height: 26px !important;
  box-sizing: border-box !important;
  font-size: 13px !important;
  border-radius: 6px !important;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
}

.btn {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
}

.search-input {
  padding-left: 32px !important;
}

/* Remove button focus outline */
.btn:focus, #topbar-greeting-wrapper:focus, #notificationBtn:focus {
  outline: none !important;
  box-shadow: none !important;
  border-color: transparent !important;
}

.dv-search-header {
  height: 44px !important;
  padding: 8px 16px !important;
  box-sizing: border-box !important;
}

.dv-status-cards-outer {
  padding: 8px 16px !important;
  box-sizing: border-box !important;
}

.dv-kpi-cards-row {
  margin: 0 !important;
  padding: 0 !important;
}

/* Kanban Board Styling */
.task-kanban-card {
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.task-kanban-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.08) !important;
}
.kanban-column-body::-webkit-scrollbar {
  width: 6px;
}
.kanban-column-body::-webkit-scrollbar-thumb {
  background: #CBD5E1;
  border-radius: 3px;
}
.kanban-column-body::-webkit-scrollbar-track {
  background: transparent;
}
`;

fs.writeFileSync('public/style.css', css);
console.log('Cleaned and standardized public/style.css');
