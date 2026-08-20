const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// Define the exact replacement function string
const cleanAssignFunction = `window.initEmbeddedAssignTask = async function(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  let employees = [];
  try {
    employees = await getSelectOptions('employee');
  } catch(e) {
    employees = (window.selectCache && window.selectCache['employee']) || [];
  }
  if (!employees || employees.length === 0) {
    try {
      const res = await apiGet('/table/employee?limit=1000');
      employees = res.data || (Array.isArray(res) ? res : []);
    } catch(e) {}
  }
  
  const resolvedOptions = employees.map(emp => ({
    value: String(emp.employee_id || emp.email),
    label: typeof formatEmployeeLabel === 'function' ? formatEmployeeLabel(emp) : (emp.full_name || emp.email)
  }));

  container.innerHTML = \`
    <div style="display:flex; flex-direction:column; gap:16px; padding: 4px 0; min-height: 480px; position: relative;">
      <div>
        <label style="display:block;font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">SELECT ASSIGNEES <span style="color:#EF4444;">*</span></label>
        <div class="searchable-multiselect-container" style="position: relative; width: 100%;">
          <div class="multiselect-trigger" style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 44px; padding: 6px 12px; cursor: pointer; background: var(--bg-primary); border: 1px solid var(--border); border-radius: 8px; box-sizing: border-box;">
            <div class="selected-pills" style="display: flex; flex-wrap: wrap; gap: 6px;"></div>
            <input type="text" class="multiselect-search-input" placeholder="Search and select employees..." style="border: none; outline: none; background: transparent; flex: 1; min-width: 120px; font-size: 13px; padding: 0; margin: 0; height: 28px; color: var(--text-primary); font-family: inherit;" autocomplete="off" />
            <span class="material-symbols-rounded" style="color: var(--text-muted); margin-left: auto; font-size: 20px; pointer-events: none;">arrow_drop_down</span>
          </div>
          <div class="multiselect-dropdown-list" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; margin-top: 4px; max-height: 180px; overflow-y: auto; z-index: 10000; box-shadow: var(--shadow); box-sizing: border-box; text-align: left;">
          </div>
        </div>
      </div>

      <!-- Dynamic Assignee Cards Container -->
      <div id="atm-assignees-container" style="display:flex; flex-direction:column; gap:16px;"></div>
    </div>
  \`;

  const trigger = container.querySelector('.multiselect-trigger');
  const searchInput = container.querySelector('.multiselect-search-input');
  const dropdownList = container.querySelector('.multiselect-dropdown-list');
  const pillsContainer = container.querySelector('.selected-pills');
  const assigneesContainer = container.querySelector('#atm-assignees-container');
  const selectedEmployees = new Set();

  const renderPills = () => {
    pillsContainer.innerHTML = '';
    const currentCardIds = Array.from(assigneesContainer.querySelectorAll('.assignee-card')).map(c => c.getAttribute('data-employee-id'));
    
    currentCardIds.forEach(id => {
      if (!selectedEmployees.has(id)) {
        const card = assigneesContainer.querySelector(\`.assignee-card[data-employee-id="\${id}"]\`);
        if (card) card.remove();
      }
    });
    
    selectedEmployees.forEach(val => {
      const opt = resolvedOptions.find(o => o.value === val);
      const label = opt ? opt.label : val;
      
      const pill = document.createElement('span');
      pill.className = 'multiselect-pill';
      pill.style.cssText = 'display:inline-flex;align-items:center;gap:4px;background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:500;max-width:180px;white-space:nowrap;overflow:hidden;';
      pill.innerHTML = \`
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">\${escapeHTML(label)}</span>
        <span class="remove-pill-btn" style="cursor:pointer;font-weight:700;margin-left:4px;opacity:0.6;flex-shrink:0;" onmouseover="this.style.opacity=1" onmouseout="this.style.opacity=0.6">✕</span>
      \`;
      pill.querySelector('.remove-pill-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        selectedEmployees.delete(val);
        renderPills();
        renderDropdownItems(searchInput.value.trim());
      });
      pillsContainer.appendChild(pill);
      
      if (!currentCardIds.includes(val)) {
        const card = document.createElement('div');
        card.className = 'assignee-card';
        card.setAttribute('data-employee-id', val);
        card.style.cssText = 'border: 1px solid var(--border); border-radius: 8px; padding: 16px; background: var(--bg-primary); display: flex; flex-direction: column; gap: 12px; position: relative;';
        card.innerHTML = \`
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
            <span style="font-weight: 700; font-size: 13px; color: var(--text-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1; padding-right:8px;">👤 \${escapeHTML(label)}</span>
            <button type="button" class="remove-assignee-card-btn" style="background: none; border: none; cursor: pointer; color: #EF4444; padding: 2px; display: inline-flex; flex-shrink: 0;" title="Remove employee"><span class="material-symbols-rounded" style="font-size: 16px;">delete</span></button>
          </div>
          
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
            <div>
              <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">DEADLINE</label>
              <input type="date" class="assignee-deadline" min="\${new Date().toISOString().split('T')[0]}" style="width:100%; padding:8px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; background:var(--bg-secondary); color:var(--text-primary);" />
            </div>

            <div>
              <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">TASK INFO LINK</label>
              <input type="text" class="assignee-info-link" style="width:100%; padding:8px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; background:var(--bg-secondary); color:var(--text-primary);" placeholder="https://example.com" />
            </div>
          </div>

          <div>
            <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">DESCRIPTION <span style="color:#EF4444;">*</span></label>
            <textarea class="assignee-description" style="width:100%; height:60px; padding:8px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; resize:none; background:var(--bg-secondary); color:var(--text-primary);" placeholder="Enter task description for this employee..."></textarea>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; align-items: end;">
            <div>
              <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">GUIDE FILE / ATTACHMENT</label>
              <div style="display:flex; align-items:center; gap:8px;">
                <input type="file" class="assignee-guide-file" style="display:none;" />
                <input type="hidden" class="assignee-guide-file-b64" />
                <button type="button" class="assignee-upload-btn" style="padding:6px 12px; border:1px solid var(--border); background:var(--bg-secondary); color:var(--text-primary); border-radius:6px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:4px; font-family:inherit;"><span class="material-symbols-rounded" style="font-size:14px;">upload</span> Upload</button>
                <span class="assignee-file-name" style="font-size:11px; color:var(--text-muted); max-width:120px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">No file selected</span>
              </div>
            </div>

            <div>
              <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">NOTES</label>
              <input type="text" class="assignee-info-notes" style="width:100%; padding:8px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; background:var(--bg-secondary); color:var(--text-primary);" placeholder="Optional notes" />
            </div>
          </div>
        \`;
        
        const fileInput = card.querySelector('.assignee-guide-file');
        const uploadBtn = card.querySelector('.assignee-upload-btn');
        const fileNameSpan = card.querySelector('.assignee-file-name');
        const fileB64Hidden = card.querySelector('.assignee-guide-file-b64');
        
        uploadBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => {
          const file = e.target.files[0];
          if (file) {
            fileNameSpan.textContent = \`\${file.name}\`;
            const reader = new FileReader();
            reader.onload = (event) => {
              fileB64Hidden.value = event.target.result;
            };
            reader.readAsDataURL(file);
          } else {
            fileNameSpan.textContent = 'No file selected';
            fileB64Hidden.value = '';
          }
        });
        
        card.querySelector('.remove-assignee-card-btn').addEventListener('click', () => {
          selectedEmployees.delete(val);
          renderPills();
          renderDropdownItems(searchInput.value.trim());
        });
        
        assigneesContainer.appendChild(card);
      }
    });
  };

  const renderDropdownItems = (filterText = '') => {
    dropdownList.innerHTML = '';
    const filterLower = filterText.toLowerCase();
    const filtered = resolvedOptions.filter(o => 
      !selectedEmployees.has(o.value) && 
      (o.label.toLowerCase().includes(filterLower) || o.value.toLowerCase().includes(filterLower))
    );

    if (filtered.length === 0) {
      dropdownList.innerHTML = \`<div style="padding:10px 12px;font-size:13px;color:#9CA3AF;text-align:center;">No matching employees found</div>\`;
      return;
    }

    filtered.forEach(o => {
      const item = document.createElement('div');
      item.style.cssText = 'padding:8px 12px;cursor:pointer;font-size:13px;color:#1F2937;border-bottom:1px solid #F3F4F6;';
      item.innerHTML = escapeHTML(o.label);
      item.addEventListener('mouseover', () => item.style.background = '#F9FAFB');
      item.addEventListener('mouseout', () => item.style.background = 'transparent');
      item.addEventListener('mousedown', (e) => {
        e.preventDefault();
        selectedEmployees.add(o.value);
        searchInput.value = '';
        renderPills();
        dropdownList.style.display = 'none';
      });
      dropdownList.appendChild(item);
    });
  };

  trigger.addEventListener('click', () => {
    searchInput.focus();
    dropdownList.style.display = 'block';
    renderDropdownItems(searchInput.value.trim());
  });

  searchInput.addEventListener('input', (e) => {
    dropdownList.style.display = 'block';
    renderDropdownItems(e.target.value.trim());
  });

  const triggerClickOutside = (e) => {
    if (!trigger.contains(e.target) && !dropdownList.contains(e.target)) {
      dropdownList.style.display = 'none';
    }
  };
  document.addEventListener('mousedown', triggerClickOutside);

  container._cleanup = () => {
    document.removeEventListener('mousedown', triggerClickOutside);
  };
};`;

// Replace target function definition
const startIdx = appJs.indexOf('window.initEmbeddedAssignTask = async function(containerId) {');
if (startIdx === -1) {
  console.error('Target start not found');
  process.exit(1);
}

// Find matching ending brace
let braceCount = 0;
let endIdx = -1;
for (let i = startIdx; i < appJs.length; i++) {
  if (appJs[i] === '{') {
    braceCount++;
  } else if (appJs[i] === '}') {
    braceCount--;
    if (braceCount === 0) {
      endIdx = i;
      break;
    }
  }
}

if (endIdx === -1) {
  console.error('Target end not found');
  process.exit(1);
}

appJs = appJs.substring(0, startIdx) + cleanAssignFunction + appJs.substring(endIdx + 1);

// =========================================================================
// 2. FIX submitAdd TO CORRECTLY READ THE NEW CARD FIELDS AND POST THEM
// =========================================================================
const oldSubmitAddSection = `    // Auto-create assigned tasks if any were configured in the wizard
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

const newSubmitAddSection = `    // Auto-create assigned tasks if any were configured in the wizard
    if (moduleKey === 'request' && newRecord) {
      const requestId = newRecord.request_id || newRecord.id || data.request_id || data.sr_id;
      const assigneeCards = document.querySelectorAll('#atm-assignees-container .assignee-card');
      if (assigneeCards.length > 0 && requestId) {
        for (const card of assigneeCards) {
          const empId = card.getAttribute('data-employee-id');
          const desc = card.querySelector('.assignee-description')?.value || '';
          const deadline = card.querySelector('.assignee-deadline')?.value || null;
          const link = card.querySelector('.assignee-info-link')?.value || null;
          const fileB64 = card.querySelector('.assignee-guide-file-b64')?.value || null;
          const notes = card.querySelector('.assignee-info-notes')?.value || null;
          try {
            await apiPost('/table/assigned_task?view=request', {
              request_id: requestId,
              employee_id: empId,
              description: desc || 'Assigned Task',
              deadline: deadline,
              task_info_link: link,
              task_info_guide_file: fileB64,
              task_info_notes: notes,
              status: 'Not started yet'
            });
          } catch(e) {
            console.warn('Failed to auto-assign task for employee:', empId, e);
          }
        }
      }
    }`;

appJs = appJs.replace(oldSubmitAddSection, newSubmitAddSection);

// Clean up any _cleanup call when opening modal or tab change
appJs = appJs.replace(
  /if \(container && \(!container\.innerHTML \|\| container\.innerHTML\.trim\(\) === ''\)\) \{/g,
  `if (container && (!container.innerHTML || container.innerHTML.trim() === '')) {
      if (container._cleanup) { try { container._cleanup(); } catch(e) {} }`
);

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('Successfully updated app.js!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
