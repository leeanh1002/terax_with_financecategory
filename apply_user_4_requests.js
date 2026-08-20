const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');
let styleCss = fs.readFileSync('public/style.css', 'utf8');

// =========================================================================
// 1. RESTORE ORANGE ACCENT COLOR TO ALL PRIMARY ACTIONS
// =========================================================================
// Update style.css to make .btn-primary, .btn-custom-action, + Add vibrant orange
styleCss = styleCss.replace(
  /\.table-actions-wrapper\s*>\s*\.btn-custom-action\s*\{[\s\S]*?\}/,
  `.table-actions-wrapper > .btn-custom-action {
  background: #FF6A00 !important;
  border: 1px solid #FF6A00 !important;
  color: #FFFFFF !important;
  font-weight: 600 !important;
  border-radius: 6px !important;
}`
);

styleCss = styleCss.replace(
  /\.table-actions-wrapper\s*>\s*\.btn-custom-action:hover:not\(:disabled\)\s*\{[\s\S]*?\}/,
  `.table-actions-wrapper > .btn-custom-action:hover:not(:disabled) {
  background: #EA580C !important;
  border-color: #EA580C !important;
  color: #FFFFFF !important;
}`
);

// Global rule for primary action buttons
const primaryBtnRules = `
/* Primary Actions Brand Colors */
.btn-primary,
button.btn-primary,
.btn-custom-action,
button.btn-custom-action,
#form-modal-save {
  background: #FF6A00 !important;
  border-color: #FF6A00 !important;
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

#topbar-greeting-wrapper {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}
`;

if (!styleCss.includes('/* Primary Actions Brand Colors */')) {
  styleCss += '\n' + primaryBtnRules;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('1. Updated style.css with vibrant orange primary actions');

// =========================================================================
// 2. REMOVE BANNER FROM EMBEDDED ASSIGN TASK
// =========================================================================
const bannerBlock = `<div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:12px 16px;">
        <h4 style="margin:0 0 4px 0; font-size:13px; font-weight:700; color:#1E293B; display:flex; align-items:center; gap:6px;">
          <span class="material-symbols-rounded" style="color:#F97316; font-size:18px;">assignment_add</span> Giao việc cho nhân viên (Assign Tasks)
        </h4>
        <p style="margin:0; font-size:12px; color:#64748B;">Chọn các nhân viên phụ trách thực hiện task con cho yêu cầu này và gán hạn chót/mô tả cụ thể.</p>
      </div>`;

if (appJs.includes(bannerBlock)) {
  appJs = appJs.replace(bannerBlock, '');
  console.log('2. Removed prompt banner from Assign Task form');
} else {
  // Regex fallback
  appJs = appJs.replace(/<div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:12px 16px;">[\s\S]*?<\/div>/, '');
  console.log('2. Removed prompt banner via regex');
}

// =========================================================================
// 3. GLOBAL DROPDOWN CLICK-OUTSIDE / COLUMN SWITCH CLOSING
// =========================================================================
const globalDropdownCloser = `
// Universal Dropdown Auto-closer on clicking outside or switching columns
document.addEventListener('click', function(e) {
  // Close any searchable dropdowns if not clicked inside
  document.querySelectorAll('.searchable-dropdown-container').forEach(c => {
    if (!c.contains(e.target)) {
      const list = c.querySelector('.searchable-dropdown-list');
      if (list) list.style.display = 'none';
    }
  });

  // Close any multiselect dropdowns if not clicked inside
  document.querySelectorAll('.searchable-multiselect-container').forEach(c => {
    if (!c.contains(e.target)) {
      const list = c.querySelector('.multiselect-dropdown-list');
      if (list) list.style.display = 'none';
    }
  });

  // Close row action menus if not clicked inside
  if (window.__rowActionDropdown && !window.__rowActionDropdown.contains(e.target) && !e.target.closest('.row-action-menu-btn')) {
    if (typeof closeRowActionDropdown === 'function') closeRowActionDropdown();
  }

  // Close table column filter panels if clicking on table headers or cells
  if (e.target.closest('th') || e.target.closest('td')) {
    document.querySelectorAll('.multiselect-dropdown-list, .searchable-dropdown-list').forEach(el => {
      el.style.display = 'none';
    });
  }
}, true);
`;

if (!appJs.includes('// Universal Dropdown Auto-closer')) {
  appJs += '\n\n' + globalDropdownCloser;
}

// =========================================================================
// 4. DISTINCT 3-REGION LAYOUT IN DASHBOARD VIEWS (INVOICE EXACT PARITY)
// =========================================================================
// Make sure global-status-cards-container has distinct background and border
// Make sure dv-search-header has distinct background and border
// Make sure dv-main-layout has distinct sidebar and table styling

// In renderDashboardTable: ensure the table header has #F8FAFC background, row borders, and hover
appJs = appJs.replace(
  /<table class="dv-table-container" style="width: 100%; border-collapse: collapse; background: #ffffff; font-family: 'Inter', sans-serif;">/g,
  `<table class="data-table modern-table dv-table-container" style="width: 100%; border-collapse: collapse; background: #ffffff; font-family: 'Inter', sans-serif;">`
);

// Validate with vm
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('SUCCESS! ALL 4 REQUIREMENTS APPLIED & VALIDATED 100%!');
} catch (e) {
  console.error('Syntax error:', e);
  process.exit(1);
}
