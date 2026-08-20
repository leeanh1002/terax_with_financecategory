const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');
let i18nJs = fs.readFileSync('public/i18n.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. FIX i18n.js TO NEVER RETURN 'col.undefined' OR 'col.null'
// =========================================================================
i18nJs = i18nJs.replace(
  /function t\(key, fallback\) \{[\s\S]*?let result = key;/m,
  `function t(key, fallback) {
  if (!key || key === 'col.undefined' || key === 'col.null' || key === 'col.') return fallback || '';
  let result = key;`
);
fs.writeFileSync('public/i18n.js', i18nJs);
console.log('1. Updated i18n.js');

// =========================================================================
// 2. GUARD renderFieldHTML AGAINST SECTION MARKERS OR MISSING KEYS
// =========================================================================
appJs = appJs.replace(
  /async function renderFieldHTML\(moduleKey, fieldOrig, record\) \{\s*let field = \{ \.\.\.fieldOrig \};/m,
  `async function renderFieldHTML(moduleKey, fieldOrig, record) {
  if (!fieldOrig || fieldOrig.section || !fieldOrig.key) return '';
  let field = { ...fieldOrig };`
);

// =========================================================================
// 3. CLEAN TAB 1 AND TAB 2 FIELD LISTS FOR REQUEST FORM WIZARD
// =========================================================================
const cleanRequestTabsCode = `  } else if (useRequestSections) {
    // 3-Tab Request Wizard: 1. Request, 2. Request detail, 3. Assign task
    let isEdit = false;
    if (record && mod && mod.pk && record[mod.pk] !== undefined && record[mod.pk] !== null) {
      isEdit = true;
    }

    const tab1Keys = ['requester', 'company_id', 'request_type', 'approval_level', 'process_type_description', 'description', 'priority', 'sr_owner', 'policy_lead'];
    const tab2Keys = ['comment', 'file', 'attachment', 'procedure_file', 'files', 'attachments', 'elements'];
    
    const tab1Fields = [];
    const tab2Fields = [];

    for (const field of mod.fields) {
      if (!field || field.section || !field.key) continue;
      if (shouldHideFormField(moduleKey, field)) continue;
      if (isEdit) {
        const allowedEditFields = ['requester', 'company_id', 'request_type', 'description', 'sr_status', 'comment', 'file'];
        if (!allowedEditFields.includes(field.key)) continue;
      }
      if (tab2Keys.includes(field.key)) {
        tab2Fields.push(field);
      } else {
        tab1Fields.push(field);
      }
    }

    html += \`
      <div class="wizard-header" style="display:flex; border-bottom:1px solid #E5E7EB; margin-bottom:20px; gap:8px;">
        <button type="button" class="wizard-tab active" onclick="switchWizardTab('request')" style="padding:10px 16px; font-size:13px; font-weight:600; color:#111827; background:none; border:none; border-bottom:2px solid #FF6A00; cursor:pointer; font-family:'Inter',sans-serif;">
          1. Request
        </button>
        <button type="button" class="wizard-tab" onclick="switchWizardTab('detail')" style="padding:10px 16px; font-size:13px; font-weight:600; color:#6B7280; background:none; border:none; border-bottom:2px solid transparent; cursor:pointer; font-family:'Inter',sans-serif;">
          2. Request detail
        </button>
        <button type="button" class="wizard-tab" id="wizard-tab-assign" onclick="switchWizardTab('assign')" style="display:none; padding:10px 16px; font-size:13px; font-weight:600; color:#6B7280; background:none; border:none; border-bottom:2px solid transparent; cursor:pointer; font-family:'Inter',sans-serif;">
          3. Assign task
        </button>
      </div>

      <div id="wizard-request" class="wizard-content active" style="display:block;">
        <div class="form-grid">
    \`;

    for (const field of tab1Fields) {
      html += await renderFieldHTML(moduleKey, field, record);
    }

    html += \`
        </div>
      </div>

      <div id="wizard-detail" class="wizard-content" style="display:none;">
        <div class="form-grid">
    \`;

    for (const field of tab2Fields) {
      html += await renderFieldHTML(moduleKey, field, record);
    }

    html += \`
        </div>
      </div>

      <div id="wizard-assign" class="wizard-content" style="display:none;">
        <div id="embedded-assign-task-wizard-container"></div>
      </div>
    \`;
  }`;

appJs = appJs.replace(
  /\} else if \(useRequestSections\) \{[\s\S]*?<div id="embedded-assign-task-wizard-container"><\/div>\s*<\/div>\s*`/m,
  cleanRequestTabsCode
);

// =========================================================================
// 4. BUMP VERSION TO v=1006 IN INDEX.HTML
// =========================================================================
indexHtml = indexHtml.replace(/i18n\.js\?v=\d+/g, 'i18n.js?v=1006');
indexHtml = indexHtml.replace(/style\.css\?v=\d+/g, 'style.css?v=1006');
indexHtml = indexHtml.replace(/app\.js\?v=\d+/g, 'app.js?v=1006');
indexHtml = indexHtml.replace(/config\.js\?v=\d+/g, 'config.js?v=1006');
indexHtml = indexHtml.replace(/notifications\.js\?v=\d+/g, 'notifications.js?v=1006');
indexHtml = indexHtml.replace(/dashboard\.js\?v=\d+/g, 'dashboard.js?v=1006');
fs.writeFileSync('public/index.html', indexHtml);
console.log('2. Bumped index.html to v=1006');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('3. Successfully validated and updated app.js!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
