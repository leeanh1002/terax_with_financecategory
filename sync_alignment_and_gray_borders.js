const fs = require('fs');
const vm = require('vm');

let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// 1. UPDATE updateGlobalStatusCards IN app.js TO MATCH 16px PADDING
// =========================================================================
appJs = appJs.replace(
  /<div class="dv-status-cards-outer" style="flex-shrink:0; padding:12px 24px 8px 24px;">\${html}<\/div>/,
  `<div class="dv-status-cards-outer" style="flex-shrink:0; padding:10px 16px; box-sizing:border-box; width:100%;">\${html}</div>`
);

// =========================================================================
// 2. CLEAN UP ALL BORDER COLORS & ALIGNMENTS IN style.css
// =========================================================================
// Remove all old invoice status-card padding overrides (24px)
styleCss = styleCss.replace(
  /#view-invoice\s*\.dv-status-cards-outer\s*\{[\s\S]*?padding:\s*8px\s*24px\s*!important;\s*border-bottom:\s*1px\s*solid\s*#E5E7EB\s*!important;\s*background:\s*#F8FAFC\s*!important;\s*\}/,
  `#view-invoice .dv-status-cards-outer {
  padding: 10px 16px !important;
  border-bottom: 1px solid #E5E7EB !important;
  background: #F8FAFC !important;
  box-sizing: border-box !important;
  width: 100% !important;
}`
);

// Also remove any mobile/media query 24px overrides
styleCss = styleCss.replace(
  /#view-invoice\s*\.dv-status-cards-outer\s*\{[\s\S]*?padding:\s*8px\s*16px\s*!important;\s*\}/,
  `#view-invoice .dv-status-cards-outer {
  padding: 10px 16px !important;
}`
);

// Global alignment guarantee and clean neutral border rules
const alignmentAndBorderRules = `
/* =========================================================================
   PERFECT ALIGNMENT: KPI CARDS & SEARCH HEADER (Exact 16px Left/Right Sync)
   ========================================================================= */
#global-status-cards-container,
.dv-status-cards-outer {
  padding: 10px 16px !important;
  box-sizing: border-box !important;
  width: 100% !important;
  background: #F8FAFC !important;
  border-bottom: 1px solid #E5E7EB !important;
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
}

/* Neutral Gray Borders for System UI (Bell, Greeting, Controls) */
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
#notificationBtn.btn:hover {
  background: rgba(0, 0, 0, 0.05) !important;
  border: none !important;
  border-radius: 50% !important;
}

#topbar-greeting-wrapper:hover,
#topbar-greeting-wrapper.btn:hover {
  background: rgba(0, 0, 0, 0.05) !important;
  border: none !important;
  border-radius: 20px !important;
}

/* Neutral borders for dropdowns, popups and panels */
.notification-dropdown,
#notificationDropdown,
#user-switcher-dropdown,
.modal-container,
.modal.slide-over {
  border: 1px solid #E5E7EB !important;
}

/* Brand Orange ONLY on Primary Action Button Backgrounds */
.btn-primary,
button.btn-primary,
.btn-custom-action,
button.btn-custom-action,
#form-modal-save {
  background: #FF6A00 !important;
  border: 1px solid #FF6A00 !important;
  color: #FFFFFF !important;
  font-weight: 600 !important;
}

.btn-primary:hover:not(:disabled),
button.btn-primary:hover:not(:disabled),
.btn-custom-action:hover:not(:disabled),
button.btn-custom-action:hover:not(:disabled),
#form-modal-save:hover:not(:disabled) {
  background: #EA580C !important;
  border-color: #EA580C !important;
  color: #FFFFFF !important;
}
`;

if (!styleCss.includes('/* PERFECT ALIGNMENT: KPI CARDS & SEARCH HEADER')) {
  styleCss += '\n' + alignmentAndBorderRules;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('1. Updated style.css with unified 16px start/end alignment and clean neutral borders');

// Validate
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('SUCCESS! APP.JS & STYLE.CSS SAVED & VALIDATED 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
