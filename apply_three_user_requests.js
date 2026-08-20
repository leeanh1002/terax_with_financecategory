const fs = require('fs');
const vm = require('vm');

let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// 1. PURGE ALL ORANGE BORDERS, FOCUSES, AND BUTTON HOVERS ACROSS STYLE.CSS
// =========================================================================
// Replace rgba(255, 120, 43...) and rgba(249, 115, 22...) in style.css
styleCss = styleCss.replace(/rgba\(255,\s*120,\s*43,\s*0\.[0-9]+\)/g, '#9CA3AF');
styleCss = styleCss.replace(/rgba\(249,\s*115,\s*22,\s*0\.[0-9]+\)/g, 'rgba(0, 0, 0, 0.06)');

// Clean up entire end of style.css with rock-solid, ultra-precise definitions
const masterCleanedEnd = `
/* =========================================================================
   MASTER PRODUCTION STYLES: SEARCH (2/3 HEIGHT), MOBILE 2x1 KPI GRID, 0 ORANGE BORDERS
   ========================================================================= */

/* 1. SEARCH HEADER: REDUCE TO 2/3 HEIGHT (38px Total Container, 28px Controls) */
.dv-search-header {
  height: 38px !important;
  min-height: 38px !important;
  max-height: 38px !important;
  padding: 4px 16px !important;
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

.dv-search-header .search-input,
.dv-search-header .form-input,
.search-input,
.form-input {
  height: 28px !important;
  line-height: 26px !important;
  padding: 0 10px 0 32px !important;
  font-size: 12.5px !important;
  border-radius: 6px !important;
  border: 1px solid #D1D5DB !important;
  box-sizing: border-box !important;
  background: #FFFFFF !important;
  color: #111827 !important;
}

/* Neutral focus on inputs - NO orange glow */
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

/* 2. ACTION BUTTONS: COMPACT 28px HEIGHT & ABSOLUTELY NO ORANGE BORDER */
.btn-outline,
.table-filter-sidebar-toggle,
.dashboard-filter-toggle,
.table-filter-toggle,
.btn-secondary {
  height: 28px !important;
  min-height: 28px !important;
  max-height: 28px !important;
  border-radius: 6px !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  padding: 0 10px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 4px !important;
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
.btn-outline:focus,
.btn-outline:active,
.table-filter-sidebar-toggle:hover,
.table-filter-sidebar-toggle:focus,
.table-filter-sidebar-toggle:active,
.dashboard-filter-toggle:hover,
.dashboard-filter-toggle:focus,
.dashboard-filter-toggle:active,
.dashboard-filter-toggle[aria-expanded="false"],
.dashboard-filter-toggle[aria-expanded="true"],
.btn-secondary:hover,
.btn-secondary:focus {
  background: #F3F4F6 !important;
  border-color: #9CA3AF !important;
  color: #111827 !important;
  box-shadow: none !important;
  outline: none !important;
}

/* 3. PRIMARY ACTION CTA (+ Add, Submit/Save): PURE ORANGE FILL ONLY */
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
  height: 28px !important;
  min-height: 28px !important;
  max-height: 28px !important;
  padding: 0 12px !important;
  font-size: 12px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 4px !important;
  cursor: pointer !important;
  transition: background 0.15s ease !important;
  box-sizing: border-box !important;
  box-shadow: none !important;
}

.btn-primary:hover:not(:disabled),
button.btn-primary:hover:not(:disabled),
.btn-custom-action:hover:not(:disabled),
button.btn-custom-action:hover:not(:disabled),
#form-modal-save:hover:not(:disabled),
.btn-save:hover:not(:disabled),
.btn-submit:hover:not(:disabled) {
  background: #EA580C !important;
  border-color: #EA580C !important;
  color: #FFFFFF !important;
  box-shadow: none !important;
}

/* 4. TOPBAR GREETING & BELL: CLEAN ZERO-BORDER STYLING */
#notificationBtn,
#notificationBtn.btn,
#topbar-greeting-wrapper,
#topbar-greeting-wrapper.btn {
  background: transparent !important;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
}

#notificationBtn:hover,
#notificationBtn:focus,
#notificationBtn:active {
  background: rgba(0, 0, 0, 0.05) !important;
  border: none !important;
  border-radius: 50% !important;
}

#topbar-greeting-wrapper:hover,
#topbar-greeting-wrapper:focus,
#topbar-greeting-wrapper:active {
  background: rgba(0, 0, 0, 0.05) !important;
  border: none !important;
  border-radius: 20px !important;
}

/* 5. USER SWITCHER DROPDOWN & LIST: 100% NEUTRAL GRAY */
#user-switcher-dropdown {
  background: #FFFFFF !important;
  border: 1px solid #E5E7EB !important;
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12) !important;
}

#user-switcher-list button {
  border: none !important;
  box-shadow: none !important;
  outline: none !important;
}

/* 6. KPI STATUS CARDS LAYOUT: DESKTOP & MOBILE 2x1 GRID */
#global-status-cards-container {
  padding: 0 !important;
  margin: 0 !important;
  width: 100% !important;
  background: #F8FAFC !important;
  border-bottom: 1px solid #E5E7EB !important;
  box-sizing: border-box !important;
}

.dv-status-cards-outer {
  padding: 8px 16px !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  width: 100% !important;
  background: transparent !important;
}

.dv-status-cards {
  display: flex !important;
  gap: 10px !important;
  width: 100% !important;
  margin: 0 !important;
  padding: 0 0 2px 0 !important;
  overflow-x: auto !important;
}

.dv-status-card,
.dv-kpi-card {
  min-width: 140px !important;
  height: 56px !important;
  padding: 8px 10px !important;
  box-sizing: border-box !important;
  border-radius: 8px !important;
}

/* MOBILE RESPONSIVE (MAX-WIDTH: 768px): 2x1 GRID FOR KPI CARDS */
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
    height: 38px !important;
    min-height: 38px !important;
    padding: 4px 10px !important;
  }
}
`;

const masterCleanIdx = styleCss.indexOf('/* =========================================================================\n   MASTER PRODUCTION STYLES');
if (masterCleanIdx !== -1) {
  styleCss = styleCss.substring(0, masterCleanIdx) + masterCleanEnd;
} else {
  const perfIdx = styleCss.indexOf('/* =========================================================================\n   PERFECT');
  if (perfIdx !== -1) {
    styleCss = styleCss.substring(0, perfIdx) + masterCleanedEnd;
  } else {
    styleCss += '\n' + masterCleanedEnd;
  }
}

fs.writeFileSync('public/style.css', styleCss);
console.log('1. Updated style.css with 2/3 search height, mobile 2x1 grid, and purged all orange borders!');

// =========================================================================
// 2. UPDATE app.js TO RENDER SEARCH HEADERS AT 28px HEIGHT
// =========================================================================
appJs = appJs.replace(/height:\s*36px\s*!important/g, 'height: 28px !important');
appJs = appJs.replace(/height:\s*56px\s*!important/g, 'height: 38px !important');
appJs = appJs.replace(/height:\s*36px;/g, 'height: 28px;');
appJs = appJs.replace(/min-height:\s*52px/g, 'min-height: 38px');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('2. Updated app.js search bar inline styles to 28px/38px & validated 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
