const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// Standardize line 2639 (Automation view)
appJs = appJs.replace(
  /<div class="dv-search-header" style="padding: 10px 16px;display:flex;gap:12px;align-items:center;border-bottom:1px solid #E5E7EB;background:#FFFFFF;height:72px;flex-shrink:0;">[\s\S]*?<div style="position:relative;flex:1;height:48px;">[\s\S]*?<input id="automation-search"[\s\S]*?\/>\s*<\/div>/,
  `<div class="dv-search-header" style="padding: 10px 16px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #E5E7EB; background: #FFFFFF; flex-shrink: 0; box-sizing: border-box;">
        <div style="position: relative; flex: 1; min-width: 200px; display: flex; align-items: center;">
          <span class="material-symbols-rounded" style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 18px; color: #9CA3AF; pointer-events: none;">search</span>
          <input id="automation-search" type="text" class="search-input form-input" placeholder="Search automation..." oninput="filterAutomationRows()" style="width: 100%; height: 36px; padding: 0 14px 0 38px; border: 1px solid #D1D5DB; border-radius: 6px; font-size: 13px; font-family: 'Inter', sans-serif; color: #111827; background: #FFFFFF; box-sizing: border-box; outline: none;" />
        </div>`
);

// Standardize line 5374 (renderTableView isSidebarModule - Invoice, Payment, Contract, Request, etc.)
appJs = appJs.replace(
  /<div class="dv-search-header" style="padding: 10px 16px; display:flex; gap:12px; align-items:center; border-bottom:1px solid #E5E7EB; background:#ffffff; flex-shrink:0; height:72px;">[\s\S]*?<div style="position:relative; flex:1; min-width:200px; height:48px;">[\s\S]*?<input type="text" class="search-input form-input"[\s\S]*?\/>\s*<\/div>/,
  `<div class="dv-search-header" style="padding: 10px 16px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #E5E7EB; background: #FFFFFF; flex-shrink: 0; box-sizing: border-box;">
      <div style="position: relative; flex: 1; min-width: 200px; display: flex; align-items: center;">
        <span class="material-symbols-rounded" style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 18px; color: #9CA3AF; pointer-events: none;">search</span>
        <input type="text" class="search-input form-input" placeholder="\${t('table.search_placeholder', 'Search')} \${meta.title}..." value="\${escapeHTML(currentSearch)}" oninput="filterTable('\${moduleKey}', this.value)" style="width: 100%; height: 36px; padding: 0 14px 0 38px; border: 1px solid #D1D5DB; border-radius: 6px; font-size: 13px; font-family: 'Inter', sans-serif; color: #111827; background: #FFFFFF; box-sizing: border-box; outline: none;" />
      </div>`
);

// Standardize line 20196 (renderAssignedTaskKanbanView - Kanban My Task)
appJs = appJs.replace(
  /<div class="dv-search-header" style="padding:10px 16px; display:flex; gap:12px; align-items:center; border-bottom:1px solid #E5E7EB; background:#FFFFFF; flex-shrink:0;">[\s\S]*?<div style="position:relative; flex:1; min-width:200px;">[\s\S]*?<input type="text" id="kanban-search-input"[\s\S]*?\/>\s*<\/div>/,
  `<div class="dv-search-header" style="padding: 10px 16px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #E5E7EB; background: #FFFFFF; flex-shrink: 0; box-sizing: border-box;">
        <div style="position: relative; flex: 1; min-width: 200px; display: flex; align-items: center;">
          <span class="material-symbols-rounded" style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 18px; color: #9CA3AF; pointer-events: none;">search</span>
          <input type="text" id="kanban-search-input" class="form-input search-input" placeholder="Search tasks by title, request, deadline..." oninput="handleKanbanSearch(this.value)" style="width: 100%; height: 36px; padding: 0 14px 0 38px; border: 1px solid #D1D5DB; border-radius: 6px; font-size: 13px; font-family: 'Inter', sans-serif; color: #111827; background: #FFFFFF; box-sizing: border-box; outline: none;" />
        </div>`
);

// Validate
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('UNIFIED ALL SEARCH HEADERS ACROSS ALL VIEWS!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
