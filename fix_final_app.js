const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// Replace the seat widget block in renderTableView
const startIdx = appJs.indexOf("let seatWidgetHTML = '';\n  if (moduleKey === 'employee') {");
const endIdx = appJs.indexOf("if (moduleKey === 'finance_logs') {", startIdx);

if (startIdx !== -1 && endIdx !== -1) {
  const before = appJs.substring(0, startIdx);
  const after = appJs.substring(endIdx);
  appJs = before + "let seatWidgetHTML = '';\n\n  " + after;
  console.log('Successfully removed seat widget block!');
} else {
  console.warn('Could not find seat widget indices:', startIdx, endIdx);
}

// Remove \${seatWidgetHTML} from the template
appJs = appJs.replace(/\$\{seatWidgetHTML\}/g, '');

// Also ensure loadModule calls renderAssignedTaskKanbanView
appJs = appJs.replace(
  /const savedPage = moduleStates\[moduleKey\] \? moduleStates\[moduleKey\]\.page : 1;\s*await renderTableView\(moduleKey, savedPage, skipFetch\);/,
  `if (moduleKey === 'assigned_task') {
      await renderAssignedTaskKanbanView(moduleKey, skipFetch);
    } else {
      const savedPage = moduleStates[moduleKey] ? moduleStates[moduleKey].page : 1;
      await renderTableView(moduleKey, savedPage, skipFetch);
    }`
);

// Validate
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('VALIDATED & SAVED!');
} catch(e) {
  console.error('Validation failed:', e);
  process.exit(1);
}
