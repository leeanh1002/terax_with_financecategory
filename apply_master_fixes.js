const fs = require('fs');
const vm = require('vm');

let indexHtml = fs.readFileSync('public/index.html', 'utf8');
let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// 1. ADD MOBILE MENU LOGO BUTTON IN index.html
// =========================================================================
if (!indexHtml.includes('id="mobileMenuBtn"')) {
  indexHtml = indexHtml.replace(
    /<div class="topbar">/,
    `<div class="topbar">
      <!-- HAMBURGER LOGO MENU FOR MOBILE -->
      <button id="mobileMenuBtn" class="btn" style="display:none; align-items:center; justify-content:center; padding:0; width:34px; height:34px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; cursor:pointer; margin-right:8px; flex-shrink:0;" onclick="document.querySelector('.sidebar').classList.add('mobile-open'); document.querySelector('.sidebar-backdrop').classList.add('active');" title="Open Menu">
        <span style="font-size:18px; font-weight:800; color:#FF6A00; font-family:'Inter',sans-serif;">X</span>
      </button>`
  );
  fs.writeFileSync('public/index.html', indexHtml);
  console.log('1. Added mobileMenuBtn in topbar in index.html');
}

// =========================================================================
// 2. PAGINATION ACTIVE BUTTON: ORANGE FILL + GRAY BORDER
// =========================================================================
appJs = appJs.replace(
  /border:\s*1px\s*solid\s*\$\{isActive\s*\?\s*'#1E293B'\s*:\s*'#E5E7EB'\}\s*!important;\s*border-radius:\s*6px\s*!important;\s*background:\s*\$\{isActive\s*\?\s*'#1E293B'\s*:\s*'#FFFFFF'\}\s*!important;\s*color:\s*\$\{isActive\s*\?\s*'#FFFFFF'\s*:\s*'#374151'\}\s*!important;/g,
  `border: 1px solid \${isActive ? '#D1D5DB' : '#E5E7EB'} !important; border-radius: 6px !important; background: \${isActive ? '#FFF1E8' : '#FFFFFF'} !important; color: \${isActive ? '#FF6A00' : '#374151'} !important; font-weight: \${isActive ? '600' : '500'} !important;`
);

// =========================================================================
// 3. MASTER PRODUCTION STYLES IN style.css
// =========================================================================
const masterProductionStyles = `
/* =========================================================================
   MASTER PRODUCTION STYLES: PROPORTIONAL SEARCH (44px CONTAINER, 34px CONTROLS)
   ========================================================================= */

/* 1. SEARCH HEADER: 44px HEIGHT, PROPORTIONAL 34px CONTROLS */
.dv-search-header {
  height: 44px !important;
  min-height: 44px !important;
  max-height: 44px !important;
  padding: 5px 16px !important;
  box-sizing: border-box !important;
  width: 100% !important;
  display: flex !important;
  gap: 8px !important;
  align-items: center !important;
  border-bottom: 1px solid #E5E7EB !important;
  background: #FFFFFF !important;
  flex-shrink: 0 !important;
  margin: 0 !important;
}

.dv-search-header > div:first-child {
  height: 34px !important;
  display: flex !important;
  align-items: center !important;
  position: relative !important;
  flex: 1 !important;
  min-width: 160px !important;
}

.dv-search-header .search-input,
.dv-search-header .form-input,
.search-input,
.form-input {
  height: 34px !important;
  line-height: 32px !important;
  padding: 0 12px 0 34px !important;
  font-size: 12.5px !important;
  border-radius: 6px !important;
  border: 1px solid #D1D5DB !important;
  box-sizing: border-box !important;
  background: #FFFFFF !important;
  color: #111827 !important;
  outline: none !important;
  width: 100% !important;
}

.dv-search-header .search-input:focus,
.dv-search-header .form-input:focus,
.search-input:focus,
.form-input:focus,
.form-select:focus,
.form-textarea:focus,
input:focus,
select:focus,
textarea:focus,
#user-switcher-search:focus {
  border-color: #9CA3AF !important;
  outline: none !important;
  box-shadow: 0 0 0 2px rgba(156, 163, 175, 0.2) !important;
}

/* 2. ACTION BUTTONS: 34px HEIGHT & 100% GRAY BORDERS */
.table-actions-wrapper {
  display: flex !important;
  gap: 8px !important;
  align-items: center !important;
  flex-shrink: 0 !important;
  height: 34px !important;
}

.btn-outline,
.table-filter-sidebar-toggle,
.dashboard-filter-toggle,
.table-filter-toggle,
.btn-secondary {
  height: 34px !important;
  min-height: 34px !important;
  max-height: 34px !important;
  border-radius: 6px !important;
  font-size: 12.5px !important;
  font-weight: 500 !important;
  padding: 0 12px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 5px !important;
  background: #FFFFFF !important;
  border: 1px solid #D1D5DB !important;
  color: #374151 !important;
  cursor: pointer !important;
  transition: all 0.15s ease !important;
  box-sizing: border-box !important;
  box-shadow: none !important;
  outline: none !important;
}

.btn-outline .material-symbols-rounded,
.table-filter-sidebar-toggle .material-symbols-rounded,
.dashboard-filter-toggle .material-symbols-rounded {
  font-size: 16px !important;
  color: #6B7280 !important;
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
  outline: none !important;
}

/* 3. PRIMARY ACTION CTA (+ Add, Submit/Save): ORANGE FILL + GRAY BORDER */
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
  height: 34px !important;
  min-height: 34px !important;
  max-height: 34px !important;
  padding: 0 14px !important;
  font-size: 12.5px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 5px !important;
  cursor: pointer !important;
  transition: background 0.15s ease !important;
  box-sizing: border-box !important;
  box-shadow: none !important;
}

.btn-primary .material-symbols-rounded,
.btn-custom-action .material-symbols-rounded {
  font-size: 16px !important;
  color: #FFFFFF !important;
}

.btn-primary:hover:not(:disabled),
button.btn-primary:hover:not(:disabled),
.btn-custom-action:hover:not(:disabled),
button.btn-custom-action:hover:not(:disabled),
#form-modal-save:hover:not(:disabled),
.btn-save:hover:not(:disabled),
.btn-submit:hover:not(:disabled) {
  background: #EA580C !important;
  border-color: #9CA3AF !important;
  color: #FFFFFF !important;
  box-shadow: none !important;
}

/* 4. PAGINATION: ORANGE FILL + GRAY BORDER ON ACTIVE */
.pagination-container,
[id^="dv-pagination-"] {
  background: #FFFFFF !important;
  border-top: 1px solid #E5E7EB !important;
  padding: 8px 16px !important;
}

.pagination-controls .btn,
.pagination-page-btn {
  height: 28px !important;
  min-width: 28px !important;
  padding: 0 8px !important;
  border: 1px solid #D1D5DB !important;
  background: #FFFFFF !important;
  color: #374151 !important;
  border-radius: 6px !important;
  box-shadow: none !important;
  font-size: 12px !important;
}

.pagination-controls .btn:hover:not(:disabled),
.pagination-page-btn:hover:not(.is-active) {
  background: #F3F4F6 !important;
  border-color: #9CA3AF !important;
  color: #111827 !important;
}

.pagination-page-btn.is-active,
.pagination-page-btn.active {
  background: #FFF1E8 !important;
  border: 1px solid #D1D5DB !important;
  color: #FF6A00 !important;
  font-weight: 600 !important;
}

/* 5. TOPBAR & MOBILE RESPONSIVE (MAX-WIDTH: 768px) */
@media (max-width: 768px) {
  #mobileMenuBtn {
    display: flex !important;
  }

  .dv-status-cards-outer {
    padding: 8px 10px !important;
    overflow-x: hidden !important;
  }
  
  .dv-status-cards,
  .dv-kpi-cards-row {
    display: grid !important;
    grid-template-columns: repeat(2, 1fr) !important;
    gap: 6px !important;
    width: 100% !important;
    overflow-x: visible !important;
  }
  
  .dv-status-card,
  .dv-kpi-card {
    min-width: 0 !important;
    width: 100% !important;
    height: auto !important;
    min-height: 48px !important;
    padding: 6px 8px !important;
    border-radius: 6px !important;
  }

  .dv-search-header {
    height: auto !important;
    min-height: 44px !important;
    max-height: none !important;
    padding: 6px 10px !important;
    flex-wrap: wrap !important;
  }
}
`;

const masterCleanIdx = styleCss.indexOf('/* =========================================================================\n   MASTER PRODUCTION STYLES');
if (masterCleanIdx !== -1) {
  styleCss = styleCss.substring(0, masterCleanIdx) + masterProductionStyles;
} else {
  styleCss += '\n' + masterProductionStyles;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('2. Updated style.css with master production styles!');

// Validate app.js
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('3. Validated and saved app.js 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
