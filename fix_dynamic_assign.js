const fs = require('fs');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// Update Wizard HTML to give IDs to the tabs and hide Assign Task by default
appJs = appJs.replace(
  /<button type="button" class="wizard-tab" onclick="switchWizardTab\('assign'\)" style="flex:1; padding:10px; border:none; background:none; border-bottom:2px solid transparent; color:#6b7280; cursor:pointer; font-size:13px;">3\. Assign Task<\/button>/g,
  `<button type="button" id="wizard-tab-assign" class="wizard-tab" onclick="switchWizardTab('assign')" style="display:none; flex:1; padding:10px; border:none; background:none; border-bottom:2px solid transparent; color:#6b7280; cursor:pointer; font-size:13px;">3. Assign Task</button>`
);

// Now update handleRequestTypeChange to toggle the Assign Task tab
const reqChangeRegex = /window\.handleRequestTypeChange = async function \(sourceField\) \{[\s\S]*?updateApprovalLevelVisibility\(null\);\s*return;\s*\}/;

const newReqChange = `window.handleRequestTypeChange = async function (sourceField) {
    const typeEl = document.getElementById('f-ticket_type') || document.getElementById('f-request_type');
    const policyId = typeEl ? typeEl.value : null;

    // Toggle Assign Task tab
    const assignTabBtn = document.getElementById('wizard-tab-assign');
    if (assignTabBtn) {
        assignTabBtn.style.display = 'none'; // Default hidden
    }

    if (!policyId) {
      updateProcessDescriptionDetails(null);
      updateApprovalLevelVisibility(null);
      return;
    }

    // Dynamic visibility for Assign Task based on process elements
    if (typeof selectCache !== 'undefined' && selectCache['policy'] && assignTabBtn) {
        const selPol = selectCache['policy'].find(p => String(p.policy_id) === String(policyId));
        if (selPol && selPol.elements) {
            const elStr = String(selPol.elements).toLowerCase();
            if (elStr.includes('assign task') || elStr.includes('assign_task')) {
                assignTabBtn.style.display = 'block';
            }
        }
    }
`;

appJs = appJs.replace(reqChangeRegex, newReqChange);

fs.writeFileSync('public/app.js', appJs);
console.log('Fixed assign task dynamic logic');
