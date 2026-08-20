const fs = require('fs');
const path = require('path');

const appJsPath = path.join(__dirname, 'public', 'app.js');
let appJs = fs.readFileSync(appJsPath, 'utf8');

const regex = /async function buildFormHTML\(moduleKey, record\) \{([\s\S]*?)return html;\r?\n\}/;

const wizardUI = `
  const hasAssignTask = mod.fields && mod.fields.some(f => f.key === 'elements' && f.options && f.options.includes('Assign task'));
  if (moduleKey === 'request' && !isEdit && hasAssignTask) {
      let wizardHtml = \`
      <div class="form-wizard-tabs" style="display:flex; border-bottom:1px solid #e5e7eb; margin-bottom:16px;">
          <button type="button" class="wizard-tab active" onclick="switchWizardTab('request')" style="flex:1; padding:10px; border:none; background:none; border-bottom:2px solid #6b7280; font-weight:600; cursor:pointer; font-size:13px; color:#111827;">1. Request</button>
          <button type="button" class="wizard-tab" onclick="switchWizardTab('detail')" style="flex:1; padding:10px; border:none; background:none; border-bottom:2px solid transparent; color:#6b7280; cursor:pointer; font-size:13px;">2. Request Detail</button>
          <button type="button" class="wizard-tab" onclick="switchWizardTab('assign')" style="flex:1; padding:10px; border:none; background:none; border-bottom:2px solid transparent; color:#6b7280; cursor:pointer; font-size:13px;">3. Assign Task</button>
      </div>
      
      <div id="wizard-request" class="wizard-content active">
          \${html}
      </div>
      <div id="wizard-detail" class="wizard-content" style="display:none;"><div style="padding: 16px; text-align: center; color: #6b7280; font-style: italic;">Request Detail feature will be updated in the next version.</div></div>
      <div id="wizard-assign" class="wizard-content" style="display:none;">
          <div id="embedded-assign-task-wizard-container"></div>
      </div>
      \`;
      return wizardHtml;
  }

  return html;
}`;

if (regex.test(appJs)) {
    appJs = appJs.replace(regex, (match, body) => {
        return `async function buildFormHTML(moduleKey, record) {${body}${wizardUI}`;
    });
    console.log("Successfully wrapped html in wizard!");
} else {
    console.log("Could not find buildFormHTML body.");
}

fs.writeFileSync(appJsPath, appJs, 'utf8');
