const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. FIX oldPathForCheck IN handleHashChange
// =========================================================================
const hashChangeFix = `  const [pathForCheck] = hash.split('&');
  const pkValCheck = pathForCheck.split('/')[1];

  let oldPathForCheck = oldHash ? oldHash.split('&')[0] : null;

  // TAB / PANE MANAGEMENT FOR INSTANT NAVIGATION
  if (oldHash && oldHash !== hash && oldPathForCheck !== pathForCheck) {
    const oldPane = document.getElementById('content');
    if (oldPane) {
      const scrollEl = oldPane.querySelector('.table-container') || oldPane.querySelector('.detail-scroll') || oldPane;
      oldPane.dataset.scrollTop = scrollEl ? scrollEl.scrollTop : 0;
      oldPane.id = 'pane-' + oldPathForCheck.replace(/[^a-zA-Z0-9_-]/g, '-');
      oldPane.style.display = 'none';
    }
  }

  let newPaneId = 'pane-' + pathForCheck.replace(/[^a-zA-Z0-9_-]/g, '-');
  let newPane = null;

  if (oldPathForCheck !== pathForCheck) {
    newPane = document.getElementById(newPaneId);
  }`;

appJs = appJs.replace(
  /const \[pathForCheck\] = hash\.split\('&'\);\s*const pkValCheck = pathForCheck\.split\('\/'\)\[1\];\s*\/\/ Tab preservation enabled: Panes remain open across navigation\s*let newPaneId = 'pane-' \+ pathForCheck\.replace\(\/\[\^a-zA-Z0-9_-\]\/g, '-'\);\s*let newPane = null;\s*if \(oldPathForCheck !== pathForCheck\) \{\s*newPane = document\.getElementById\(newPaneId\);\s*\}/m,
  hashChangeFix
);

// =========================================================================
// 2. DEFENSIVE GUARD IN renderTableView AGAINST UNDEFINED mod
// =========================================================================
appJs = appJs.replace(
  /async function renderTableView\(moduleKey, page = 1, skipFetch = false\) \{\s*if \(moduleKey === 'assigned_task'\) \{\s*await renderAssignedTaskKanbanView\('assigned_task', skipFetch\);\s*return;\s*\}\s*loadPersistedFilters\(moduleKey\);\s*const mod = MODULES\[moduleKey\];\s*const meta = getModuleMeta\(moduleKey\);/m,
  `async function renderTableView(moduleKey, page = 1, skipFetch = false) {
  if (moduleKey === 'assigned_task') {
    await renderAssignedTaskKanbanView('assigned_task', skipFetch);
    return;
  }
  if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
    await loadDashboardView(moduleKey);
    return;
  }
  loadPersistedFilters(moduleKey);
  const mod = MODULES[moduleKey];
  if (!mod || !mod.endpoint) {
    console.warn('Module definition or endpoint missing for:', moduleKey);
    return;
  }
  const meta = getModuleMeta(moduleKey);`
);

// Bump version in index.html to v=1004
indexHtml = indexHtml.replace(/style\.css\?v=\d+/g, 'style.css?v=1004');
indexHtml = indexHtml.replace(/app\.js\?v=\d+/g, 'app.js?v=1004');
indexHtml = indexHtml.replace(/config\.js\?v=\d+/g, 'config.js?v=1004');
indexHtml = indexHtml.replace(/notifications\.js\?v=\d+/g, 'notifications.js?v=1004');
indexHtml = indexHtml.replace(/dashboard\.js\?v=\d+/g, 'dashboard.js?v=1004');
fs.writeFileSync('public/index.html', indexHtml);
console.log('1. Bumped index.html to v=1004');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('2. Successfully validated and fixed app.js!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
