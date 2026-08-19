const fs = require('fs');
const vm = require('vm');

let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// 1. ELIMINATE ORANGE FROM ALL PAGINATION BUTTONS IN app.js
// =========================================================================
appJs = appJs.replace(
  /border:\s*1px\s*solid\s*\$\{isActive\s*\?\s*'#(FF6A00|F97316)'\s*:\s*'#E5E7EB'\}\s*!important;\s*border-radius:\s*6px\s*!important;\s*background:\s*\$\{isActive\s*\?\s*'#(FFF1E8|FFF7ED)'\s*:\s*'#FFFFFF'\}\s*!important;\s*color:\s*\$\{isActive\s*\?\s*'#(FF6A00|EA580C)'\s*:\s*'#374151'\}\s*!important;/g,
  `border: 1px solid \${isActive ? '#1E293B' : '#E5E7EB'} !important; border-radius: 6px !important; background: \${isActive ? '#1E293B' : '#FFFFFF'} !important; color: \${isActive ? '#FFFFFF' : '#374151'} !important;`
);

// =========================================================================
// 2. PERFECT PROPORTIONS FOR SEARCH HEADER & CHILD ELEMENTS (46px Container, 32px Elements)
// =========================================================================
// Update style.css master production section
const masterProductionSection = `
/* =========================================================================
   MASTER PRODUCTION STYLES: PROPORTIONAL SEARCH HEADER, CLEAN PAGINATION & ZERO ORANGE BORDERS
   ========================================================================= */

/* 1. SEARCH HEADER & PROPORTIONAL ELEMENTS (No Cramping, No Overflow) */
.dv-search-header {
  height: 46px !important;
  min-height: 46px !important;
  max-height: 46px !important;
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
  height: 32px !important;
  display: flex !important;
  align-items: center !important;
  position: relative !important;
}

.dv-search-header .search-input,
.dv-search-header .form-input,
.search-input,
.form-input {
  height: 32px !important;
  line-height: 30px !important;
  padding: 0 10px 0 34px !important;
  font-size: 12.5px !important;
  border-radius: 6px !important;
  border: 1px solid #D1D5DB !important;
  box-sizing: border-box !important;
  background: #FFFFFF !important;
  color: #111827 !important;
  outline: none !important;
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

/* 2. ACTION BUTTONS: PROPORTIONAL 32px HEIGHT & ZERO ORANGE BORDER */
.table-actions-wrapper {
  display: flex !important;
  gap: 8px !important;
  align-items: center !important;
  flex-shrink: 0 !important;
  height: 32px !important;
}

.btn-outline,
.table-filter-sidebar-toggle,
.dashboard-filter-toggle,
.table-filter-toggle,
.btn-secondary {
  height: 32px !important;
  min-height: 32px !important;
  max-height: 32px !important;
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

/* 3. PRIMARY ACTION CTA (+ Add, Submit/Save): CLEAN ORANGE FILL */
.btn-primary,
button.btn-primary,
.btn-custom-action,
button.btn-custom-action,
#form-modal-save,
.btn-save,
.btn-submit {
  background: #FF6A00 !important;
  border: 1px solid #FF6A00 !important;
  color: #FFFFFF !important;
  font-weight: 600 !important;
  border-radius: 6px !important;
  height: 32px !important;
  min-height: 32px !important;
  max-height: 32px !important;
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
#form-modal-save:hover:not(:disabled) {
  background: #EA580C !important;
  border-color: #EA580C !important;
  color: #FFFFFF !important;
  box-shadow: none !important;
}

/* 4. PAGINATION STYLING: ABSOLUTELY NO ORANGE BORDER */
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
  border: 1px solid #E5E7EB !important;
  background: #FFFFFF !important;
  color: #374151 !important;
  border-radius: 6px !important;
  box-shadow: none !important;
  font-size: 12px !important;
}

.pagination-controls .btn:hover:not(:disabled),
.pagination-page-btn:hover:not(.is-active) {
  background: #F3F4F6 !important;
  border-color: #D1D5DB !important;
  color: #111827 !important;
}

.pagination-page-btn.is-active,
.pagination-page-btn.active {
  background: #1E293B !important;
  border-color: #1E293B !important;
  color: #FFFFFF !important;
  font-weight: 600 !important;
}

/* 5. MOBILE RESPONSIVE (MAX-WIDTH: 768px): 2x1 GRID FOR KPI CARDS */
@media (max-width: 768px) {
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
    min-height: 42px !important;
    max-height: none !important;
    padding: 6px 10px !important;
    flex-wrap: wrap !important;
  }
}
`;

const masterCleanIdx = styleCss.indexOf('/* =========================================================================\n   MASTER PRODUCTION STYLES');
if (masterCleanIdx !== -1) {
  styleCss = styleCss.substring(0, masterCleanIdx) + masterProductionSection;
} else {
  styleCss += '\n' + masterProductionSection;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('1. Updated style.css with proportional search header, clean pagination, and 0 orange borders!');

// =========================================================================
// 3. APP.JS INLINE CLEANUPS
// =========================================================================
appJs = appJs.replace(/height:\s*28px\s*!important;\s*height:\s*38px\s*!important;/g, '');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('2. Validated and saved app.js 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
