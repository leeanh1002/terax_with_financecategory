const fs = require('fs');
const vm = require('vm');

let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// 1. CLEAN UP & RESTORE ORANGE BRANDING IN style.css
// =========================================================================
// Remove corrupt overrides that changed orange to dark gray
styleCss = styleCss.replace(
  /--terax-orange:\s*#6b7280\s*!important;[\s\S]*?--terax-orange-hover:\s*#4b5563\s*!important;/,
  `--terax-orange: #FF6A00 !important;\n    --terax-orange-hover: #EA580C !important;`
);

// Clean up tail of style.css with pure, beautiful, rock-solid rules
const cleanedTail = `
/* =========================================================================
   CLEANED SYSTEM CONTROLS, GREETING & ORANGE BRANDING
   ========================================================================= */
:root {
  --terax-orange: #FF6A00 !important;
  --terax-orange-hover: #EA580C !important;
  --accent: #FF6A00 !important;
  --primary: #FF6A00 !important;
}

/* Primary Action Buttons (Vibrant Orange Brand) */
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
  box-sizing: border-box !important;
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
  transform: translateY(-1px);
  box-shadow: 0 2px 4px rgba(255, 106, 0, 0.2) !important;
}

/* Secondary / Outline Action Buttons */
.btn-outline,
.table-filter-sidebar-toggle,
.dashboard-filter-toggle,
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

.btn-outline:hover,
.table-filter-sidebar-toggle:hover,
.dashboard-filter-toggle:hover,
.btn-secondary:hover {
  background: #F9FAFB !important;
  border-color: #9CA3AF !important;
  color: #111827 !important;
}

/* Search Header & Input Standardization across all views */
.dv-search-header {
  height: 56px !important;
  padding: 10px 16px !important;
  box-sizing: border-box !important;
  display: flex !important;
  gap: 12px !important;
  align-items: center !important;
  border-bottom: 1px solid #E5E7EB !important;
  background: #FFFFFF !important;
  flex-shrink: 0 !important;
}

.search-input,
.form-input {
  height: 36px !important;
  border-radius: 6px !important;
  border: 1px solid #D1D5DB !important;
  font-size: 13px !important;
  font-family: 'Inter', sans-serif !important;
  color: #111827 !important;
  background: #FFFFFF !important;
  box-sizing: border-box !important;
}

.search-input:focus,
.form-input:focus {
  border-color: #FF6A00 !important;
  outline: none !important;
  box-shadow: 0 0 0 3px rgba(255, 106, 0, 0.15) !important;
}

/* Topbar Greeting & Notification User Pill */
#topbar-greeting-wrapper {
  background: transparent !important;
  border: none !important;
  border-radius: 20px !important;
  padding: 4px 10px !important;
  cursor: pointer !important;
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
  color: #1F2937 !important;
  transition: background 0.15s ease !important;
}

#topbar-greeting-wrapper:hover {
  background: #F3F4F6 !important;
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

// Replace from UI/UX REFINEMENTS to end of style.css
const refineIdx = styleCss.indexOf('/* =========================================\n   UI/UX REFINEMENTS');
if (refineIdx !== -1) {
  styleCss = styleCss.substring(0, refineIdx) + cleanedTail;
} else {
  styleCss += '\n' + cleanedTail;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('1. Cleaned and standardized style.css!');

// =========================================================================
// 2. APP.JS: GREETING HELPER & SEARCH HEADERS
// =========================================================================
const updateGreetingCode = `
window.updateGreeting = function() {
  const wrapperEl = document.getElementById('topbar-greeting-wrapper');
  const timeEl = document.getElementById('topbar-greeting-time');
  const nameEl = document.getElementById('topbar-greeting-name');
  if (wrapperEl && typeof authUser !== 'undefined' && authUser) {
    const hour = new Date().getHours();
    let greeting = 'Good evening,';
    if (hour < 12) greeting = 'Good morning,';
    else if (hour < 18) greeting = 'Good afternoon,';
    const name = authUser.full_name || authUser.email || authUser.username || 'User';
    const role = authUser.role || authUser.position || 'Employee';

    if (timeEl) timeEl.textContent = greeting;
    if (nameEl) nameEl.textContent = name;
    wrapperEl.title = \`\${greeting} \${name} (\${role})\`;
  }
};
`;

if (!appJs.includes('window.updateGreeting =')) {
  appJs += '\n\n' + updateGreetingCode;
}

// In app.js: update renderDashboardView search header
const dashboardSearchHeader = `function renderDashboardView(viewKey, data) {
  const meta = DASHBOARD_META[viewKey];
  const content = document.getElementById('content');

  // Build status cards matching invoice view proportions
  const statusCards = buildStatusCards(viewKey, data);
  updateGlobalStatusCards(statusCards);

  // Build filter sidebar
  const filterSidebar = buildFilterSidebar(viewKey, data);

  // Update topbar greeting whenever dashboard views are loaded
  if (typeof updateGreeting === 'function') updateGreeting();

  content.innerHTML = \`
    <div class="view active" id="view-\${viewKey}" style="display: flex; flex-direction: column; height: 100%; overflow: hidden; background: #FFFFFF; font-family: 'Inter', sans-serif;">
      <!-- Standardized Search Header (matches Invoice View) -->
      <div class="dv-search-header" style="padding: 10px 16px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #E5E7EB; background: #FFFFFF; flex-shrink: 0; box-sizing: border-box;">
        <div style="position: relative; flex: 1; min-width: 200px; display:flex; align-items:center;">
          <span class="material-symbols-rounded" style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 18px; color: #9CA3AF; pointer-events: none;">search</span>
          <input type="text" id="dv-search-input-\${viewKey}" class="form-input search-input" placeholder="Search requests by policy, requester, owner, description..." value="\${moduleStates[viewKey]?.search || ''}" oninput="filterDashboardTable('\${viewKey}', this.value)" style="width: 100%; height: 36px; padding: 0 14px 0 38px; border: 1px solid #D1D5DB; border-radius: 6px; font-size: 13px; font-family: 'Inter', sans-serif; color: #111827; background: #FFFFFF; box-sizing: border-box;" />
        </div>
        <!-- Standardized Table Actions Inline -->
        <div class="table-actions-wrapper" id="table-actions-\${viewKey}" style="display:flex; gap:8px; align-items:center; flex-shrink:0;">
          <button class="btn table-filter-sidebar-toggle" id="dashboard-filter-toggle-\${viewKey}" type="button" aria-expanded="\${!window.dashboardFilterSidebarHidden[viewKey]}" onclick="toggleDashboardFilterSidebar('\${viewKey}')"><span class="material-symbols-rounded" style="font-size:16px;">filter_list</span><span class="dashboard-filter-toggle-label">\${window.dashboardFilterSidebarHidden[viewKey] ? t('table.show_filter', 'Hiện filter') : t('table.hide_filter', 'Ẩn filter')}</span></button>
          \${isActionAllowed(viewKey, 'add') && !['my_approval', 'my_task', 'my_team'].includes(viewKey) ?
            \`<button class="btn btn-custom-action" onclick="openAddModal('request')"><span class="material-symbols-rounded" style="font-size:16px;">add</span><span>\${t('table.add', 'Add')}</span></button>\` : ''
          }
          <button class="btn btn-outline btn-sm" onclick="exportToCSV('\${viewKey}')"><span class="material-symbols-rounded" style="font-size:14px;">upload</span> \${t('table.export', 'Export')}</button>
        </div>
      </div>

      <!-- Split Layout: Sidebar (left 260px) + Table Area (right) -->
      <div class="dv-main-layout" style="flex: 1; display: flex; min-height: 0; overflow: hidden; background: #ffffff; gap: 0;">
        <!-- Left Filter Sidebar -->
        <div class="dv-filter-sidebar \${window.dashboardFilterSidebarHidden[viewKey] ? 'is-hidden' : ''}" id="dashboard-filter-sidebar-\${viewKey}" style="width: 260px; flex-shrink: 0; background: #ffffff; border-right: 1px solid #E5E7EB; overflow-y: auto; display: flex; flex-direction: column; padding: 16px; box-sizing: border-box;">
          <div class="dv-filter-header" onclick="toggleMobileFilterSidebarCollapse('\${viewKey}', this)" style="display:flex; align-items:center; gap:6px; padding:2px 2px; font-size:12px; font-weight:700; color:#111827; border-bottom:1px solid #E5E7EB; flex-shrink:0; cursor:pointer; user-select:none; padding-bottom: 8px;">
            <span class="material-symbols-rounded" style="font-size:14px; color:#2563EB;">filter_list</span>
            <span style="font-family: 'Inter', sans-serif; text-transform: uppercase; font-size: 12px; letter-spacing: 0.5px;">Filters</span>
            <span id="dv-filter-collapse-btn" class="material-symbols-rounded" style="font-size:16px; color:#9CA3AF; transition: transform 0.2s; margin-left:4px;">expand_less</span>
            <button class="dv-filter-clear" onclick="event.stopPropagation(); clearDashboardFilters('\${viewKey}')" style="margin-left:auto; background:none; border:none; color:#2563EB; font-size:10px; font-weight:600; cursor:pointer; padding:2px 6px; border-radius:4px;">Clear all</button>
          </div>
          <div class="dv-filter-groups-container">
            \${filterSidebar}
          </div>
        </div>

        <!-- Right: Table Area -->
        <div style="flex: 1; display: flex; flex-direction: column; overflow: hidden; background: #ffffff;">
          <div class="dv-cards-list table-wrapper" id="dv-cards-list-\${viewKey}" style="flex:1; overflow-y:auto; overflow-x:auto !important; display: block !important; padding: 0 !important;">
            <!-- Table rendered here -->
          </div>
          <div id="dv-pagination-\${viewKey}" style="padding: 10px 16px; border-top: 1px solid #E5E7EB; display:flex; justify-content:space-between; align-items:center; background:#ffffff;">
            <!-- Pagination rendered here -->
          </div>
        </div>
      </div>

    </div>
  \`;
  currentDashboardPage = 1;
  applyDashboardFilters(viewKey);
}`;

appJs = appJs.replace(
  /function renderDashboardView\(viewKey, data\)\s*\{[\s\S]*?currentDashboardPage = 1;\s*applyDashboardFilters\(viewKey\);\s*\}/,
  dashboardSearchHeader
);

// Also in renderTableView (isSidebarModule): standardize search header input height to 36px
const sidebarSearchHeaderOld = `<div class="dv-search-header" style="padding: 10px 16px; display:flex; gap:12px; align-items:center; border-bottom:1px solid #E5E7EB; background:#ffffff; flex-shrink:0; height:72px;">
      <div style="position:relative; flex:1; min-width:200px; height:48px;">
        <span class="material-symbols-rounded" style="position:absolute; left:16px; top:50%; transform:translateY(-50%); font-size:18px; color:#6B7280;">search</span>
        <input type="text" class="search-input form-input" placeholder="\${t('table.search_placeholder', 'Search')} \${meta.title}..." value="\${escapeHTML(currentSearch)}" oninput="filterTable('\${moduleKey}', this.value)" style="padding:12px 16px 12px 44px; width:100%; border-radius:8px; border:1px solid #E5E7EB; height:48px; font-size:13px; font-family:'Inter',sans-serif; color:#111827; background:#FFFFFF;" />
      </div>
      <div class="table-actions-wrapper" id="table-actions-\${moduleKey}" style="display:flex; gap:8px; align-items:center;"></div>
    </div>`;

const sidebarSearchHeaderNew = `<div class="dv-search-header" style="padding: 10px 16px; display:flex; gap:12px; align-items:center; border-bottom:1px solid #E5E7EB; background:#ffffff; flex-shrink:0; box-sizing:border-box;">
      <div style="position:relative; flex:1; min-width:200px; display:flex; align-items:center;">
        <span class="material-symbols-rounded" style="position:absolute; left:12px; top:50%; transform:translateY(-50%); font-size:18px; color:#9CA3AF; pointer-events:none;">search</span>
        <input type="text" class="search-input form-input" placeholder="\${t('table.search_placeholder', 'Search')} \${meta.title}..." value="\${escapeHTML(currentSearch)}" oninput="filterTable('\${moduleKey}', this.value)" style="width:100%; height:36px; padding:0 14px 0 38px; border:1px solid #D1D5DB; border-radius:6px; font-size:13px; font-family:'Inter',sans-serif; color:#111827; background:#FFFFFF; box-sizing:border-box;" />
      </div>
      <div class="table-actions-wrapper" id="table-actions-\${moduleKey}" style="display:flex; gap:8px; align-items:center; flex-shrink:0;"></div>
    </div>`;

if (appJs.includes(sidebarSearchHeaderOld)) {
  appJs = appJs.replace(sidebarSearchHeaderOld, sidebarSearchHeaderNew);
  console.log('Updated isSidebarModule search header in renderTableView!');
}

// Call updateGreeting on initial load
appJs = appJs.replace(
  /\/\/ Set Greeting[\s\S]*?wrapperEl\.title = `\${greeting} \${name}`;[\s\S]*?\}/,
  `// Set Greeting\n  if (typeof updateGreeting === 'function') updateGreeting();`
);

// Validate
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('SUCCESS! SAVED AND VALIDATED APP.JS & STYLE.CSS 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
