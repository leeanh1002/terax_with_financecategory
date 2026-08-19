const fs = require('fs');
const vm = require('vm');

let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. CLEAN UP ALL INLINE HEIGHTS IN app.js SEARCH HEADERS
// =========================================================================
// Replace inline search header markup in renderTableView & renderDashboardView
appJs = appJs.replace(
  /<div class="dv-search-header" style="[^"]*">/g,
  `<div class="dv-search-header">`
);

appJs = appJs.replace(
  /<input type="text" class="search-input form-input"[^>]*style="[^"]*"/g,
  `<input type="text" class="search-input form-input"`
);

appJs = appJs.replace(
  /<input type="text" id="dv-search-input-([^"]+)" class="form-input search-input"[^>]*style="[^"]*"/g,
  `<input type="text" id="dv-search-input-$1" class="form-input search-input"`
);

// =========================================================================
// 2. MASTER STRICT RULES IN style.css FOR 100% IDENTICAL 36px HEIGHTS
// =========================================================================
const exactHeightRules = `
/* =========================================================================
   EXACT HEIGHT HARMONIZATION (Container: 48px, ALL Children: 36px EXACT)
   ========================================================================= */
.dv-search-header,
#view-invoice .dv-search-header,
#view-my_request .dv-search-header {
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
  min-height: 36px !important;
  max-height: 36px !important;
  display: flex !important;
  align-items: center !important;
  position: relative !important;
  flex: 1 !important;
  min-width: 160px !important;
  margin: 0 !important;
  padding: 0 !important;
  box-sizing: border-box !important;
}

.dv-search-header .search-input,
.dv-search-header .form-input,
.dv-search-header input,
#view-invoice .search-input,
#view-my_request .search-input {
  height: 36px !important;
  min-height: 36px !important;
  max-height: 36px !important;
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
  margin: 0 !important;
}

.dv-search-header .table-actions-wrapper {
  display: flex !important;
  gap: 8px !important;
  align-items: center !important;
  flex-shrink: 0 !important;
  height: 36px !important;
  min-height: 36px !important;
  max-height: 36px !important;
  margin: 0 !important;
  padding: 0 !important;
  box-sizing: border-box !important;
}

.dv-search-header .table-actions-wrapper button,
.dv-search-header .table-actions-wrapper .btn,
.dv-search-header .btn-outline,
.dv-search-header .table-filter-sidebar-toggle,
.dv-search-header .dashboard-filter-toggle,
.dv-search-header .table-filter-toggle,
.dv-search-header .btn-secondary,
.dv-search-header .btn-sm {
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
  margin: 0 !important;
  line-height: 1 !important;
}

.dv-search-header .table-actions-wrapper button:hover,
.dv-search-header .btn-outline:hover,
.dv-search-header .table-filter-sidebar-toggle:hover,
.dv-search-header .dashboard-filter-toggle:hover,
.dv-search-header .btn-secondary:hover {
  background: #F3F4F6 !important;
  border-color: #9CA3AF !important;
  color: #111827 !important;
}

.dv-search-header .btn-primary,
.dv-search-header button.btn-primary,
.dv-search-header .btn-custom-action,
.dv-search-header button.btn-custom-action {
  height: 36px !important;
  min-height: 36px !important;
  max-height: 36px !important;
  background: #FF6A00 !important;
  border: 1px solid #D1D5DB !important;
  color: #FFFFFF !important;
  font-weight: 600 !important;
  border-radius: 6px !important;
  padding: 0 16px !important;
  font-size: 13px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  cursor: pointer !important;
  box-sizing: border-box !important;
  box-shadow: none !important;
  margin: 0 !important;
  line-height: 1 !important;
}

.dv-search-header .btn-primary:hover:not(:disabled),
.dv-search-header button.btn-primary:hover:not(:disabled),
.dv-search-header .btn-custom-action:hover:not(:disabled),
.dv-search-header button.btn-custom-action:hover:not(:disabled) {
  background: #EA580C !important;
  border-color: #9CA3AF !important;
  color: #FFFFFF !important;
}
`;

const endIdx = styleCss.indexOf('/* =========================================================================\n   EXACT HEIGHT HARMONIZATION');
if (endIdx !== -1) {
  styleCss = styleCss.substring(0, endIdx) + exactHeightRules;
} else {
  styleCss += '\n' + exactHeightRules;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('1. Updated style.css with exact 36px height harmonization!');

// Bump version in index.html to v=1002
indexHtml = indexHtml.replace(/style\.css\?v=\d+/g, 'style.css?v=1002');
indexHtml = indexHtml.replace(/app\.js\?v=\d+/g, 'app.js?v=1002');
indexHtml = indexHtml.replace(/config\.js\?v=\d+/g, 'config.js?v=1002');
indexHtml = indexHtml.replace(/notifications\.js\?v=\d+/g, 'notifications.js?v=1002');
indexHtml = indexHtml.replace(/dashboard\.js\?v=\d+/g, 'dashboard.js?v=1002');
fs.writeFileSync('public/index.html', indexHtml);
console.log('2. Bumped asset query versions in index.html to v=1002');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('3. Validated and saved app.js 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
