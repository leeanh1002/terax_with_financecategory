const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// 1. Guard renderFieldHTML
appJs = appJs.replace(
  /async function renderFieldHTML\(moduleKey, fieldOrig, record\) \{\s*let field = \{ \.\.\.fieldOrig \};/m,
  `async function renderFieldHTML(moduleKey, fieldOrig, record) {
  if (!fieldOrig || fieldOrig.section || !fieldOrig.key) return '';
  let field = { ...fieldOrig };`
);

// 2. Exact clean filtering for Request 3-Tab Wizard
const oldTabsLogic = `    const detailKeys = ['description', 'reason', 'comment', 'notes', 'file', 'attachment', 'procedure_file', 'files', 'attachments'];
    const tab1Fields = [];
    const tab2Fields = [];

    for (const field of mod.fields) {
      if (shouldHideFormField(moduleKey, field)) continue;
      if (isEdit) {
        const allowedEditFields = ['requester', 'company_id', 'request_type', 'description', 'sr_status'];
        if (field.key && !allowedEditFields.includes(field.key)) continue;
      }
      const k = (field.key || '').toLowerCase();
      const isDetailField = detailKeys.some(dk => k.includes(dk)) || (field.type === 'file') || (field.type === 'textarea');
      if (isDetailField && k !== 'request_type' && k !== 'sr_id' && k !== 'company_id') {
        tab2Fields.push(field);
      } else {
        tab1Fields.push(field);
      }
    }`;

const newTabsLogic = `    const tab2Keys = ['comment', 'file', 'attachment', 'procedure_file', 'files', 'attachments'];
    const tab1Fields = [];
    const tab2Fields = [];

    for (const field of mod.fields) {
      if (!field || field.section || !field.key) continue;
      if (shouldHideFormField(moduleKey, field)) continue;
      if (field.key === 'elements' && !isEdit) continue;
      if (isEdit) {
        const allowedEditFields = ['requester', 'company_id', 'request_type', 'description', 'sr_status', 'comment', 'file'];
        if (!allowedEditFields.includes(field.key)) continue;
      }
      if (tab2Keys.includes(field.key)) {
        tab2Fields.push(field);
      } else {
        tab1Fields.push(field);
      }
    }`;

appJs = appJs.replace(oldTabsLogic, newTabsLogic);

// Validate
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('Successfully validated and updated app.js!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
