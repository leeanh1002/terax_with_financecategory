const fs = require('fs');
const vm = require('vm');

let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. DELETE / NEUTRALIZE THE ENTIRE LEGACY ORANGE BUTTON BLOCK (Lines 2451-2490)
// =========================================================================
styleCss = styleCss.replace(
  /\/\* Action button style overrides \(white background, black text, orange border\) \*\/[\s\S]*?tr\.status-success,\s*tr\.status-failure/m,
  `/* Action button style overrides - NEUTRALIZED (Clean Gray Borders Everywhere) */
.btn,
.btn-secondary,
.btn-outline,
.btn-login,
button.btn,
.detail-actions button,
.topbar-actions button,
.form-actions button,
.comment-box button,
.modal-actions button {
  background: #ffffff !important;
  color: #374151 !important;
  border: 1px solid #D1D5DB !important;
  box-shadow: none !important;
  transition: all 0.2s ease-in-out !important;
}

.btn:hover,
.btn-secondary:hover,
.btn-outline:hover,
.btn-login:hover,
button.btn:hover,
.detail-actions button:hover,
.topbar-actions button:hover,
.form-actions button:hover,
.comment-box button:hover,
.modal-actions button:hover {
  background: #F3F4F6 !important;
  color: #111827 !important;
  border-color: #9CA3AF !important;
  box-shadow: none !important;
}

tr.status-success, tr.status-failure`
);

// Also remove #view-my_request legacy button / toggle rules that set 40px and orange borders
styleCss = styleCss.replace(
  /#view-my_request\s*\.table-filter-toggle[\s\S]*?#view-my_request\s*\.data-table\s*thead\s*th/m,
  `#view-my_request .search-input {
  height: 36px !important;
  border-radius: 6px !important;
  border: 1px solid #D1D5DB !important;
  font-size: 13px !important;
}

#view-my_request .table-actions-wrapper .btn-custom-action,
#view-my_request .table-actions-wrapper .btn-primary,
#view-my_request .dashboard-filter-toggle {
  height: 36px !important;
  padding: 0 14px !important;
  border: 1px solid #D1D5DB !important;
  border-radius: 6px !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  box-shadow: none !important;
}

#view-my_request .data-table thead th`
);

// =========================================================================
// 2. ABSOLUTE STANDARDIZATION: 48px SEARCH HEADER, 36px INPUT & ALL ACTIONS
// =========================================================================
const finalCleanStyles = `
/* =========================================================================
   ULTIMATE FINAL CLEANUP: IDENTICAL 36px CONTROLS & 100% GRAY BORDERS
   ========================================================================= */

/* Topbar Bell & Greeting: Absolutely Borderless */
#notificationBtn,
#notificationBtn.btn,
#topbar-greeting-wrapper,
#topbar-greeting-wrapper.btn,
.topbar-actions #notificationBtn,
.topbar-actions #topbar-greeting-wrapper {
  background: transparent !important;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
  color: inherit !important;
}

#notificationBtn:hover,
#notificationBtn.btn:hover {
  background: rgba(255, 255, 255, 0.1) !important;
  border: none !important;
  border-radius: 50% !important;
}

#topbar-greeting-wrapper:hover,
#topbar-greeting-wrapper.btn:hover {
  background: rgba(255, 255, 255, 0.1) !important;
  border: none !important;
  border-radius: 20px !important;
}

/* User Switcher Dropdown & List: 100% Gray */
#user-switcher-dropdown {
  background: #FFFFFF !important;
  border: 1px solid #E5E7EB !important;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.12) !important;
}

#user-switcher-search {
  height: 34px !important;
  border: 1px solid #D1D5DB !important;
  outline: none !important;
}

#user-switcher-search:focus {
  border-color: #9CA3AF !important;
  box-shadow: 0 0 0 2px rgba(156, 163, 175, 0.2) !important;
}

#user-switcher-list button {
  border: none !important;
  box-shadow: none !important;
  outline: none !important;
}

/* Search Header Container: 48px Height */
.dv-search-header {
  height: 48px !important;
  min-height: 48px !important;
  max-height: 48px !important;
  padding: 6px 16px !important;
  box-sizing: border-box !important;
  width: 100% !important;
  display: flex !important;
  gap: 10px !important;
  align-items: center !important;
  border-bottom: 1px solid #E5E7EB !important;
  background: #FFFFFF !important;
  flex-shrink: 0 !important;
  margin: 0 !important;
}

.dv-search-header > div:first-child {
  height: 36px !important;
  display: flex !important;
  align-items: center !important;
  position: relative !important;
  flex: 1 !important;
  min-width: 160px !important;
}

/* Search Input: EXACT 36px Height */
.dv-search-header .search-input,
.dv-search-header .form-input,
.search-input,
.form-input {
  height: 36px !important;
  line-height: 34px !important;
  padding: 0 12px 0 36px !important;
  font-size: 13px !important;
  border-radius: 6px !important;
  border: 1px solid #D1D5DB !important;
  box-sizing: border-box !important;
  background: #FFFFFF !important;
  color: #111827 !important;
  outline: none !important;
  width: 100% !important;
  box-shadow: none !important;
}

.search-input:focus,
.form-input:focus {
  border-color: #9CA3AF !important;
  outline: none !important;
  box-shadow: 0 0 0 2px rgba(156, 163, 175, 0.2) !important;
}

/* Action Buttons: EXACT 36px Height & Gray Borders */
.table-actions-wrapper {
  display: flex !important;
  gap: 8px !important;
  align-items: center !important;
  flex-shrink: 0 !important;
  height: 36px !important;
}

.btn-outline,
.table-filter-sidebar-toggle,
.dashboard-filter-toggle,
.table-filter-toggle,
.btn-secondary {
  height: 36px !important;
  min-height: 36px !important;
  max-height: 36px !important;
  border-radius: 6px !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  padding: 0 14px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  background: #FFFFFF !important;
  border: 1px solid #D1D5DB !important;
  color: #374151 !important;
  cursor: pointer !important;
  transition: all 0.15s ease !important;
  box-sizing: border-box !important;
  box-shadow: none !important;
  outline: none !important;
}

.btn-outline:hover,
.table-filter-sidebar-toggle:hover,
.dashboard-filter-toggle:hover,
.dashboard-filter-toggle[aria-expanded="false"],
.dashboard-filter-toggle[aria-expanded="true"],
.btn-secondary:hover {
  background: #F3F4F6 !important;
  border-color: #9CA3AF !important;
  color: #111827 !important;
  box-shadow: none !important;
}

/* Primary Action CTA (+ Add): EXACT 36px Height, Orange Fill + Gray Border */
.btn-primary,
button.btn-primary,
.btn-custom-action,
button.btn-custom-action,
#form-modal-save,
.btn-save,
.btn-submit {
  background: #FF6A00 !important;
  border: 1px solid #D1D5DB !important;
  color: #FFFFFF !important;
  font-weight: 600 !important;
  border-radius: 6px !important;
  height: 36px !important;
  min-height: 36px !important;
  max-height: 36px !important;
  padding: 0 16px !important;
  font-size: 13px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  cursor: pointer !important;
  transition: background 0.15s ease !important;
  box-sizing: border-box !important;
  box-shadow: none !important;
}

.btn-primary:hover:not(:disabled),
button.btn-primary:hover:not(:disabled),
.btn-custom-action:hover:not(:disabled),
button.btn-custom-action:hover:not(:disabled),
#form-modal-save:hover:not(:disabled) {
  background: #EA580C !important;
  border-color: #9CA3AF !important;
  color: #FFFFFF !important;
  box-shadow: none !important;
}

/* Pagination Buttons: Gray Borders */
.pagination-controls .btn,
.pagination-page-btn {
  height: 30px !important;
  min-width: 30px !important;
  padding: 0 10px !important;
  border: 1px solid #D1D5DB !important;
  background: #FFFFFF !important;
  color: #374151 !important;
  border-radius: 6px !important;
  box-shadow: none !important;
  font-size: 12.5px !important;
}

.pagination-page-btn.is-active,
.pagination-page-btn.active {
  background: #FFF1E8 !important;
  border: 1px solid #D1D5DB !important;
  color: #FF6A00 !important;
  font-weight: 600 !important;
}
`;

const masterCleanIdx = styleCss.indexOf('/* =========================================================================\n   MASTER PRODUCTION STYLES');
if (masterCleanIdx !== -1) {
  styleCss = styleCss.substring(0, masterCleanIdx) + finalCleanStyles;
} else {
  styleCss += '\n' + finalCleanStyles;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('1. Updated style.css with 36px equal height and neutralized all button orange borders!');

// Bump query version to v=1001
indexHtml = indexHtml.replace(/style\.css\?v=\d+/g, 'style.css?v=1001');
indexHtml = indexHtml.replace(/app\.js\?v=\d+/g, 'app.js?v=1001');
indexHtml = indexHtml.replace(/config\.js\?v=\d+/g, 'config.js?v=1001');
indexHtml = indexHtml.replace(/notifications\.js\?v=\d+/g, 'notifications.js?v=1001');
indexHtml = indexHtml.replace(/dashboard\.js\?v=\d+/g, 'dashboard.js?v=1001');
fs.writeFileSync('public/index.html', indexHtml);
console.log('2. Bumped asset query versions in index.html to v=1001');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('3. Validated app.js successfully!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
