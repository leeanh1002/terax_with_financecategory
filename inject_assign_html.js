const fs = require('fs');
const path = require('path');

const appJsPath = path.join(__dirname, 'public', 'app.js');
let appJs = fs.readFileSync(appJsPath, 'utf8');

const targetStr = '<div id="embedded-assign-task-wizard-container"></div>';

const replacementHTML = `<div id="embedded-assign-task-wizard-container">
    <div class="atm-body" style="padding:16px; flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:20px;">
        <div style="display:flex; flex-direction:column; gap:8px;">
        <label style="font-size:13px; font-weight:600; color:var(--text-primary);">Assign To Employees</label>
        <div class="atm-multiselect" style="position:relative; width:100%; font-family:'Inter',sans-serif;">
            <div class="multiselect-trigger" tabindex="0" style="min-height:42px; border:1px solid #d1d5db; border-radius:6px; padding:6px 12px; display:flex; flex-wrap:wrap; gap:6px; align-items:center; background:#F9FAFB; cursor:text; transition:all 0.2s;">
            <div class="selected-pills" style="display:flex; flex-wrap:wrap; gap:6px;"></div>
            <input type="text" class="multiselect-search-input" placeholder="Search and select employees..." style="border: none; outline: none; background: transparent; flex: 1; min-width: 120px; font-size: 13px; padding: 0; margin: 0; height: 28px; color: var(--text-primary); font-family: inherit;" autocomplete="off" />
            </div>
            <div class="multiselect-dropdown-list" style="display:none; position:absolute; top:calc(100% + 4px); left:0; right:0; max-height:200px; overflow-y:auto; background:#FFF; border:1px solid #E5E7EB; border-radius:8px; box-shadow:0 10px 15px -3px rgba(0,0,0,0.1); z-index:1000; padding:4px;"></div>
        </div>
        </div>
        <div id="atm-assignees-container" style="display:flex; flex-direction:column; gap:16px;"></div>
    </div>
</div>`;

appJs = appJs.replace(targetStr, replacementHTML);

fs.writeFileSync(appJsPath, appJs, 'utf8');
console.log('Successfully injected assign HTML');
