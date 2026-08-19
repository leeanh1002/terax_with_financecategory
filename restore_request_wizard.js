const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. UPDATE buildFormHTML FOR REQUEST 3-TAB WIZARD
// =========================================================================
const oldRequestSectionRegex = /if \(useTabs && !useRequestSections\) \{[\s\S]*?\} else if \(useRequestSections\) \{[\s\S]*?\} else \{/m;

const replacementRequestSectionCode = `if (useTabs && !useRequestSections) {
    // Generate tabs header
    html += '<div class="form-tabs-header">';
    activeSections.forEach((sec, idx) => {
      const secLabel = (typeof t === 'function' ? t('section.' + sec.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), sec.name) : sec.name).toUpperCase();
      const activeClass = idx === 0 ? ' active' : '';
      const tabId = \`form-tab-\${moduleKey}-\${idx}\`;
      html += \`<button type="button" class="form-tab-btn\${activeClass}" onclick="switchFormTab(this, '\${tabId}')">\${secLabel}</button>\`;
    });
    html += '</div>';

    // Generate tab panes
    for (let idx = 0; idx < activeSections.length; idx++) {
      const sec = activeSections[idx];
      const activeClass = idx === 0 ? ' active' : '';
      const tabId = \`form-tab-\${moduleKey}-\${idx}\`;
      html += \`<div class="form-tab-pane\${activeClass}" id="\${tabId}"><div class="form-grid">\`;

      for (const field of sec.fields) {
        html += await renderFieldHTML(moduleKey, field, record);
      }

      html += '</div></div>';
    }
  } else if (useRequestSections) {
    // 3-Tab Request Wizard: 1. Request, 2. Request detail, 3. Assign task
    let isEdit = false;
    if (record && mod && mod.pk && record[mod.pk] !== undefined && record[mod.pk] !== null) {
      isEdit = true;
    }

    const detailKeys = ['description', 'reason', 'comment', 'notes', 'file', 'attachment', 'procedure_file', 'files', 'attachments'];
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
  } else {`;

appJs = appJs.replace(oldRequestSectionRegex, replacementRequestSectionCode);

// =========================================================================
// 2. INJECT/UPDATE switchWizardTab AND initEmbeddedAssignTask
// =========================================================================
const wizardFunctions = `
window.switchWizardTab = function(tabName) {
  document.querySelectorAll('.wizard-tab').forEach(el => {
    el.classList.remove('active');
    el.style.borderBottomColor = 'transparent';
    el.style.color = '#6B7280';
  });
  document.querySelectorAll('.wizard-content').forEach(el => {
    el.classList.remove('active');
    el.style.display = 'none';
  });
  
  const activeBtn = document.querySelector(\`.wizard-tab[onclick*="\${tabName}"]\`);
  if (activeBtn) {
    activeBtn.classList.add('active');
    activeBtn.style.borderBottomColor = '#FF6A00';
    activeBtn.style.color = '#111827';
  }
  
  const activeContent = document.getElementById('wizard-' + tabName);
  if (activeContent) {
    activeContent.classList.add('active');
    activeContent.style.display = 'block';
  }
};

window.initEmbeddedAssignTask = async function(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  container.innerHTML = \`
    <div style="display:flex; flex-direction:column; gap:16px; padding: 4px 0;">
      <div style="display:flex; align-items:center; gap:12px; margin-bottom: 8px;">
        <div style="width:40px; height:40px; border-radius:10px; background:#FFF1E8; display:flex; align-items:center; justify-content:center; color:#FF6A00;">
          <span class="material-symbols-rounded">group_add</span>
        </div>
        <div>
          <h4 style="margin:0; font-size:15px; font-weight:600; color:#111827;">Assign Task</h4>
          <p style="margin:2px 0 0; font-size:12px; color:#6B7280;">Giao việc cho nhân viên phụ trách trực tiếp</p>
        </div>
      </div>
      
      <div class="form-group" style="margin-bottom:0; position:relative;">
        <label class="form-label" style="font-weight:600; color:#374151; margin-bottom:6px; display:block; font-size:13px;">Chọn nhân viên thực hiện</label>
        <div class="custom-multiselect" style="position:relative;">
          <div class="multiselect-trigger" style="width:100%; min-height:38px; border:1px solid #D1D5DB; border-radius:8px; padding:4px 8px; display:flex; align-items:center; flex-wrap:wrap; gap:4px; cursor:pointer; background:#fff; box-sizing:border-box;">
            <input type="text" class="multiselect-search-input" placeholder="Tìm kiếm và chọn nhân viên..." style="border:none; outline:none; flex:1; min-width:120px; font-size:13px; padding:4px;">
          </div>
          <div class="multiselect-dropdown" style="display:none; position:absolute; width:100%; max-height:220px; overflow-y:auto; background:#fff; border:1px solid #D1D5DB; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.1); z-index:1000; margin-top:4px;">
            <div class="multiselect-dropdown-list"></div>
          </div>
        </div>
      </div>
      
      <div id="atm-assignees-container" style="display:flex; flex-direction:column; gap:12px; margin-top:8px;"></div>
    </div>
  \`;

  const trigger = container.querySelector('.multiselect-trigger');
  const searchInput = container.querySelector('.multiselect-search-input');
  const dropdown = container.querySelector('.multiselect-dropdown');
  const dropdownList = container.querySelector('.multiselect-dropdown-list');
  const assigneesContainer = container.querySelector('#atm-assignees-container');
  const selectedEmployees = new Set();
  
  let employees = [];
  try {
    employees = await getSelectOptions('employee');
  } catch(e) {
    employees = (window.selectCache && window.selectCache['employee']) || [];
  }
  
  const resolvedOptions = employees.map(emp => ({
    value: String(emp.employee_id || emp.email),
    label: typeof formatEmployeeLabel === 'function' ? formatEmployeeLabel(emp) : (emp.full_name || emp.email)
  }));

  const renderPills = () => {
    const pills = Array.from(selectedEmployees).map(val => {
      const opt = resolvedOptions.find(o => o.value === val);
      return \`<div class="multiselect-pill" style="display:inline-flex; align-items:center; gap:4px; background:#F3F4F6; color:#374151; padding:2px 8px; border-radius:6px; font-size:12px; font-weight:500; border:1px solid #E5E7EB;">
        \${opt ? opt.label : val}
        <span class="material-symbols-rounded remove-pill" data-value="\${val}" style="font-size:14px; cursor:pointer; color:#9CA3AF;" onmouseover="this.style.color='#EF4444'" onmouseout="this.style.color='#9CA3AF'">close</span>
      </div>\`;
    }).join('');
    
    const existingPills = trigger.querySelectorAll('.multiselect-pill');
    existingPills.forEach(p => p.remove());
    trigger.insertAdjacentHTML('afterbegin', pills);
    
    trigger.querySelectorAll('.remove-pill').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = e.currentTarget.getAttribute('data-value');
        selectedEmployees.delete(val);
        renderPills();
        renderAssigneeCards();
      });
    });
  };

  const renderAssigneeCards = () => {
    assigneesContainer.innerHTML = '';
    selectedEmployees.forEach(empId => {
      const emp = resolvedOptions.find(o => o.value === empId);
      if (!emp) return;
      const cardHtml = \`
        <div class="assignee-card" data-employee-id="\${empId}" style="border:1px solid #E5E7EB; border-radius:8px; padding:12px; background:#F9FAFB;">
          <div style="font-weight:600; font-size:13px; color:#111827; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
            <span class="material-symbols-rounded" style="font-size:16px; color:#FF6A00;">person</span>
            \${emp.label}
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
            <div>
              <label style="font-size:11px; color:#6B7280; display:block; margin-bottom:4px; font-weight:500;">Nội dung công việc</label>
              <input type="text" class="assignee-description form-input" placeholder="Nhập mô tả task..." style="width:100%; font-size:12px; height:36px;">
            </div>
            <div>
              <label style="font-size:11px; color:#6B7280; display:block; margin-bottom:4px; font-weight:500;">Hạn hoàn thành (Deadline)</label>
              <input type="date" class="assignee-deadline form-input" style="width:100%; font-size:12px; height:36px;">
            </div>
          </div>
        </div>
      \`;
      assigneesContainer.insertAdjacentHTML('beforeend', cardHtml);
    });
  };

  const renderDropdownItems = (query = '') => {
    const filtered = resolvedOptions.filter(o => o.label.toLowerCase().includes(query.toLowerCase()));
    if (filtered.length === 0) {
      dropdownList.innerHTML = '<div style="padding:8px 12px; font-size:12px; color:#9CA3AF;">Không tìm thấy nhân viên</div>';
      return;
    }
    dropdownList.innerHTML = filtered.map(o => {
      const isSelected = selectedEmployees.has(o.value);
      return \`<div class="multiselect-dropdown-item \${isSelected ? 'selected' : ''}" data-value="\${o.value}" style="padding:8px 12px; font-size:13px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; background:\${isSelected ? '#FFF7ED' : 'transparent'};">
        <span>\${o.label}</span>
        \${isSelected ? '<span class="material-symbols-rounded" style="font-size:16px; color:#FF6A00;">check</span>' : ''}
      </div>\`;
    }).join('');
    
    dropdownList.querySelectorAll('.multiselect-dropdown-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = item.getAttribute('data-value');
        if (selectedEmployees.has(val)) {
          selectedEmployees.delete(val);
        } else {
          selectedEmployees.add(val);
        }
        renderPills();
        renderAssigneeCards();
        renderDropdownItems(searchInput.value);
      });
    });
  };

  trigger.addEventListener('click', () => {
    dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
    renderDropdownItems(searchInput.value);
    if (dropdown.style.display === 'block') {
      searchInput.focus();
    }
  });

  document.addEventListener('click', (e) => {
    if (!trigger.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.style.display = 'none';
    }
  });

  searchInput.addEventListener('input', (e) => {
    renderDropdownItems(e.target.value);
  });
};
`;

if (!appJs.includes('window.initEmbeddedAssignTask')) {
  appJs += '\n\n' + wizardFunctions;
} else {
  appJs = appJs.replace(
    /window\.switchWizardTab\s*=\s*function[\s\S]*?searchInput\.addEventListener\('input'[\s\S]*?\};\s*\};/m,
    wizardFunctions.trim()
  );
}

// =========================================================================
// 3. AUTO-SHOW ASSIGN TASK TAB WHEN POLICY HAS ASSIGN_TASK
// =========================================================================
const policyVisibilityHook = `      // Update visible details
      updateProcessDescriptionDetails(policy);
      updateApprovalLevelVisibility(policy);

      const elementsStr = ((policy && (policy.elements || policy.element)) || '').toLowerCase();
      const hasAssignTask = elementsStr.includes('assign_task') || elementsStr.includes('assign task');
      const assignTabBtn = document.getElementById('wizard-tab-assign');
      if (assignTabBtn) {
        assignTabBtn.style.display = hasAssignTask ? 'inline-block' : 'none';
        if (hasAssignTask && typeof window.initEmbeddedAssignTask === 'function') {
          window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
        }
      }`;

appJs = appJs.replace(
  /\/\/ Update visible details\s*updateProcessDescriptionDetails\(policy\);\s*updateApprovalLevelVisibility\(policy\);/m,
  policyVisibilityHook
);

// =========================================================================
// 4. AUTO-CREATE ASSIGNED TASKS ON REQUEST SUBMISSION
// =========================================================================
const assignTaskSaveHook = `    const newRecord = await apiPost(postEndpoint, data);
    
    // Auto-create assigned tasks if any were configured in the wizard
    if (moduleKey === 'request' && newRecord) {
      const requestId = newRecord.request_id || newRecord.id || data.request_id || data.sr_id;
      const assigneeCards = document.querySelectorAll('#atm-assignees-container .assignee-card');
      if (assigneeCards.length > 0 && requestId) {
        for (const card of assigneeCards) {
          const empId = card.getAttribute('data-employee-id');
          const desc = card.querySelector('.assignee-description')?.value || '';
          const deadline = card.querySelector('.assignee-deadline')?.value || null;
          try {
            await apiPost('/table/assigned_task?view=request', {
              request_id: requestId,
              assigned_to: empId,
              task_name: desc || 'Assigned Task',
              deadline: deadline,
              status: 'Open'
            });
          } catch(e) {
            console.warn('Failed to auto-assign task for employee:', empId, e);
          }
        }
      }
    }`;

appJs = appJs.replace(
  /const newRecord = await apiPost\(postEndpoint, data\);/m,
  assignTaskSaveHook
);

// =========================================================================
// 5. VALIDATE & BUMP INDEX.HTML TO v=1005
// =========================================================================
indexHtml = indexHtml.replace(/style\.css\?v=\d+/g, 'style.css?v=1005');
indexHtml = indexHtml.replace(/app\.js\?v=\d+/g, 'app.js?v=1005');
indexHtml = indexHtml.replace(/config\.js\?v=\d+/g, 'config.js?v=1005');
indexHtml = indexHtml.replace(/notifications\.js\?v=\d+/g, 'notifications.js?v=1005');
indexHtml = indexHtml.replace(/dashboard\.js\?v=\d+/g, 'dashboard.js?v=1005');
fs.writeFileSync('public/index.html', indexHtml);
console.log('1. Bumped index.html to v=1005');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('2. Successfully validated and restored 3-tab Add Request wizard with Assign Task!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
