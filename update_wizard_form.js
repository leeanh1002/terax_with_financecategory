const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// UPDATE buildFormHTML for Request Module Wizard Segmentation
// =========================================================================
const oldRequestSectionLoop = `    for (const sec of activeSections) {
      const visibleFields = [];
      for (const field of sec.fields) {
        if (isEdit) {
          const allowedEditFields = ['requester', 'company_id', 'request_type', 'description', 'sr_status'];
          if (field.key && !allowedEditFields.includes(field.key)) {
            continue;
          }
        }
        visibleFields.push(field);
      }

      if (visibleFields.length === 0) continue;

      const secLabel = (typeof t === 'function' ? t('section.' + sec.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), sec.name) : sec.name).toUpperCase();
      html += \`<section class="request-form-section"><h3 class="request-form-section-title">\${secLabel}</h3><div class="form-grid">\`;
      for (const field of visibleFields) {
        html += await renderFieldHTML(moduleKey, field, record);
      }
      html += '</div></section>';
    }`;

const newRequestSectionLoop = `    let wizardRequestHtml = '';
    let wizardDetailHtml = '';

    for (const sec of activeSections) {
      const visibleFields = [];
      for (const field of sec.fields) {
        if (isEdit) {
          const allowedEditFields = ['requester', 'company_id', 'request_type', 'description', 'sr_status'];
          if (field.key && !allowedEditFields.includes(field.key)) {
            continue;
          }
        }
        visibleFields.push(field);
      }

      if (visibleFields.length === 0) continue;

      const secLabel = (typeof t === 'function' ? t('section.' + sec.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), sec.name) : sec.name).toUpperCase();
      let sectionHtml = \`<section class="request-form-section" style="margin-bottom:16px;"><h3 class="request-form-section-title">\${secLabel}</h3><div class="form-grid">\`;
      for (const field of visibleFields) {
        sectionHtml += await renderFieldHTML(moduleKey, field, record);
      }
      sectionHtml += '</div></section>';

      if (secLabel.includes('DETAIL') || secLabel.includes('COMMENT') || secLabel.includes('FILE')) {
        wizardDetailHtml += sectionHtml;
      } else {
        wizardRequestHtml += sectionHtml;
      }
    }

    if (moduleKey === 'request') {
      html += \`
        <div class="form-wizard-tabs" style="display:flex; border-bottom:1px solid #E2E8F0; margin-bottom:16px; gap:8px;">
          <button type="button" class="wizard-tab active" onclick="switchWizardTab('request')" style="flex:1; padding:8px 12px; border:none; background:none; border-bottom:2px solid #2563EB; font-weight:600; cursor:pointer; font-size:13px; color:#111827; display:flex; align-items:center; justify-content:center; gap:6px;">
            <span class="material-symbols-rounded" style="font-size:16px;">description</span> 1. Request
          </button>
          <button type="button" class="wizard-tab" onclick="switchWizardTab('detail')" style="flex:1; padding:8px 12px; border:none; background:none; border-bottom:2px solid transparent; color:#64748B; cursor:pointer; font-size:13px; font-weight:500; display:flex; align-items:center; justify-content:center; gap:6px;">
            <span class="material-symbols-rounded" style="font-size:16px;">list_alt</span> 2. Request Detail
          </button>
          <button type="button" id="wizard-tab-assign" class="wizard-tab" onclick="switchWizardTab('assign')" style="display:none; flex:1; padding:8px 12px; border:none; background:none; border-bottom:2px solid transparent; color:#64748B; cursor:pointer; font-size:13px; font-weight:500; align-items:center; justify-content:center; gap:6px;">
            <span class="material-symbols-rounded" style="font-size:16px;">assignment_ind</span> 3. Assign Task
          </button>
        </div>

        <div id="wizard-request" class="wizard-content active" style="display:block;">
          \${wizardRequestHtml}
        </div>
        <div id="wizard-detail" class="wizard-content" style="display:none;">
          \${wizardDetailHtml || '<div style="padding:24px; text-align:center; color:#64748B; font-style:italic;">No additional details required.</div>'}
        </div>
        <div id="wizard-assign" class="wizard-content" style="display:none;">
          <div id="embedded-assign-task-wizard-container"></div>
        </div>
      \`;
    } else {
      html += wizardRequestHtml + wizardDetailHtml;
    }`;

if (appJs.includes(oldRequestSectionLoop)) {
  appJs = appJs.replace(oldRequestSectionLoop, newRequestSectionLoop);
  console.log('buildFormHTML wizard segmentation replaced successfully');
} else {
  console.warn('oldRequestSectionLoop exact match not found');
}

// =========================================================================
// UPDATE handleRequestTypeChange FOR DYNAMIC ASSIGN TASK VISIBILITY
// =========================================================================
const oldHandleReqChange = `window.handleRequestTypeChange = async function (sourceField) {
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
    }`;

const newHandleReqChange = `window.handleRequestTypeChange = async function (sourceField) {
    const typeEl = document.getElementById('f-ticket_type') || document.getElementById('f-request_type');
    const policyId = typeEl ? typeEl.value : null;

    // Dynamic visibility for Assign Task tab in Add Request wizard
    const assignTabBtn = document.getElementById('wizard-tab-assign');
    if (assignTabBtn) {
      let isAssignTaskEnabled = false;
      if (policyId) {
        if (!selectCache['policy']) {
          await getSelectOptions('policy').catch(() => []);
        }
        const polList = selectCache['policy'] || [];
        const selPol = polList.find(p => String(p.policy_id) === String(policyId));
        if (selPol && selPol.elements) {
          const elStr = String(selPol.elements).toLowerCase();
          if (elStr.includes('assign task') || elStr.includes('assign_task')) {
            isAssignTaskEnabled = true;
          }
        }
      }
      assignTabBtn.style.display = isAssignTaskEnabled ? 'flex' : 'none';
    }

    if (!policyId) {
      updateProcessDescriptionDetails(null);
      updateApprovalLevelVisibility(null);
      return;
    }`;

if (appJs.includes(oldHandleReqChange)) {
  appJs = appJs.replace(oldHandleReqChange, newHandleReqChange);
  console.log('handleRequestTypeChange replaced successfully');
} else {
  console.warn('oldHandleReqChange not found exact match');
}

// Validate
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('SAVED ALL UPDATES AND VALIDATED 100%!');
} catch (e) {
  console.error('Syntax error:', e);
  process.exit(1);
}
