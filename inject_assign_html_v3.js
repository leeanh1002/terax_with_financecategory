const fs = require('fs');
const path = require('path');

const appJsPath = path.join(__dirname, 'public', 'app.js');
let appJs = fs.readFileSync(appJsPath, 'utf8');

// Inject switchWizardTab if not exists
if (!appJs.includes('window.switchWizardTab')) {
    const wizardScript = `
window.switchWizardTab = function(tabName) {
    document.querySelectorAll('.wizard-tab').forEach(el => {
        el.classList.remove('active');
        el.style.borderBottomColor = 'transparent';
        el.style.color = '#6b7280';
    });
    document.querySelectorAll('.wizard-content').forEach(el => {
        el.classList.remove('active');
        el.style.display = 'none';
    });
    
    const activeBtn = document.querySelector(\`.wizard-tab[onclick*="\${tabName}"]\`);
    if(activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.style.borderBottomColor = '#6b7280';
        activeBtn.style.color = '#111827';
    }
    
    const activeContent = document.getElementById('wizard-' + tabName);
    if(activeContent) {
        activeContent.classList.add('active');
        activeContent.style.display = 'block';
    }
};
`;
    appJs = appJs + '\n' + wizardScript;
}

// Replace buildFormHTML's return statement to wrap the HTML in a wizard
// Look for: return `<div class="form-grid...
const searchStr = `  return \`<div class="form-grid" style="\${isFullWidth ? 'grid-template-columns: 1fr;' : ''}">
\${html}
  </div>\`;`;

const wizardUI = `  
  const hasAssignTask = mod.fields.some(f => f.key === 'elements' && f.options && f.options.includes('Assign task'));
  if (moduleKey === 'request' && !isEdit && hasAssignTask) {
      let wizardHtml = \`
      <div class="form-wizard-tabs" style="display:flex; border-bottom:1px solid #e5e7eb; margin-bottom:16px;">
          <button type="button" class="wizard-tab active" onclick="switchWizardTab('request')" style="flex:1; padding:10px; border:none; background:none; border-bottom:2px solid #6b7280; font-weight:600; cursor:pointer; font-size:13px; color:#111827;">1. Request</button>
          <button type="button" class="wizard-tab" onclick="switchWizardTab('detail')" style="flex:1; padding:10px; border:none; background:none; border-bottom:2px solid transparent; color:#6b7280; cursor:pointer; font-size:13px;">2. Request Detail</button>
          <button type="button" class="wizard-tab" onclick="switchWizardTab('assign')" style="flex:1; padding:10px; border:none; background:none; border-bottom:2px solid transparent; color:#6b7280; cursor:pointer; font-size:13px;">3. Assign Task</button>
      </div>
      
      <div id="wizard-request" class="wizard-content active">
          <div class="form-grid" style="\${isFullWidth ? 'grid-template-columns: 1fr;' : ''}">\${html}</div>
      </div>
      <div id="wizard-detail" class="wizard-content" style="display:none;"><div style="padding: 16px; text-align: center; color: #6b7280; font-style: italic;">Request Detail feature will be updated in the next version.</div></div>
      <div id="wizard-assign" class="wizard-content" style="display:none;">
          <div id="embedded-assign-task-wizard-container"></div>
      </div>
      \`;
      return wizardHtml;
  }
  return \`<div class="form-grid" style="\${isFullWidth ? 'grid-template-columns: 1fr;' : ''}">
\${html}
  </div>\`;`;

if (appJs.includes(searchStr)) {
    appJs = appJs.replace(searchStr, wizardUI);
}

// Look for openAddModal end to inject the initEmbeddedAssignTask
const modalTriggerStr = `    initDragAndDropFileUpload();`;
const assignInitStr = `    initDragAndDropFileUpload();
    if (moduleKey === 'request' && !initialData.id) {
        if (window.initEmbeddedAssignTask) {
            setTimeout(() => {
                window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
            }, 100);
        }
    }`;

if (appJs.includes(modalTriggerStr) && !appJs.includes('embedded-assign-task-wizard-container')) {
    appJs = appJs.replace(modalTriggerStr, assignInitStr);
}

// Add the initEmbeddedAssignTask function
if (!appJs.includes('window.initEmbeddedAssignTask = function')) {
    const embeddedAssignHtml = `
window.initEmbeddedAssignTask = function(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    // We reuse the popup HTML structure but embed it
    container.innerHTML = \`
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:40px;height:40px;border-radius:10px;background:rgba(209,213,219,0.2);display:flex;align-items:center;justify-content:center;color:#6b7280;">
            <span class="material-symbols-rounded">group_add</span>
          </div>
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:600;color:var(--text-primary);">Assign Task Details</h3>
            <p style="margin:2px 0 0;font-size:12px;color:var(--text-muted);">Assign tasks to employees below.</p>
          </div>
        </div>
        
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label" style="font-weight:600;color:var(--text-primary);margin-bottom:6px;display:block;">Assign to</label>
          <div class="custom-multiselect">
            <div class="multiselect-trigger" style="width:100%;min-height:38px;border:1px solid var(--border);border-radius:8px;padding:4px 8px;display:flex;align-items:center;flex-wrap:wrap;gap:4px;cursor:pointer;background:#fff;">
              <input type="text" class="multiselect-search-input" placeholder="Search and select employees..." style="border:none;outline:none;flex:1;min-width:120px;font-size:13px;padding:4px;">
            </div>
            <div class="multiselect-dropdown" style="display:none;position:absolute;width:100%;max-height:200px;overflow-y:auto;background:#fff;border:1px solid var(--border);border-radius:8px;box-shadow:var(--shadow-md);z-index:1000;margin-top:4px;">
              <div class="multiselect-dropdown-list"></div>
            </div>
          </div>
        </div>
        
        <div id="atm-assignees-container" style="display:flex;flex-direction:column;gap:12px;"></div>
      </div>
    \`;

    const trigger = container.querySelector('.multiselect-trigger');
    const searchInput = container.querySelector('.multiselect-search-input');
    const dropdownList = container.querySelector('.multiselect-dropdown-list');
    const assigneesContainer = container.querySelector('#atm-assignees-container');
    const selectedEmployees = new Set();
    const employees = window.selectCache && window.selectCache['employee'] ? window.selectCache['employee'] : [];
    const resolvedOptions = employees.map(emp => {
      return {
        value: String(emp.employee_id || emp.email),
        label: emp.full_name || emp.email
      };
    });

    const renderPills = () => {
      const pills = Array.from(selectedEmployees).map(val => {
        const opt = resolvedOptions.find(o => o.value === val);
        return \`<div class="multiselect-pill" style="display:flex;align-items:center;gap:4px;background:rgba(209,213,219,0.2);color:#4b5563;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:500;">
          \${opt ? opt.label : val}
          <span class="material-symbols-rounded remove-pill" data-value="\${val}" style="font-size:14px;cursor:pointer;">close</span>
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
          <div class="assignee-card" data-employee-id="\${empId}" style="border:1px solid #e5e7eb; border-radius:8px; padding:12px; background:#f9fafb;">
            <div style="font-weight:600; font-size:13px; color:#111827; margin-bottom:8px;">\${emp.label}</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
              <div>
                <label style="font-size:11px; color:#6b7280; display:block; margin-bottom:4px;">Description</label>
                <input type="text" class="assignee-description form-input" placeholder="Task description..." style="width:100%; font-size:12px;">
              </div>
              <div>
                <label style="font-size:11px; color:#6b7280; display:block; margin-bottom:4px;">Deadline</label>
                <input type="date" class="assignee-deadline form-input" style="width:100%; font-size:12px;">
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
        dropdownList.innerHTML = '<div style="padding:8px 12px;font-size:12px;color:#6b7280;">No employees found</div>';
        return;
      }
      dropdownList.innerHTML = filtered.map(o => {
        const isSelected = selectedEmployees.has(o.value);
        return \`<div class="multiselect-dropdown-item \${isSelected ? 'selected' : ''}" data-value="\${o.value}" style="padding:8px 12px;font-size:13px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;background:\${isSelected ? 'rgba(209,213,219,0.1)' : 'transparent'};">
          <span>\${o.label}</span>
          \${isSelected ? '<span class="material-symbols-rounded" style="font-size:16px;color:#6b7280;">check</span>' : ''}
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
      dropdownList.parentElement.style.display = dropdownList.parentElement.style.display === 'none' ? 'block' : 'none';
      renderDropdownItems(searchInput.value);
      if (dropdownList.parentElement.style.display === 'block') {
        searchInput.focus();
      }
    });

    document.addEventListener('click', (e) => {
      if (!trigger.contains(e.target) && !dropdownList.parentElement.contains(e.target)) {
        dropdownList.parentElement.style.display = 'none';
      }
    });

    searchInput.addEventListener('input', (e) => {
      renderDropdownItems(e.target.value);
    });
};
`;
    appJs += '\n' + embeddedAssignHtml;
}

fs.writeFileSync(appJsPath, appJs, 'utf8');
console.log('Successfully injected wizard and embedded assign task.');
