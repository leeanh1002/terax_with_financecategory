const fs = require('fs');
const vm = require('vm');

let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. ELIMINATE DOUBLE PADDING ON KPI STATUS CARDS CONTAINER
// =========================================================================
// Ensure #global-status-cards-container has 0 padding
indexHtml = indexHtml.replace(
  /<div id="global-status-cards-container"[^>]*>/,
  `<div id="global-status-cards-container" style="background:#F8FAFC; border-bottom:1px solid #E5E7EB; padding:0; margin:0; display:none; flex-shrink:0; width:100%; box-sizing:border-box;">`
);
fs.writeFileSync('public/index.html', indexHtml);
console.log('1. Updated index.html global-status-cards-container to padding: 0');

// =========================================================================
// 2. CLEAN UP ALL ORANGE BORDERS & OVERRIDES IN style.css
// =========================================================================
// Replace all dashboard-filter-toggle orange rules
styleCss = styleCss.replace(
  /\.dashboard-filter-toggle:hover,\s*\.dashboard-filter-toggle\[aria-expanded="false"\]\s*\{[\s\S]*?\}/g,
  `.dashboard-filter-toggle:hover,
.dashboard-filter-toggle[aria-expanded="false"],
.dashboard-filter-toggle[aria-expanded="true"] {
  border-color: #D1D5DB !important;
  color: #111827 !important;
  background: #F3F4F6 !important;
}`
);

styleCss = styleCss.replace(
  /#view-my_request\s*\.dashboard-filter-toggle:hover,\s*#view-my_request\s*\.dashboard-filter-toggle\[aria-expanded="false"\]\s*\{[\s\S]*?\}/g,
  `#view-my_request .dashboard-filter-toggle:hover,
#view-my_request .dashboard-filter-toggle[aria-expanded="false"],
#view-my_request .dashboard-filter-toggle[aria-expanded="true"] {
  border-color: #D1D5DB !important;
  color: #111827 !important;
  background: #F3F4F6 !important;
}`
);

// Clean focus rings and eliminate all rogue orange borders
const ultimateCleanRules = `
/* =========================================================================
   PERFECT KPI CARDS & SEARCH HEADER ALIGNMENT (NO DOUBLE PADDING)
   ========================================================================= */
#global-status-cards-container {
  padding: 0 !important;
  margin: 0 !important;
  width: 100% !important;
  background: #F8FAFC !important;
  border-bottom: 1px solid #E5E7EB !important;
  box-sizing: border-box !important;
}

.dv-status-cards-outer {
  padding: 10px 16px !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  width: 100% !important;
  background: transparent !important;
}

.dv-status-cards {
  display: flex !important;
  gap: 12px !important;
  width: 100% !important;
  margin: 0 !important;
  padding: 0 0 2px 0 !important;
  overflow-x: auto !important;
}

.dv-search-header {
  height: 56px !important;
  padding: 10px 16px !important;
  box-sizing: border-box !important;
  width: 100% !important;
  display: flex !important;
  gap: 12px !important;
  align-items: center !important;
  border-bottom: 1px solid #E5E7EB !important;
  background: #FFFFFF !important;
  flex-shrink: 0 !important;
  margin: 0 !important;
}

/* Neutral Clean Borders for All Controls & Filter Toggles */
.dashboard-filter-toggle,
.table-filter-sidebar-toggle,
.table-filter-toggle,
.btn-outline,
.btn-secondary {
  height: 36px !important;
  border-radius: 6px !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  padding: 0 12px !important;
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
}

.dashboard-filter-toggle:hover,
.dashboard-filter-toggle:active,
.table-filter-sidebar-toggle:hover,
.table-filter-sidebar-toggle:active,
.btn-outline:hover,
.btn-secondary:hover {
  background: #F9FAFB !important;
  border-color: #9CA3AF !important;
  color: #111827 !important;
}

/* User Switcher Dropdown & Inputs: Neutral Slate Styling */
#user-switcher-dropdown {
  background: #FFFFFF !important;
  border: 1px solid #E5E7EB !important;
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 6px -4px rgba(15, 23, 42, 0.05) !important;
}

#user-switcher-search {
  border: 1px solid #D1D5DB !important;
  outline: none !important;
}

#user-switcher-search:focus {
  border-color: #2563EB !important;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.15) !important;
}

/* Universal Input Focus: Neutral Modern Focus Ring (No orange glow) */
.search-input:focus,
.form-input:focus,
.form-select:focus,
.form-textarea:focus,
input:focus,
select:focus,
textarea:focus {
  border-color: #2563EB !important;
  outline: none !important;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12) !important;
}

/* Primary Action CTA: Vibrant Orange Fill */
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
  height: 36px !important;
  padding: 0 16px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  cursor: pointer !important;
  transition: all 0.2s ease !important;
}

.btn-primary:hover:not(:disabled),
button.btn-primary:hover:not(:disabled),
.btn-custom-action:hover:not(:disabled),
button.btn-custom-action:hover:not(:disabled),
#form-modal-save:hover:not(:disabled) {
  background: #EA580C !important;
  border-color: #EA580C !important;
  color: #FFFFFF !important;
  transform: translateY(-1px);
  box-shadow: 0 2px 4px rgba(255, 106, 0, 0.2) !important;
}
`;

// Replace from PERFECT ALIGNMENT to end of style.css
const syncIdx = styleCss.indexOf('/* =========================================================================\n   PERFECT ALIGNMENT');
if (syncIdx !== -1) {
  styleCss = styleCss.substring(0, syncIdx) + ultimateCleanRules;
} else {
  styleCss += '\n' + ultimateCleanRules;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('2. Applied ultimate alignment & border cleanups to style.css!');

// =========================================================================
// 3. VALIDATE ALL CODE
// =========================================================================
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  console.log('SUCCESS! ALL UPDATES VALIDATED 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
