const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. REFACTOR initEmbeddedAssignTask: REMOVE HEADER & FIX DROPDOWN CLIPPING
// =========================================================================
const cleanAssignTaskCode = `window.initEmbeddedAssignTask = async function(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  container.innerHTML = \`
    <div style="display:flex; flex-direction:column; gap:16px; padding: 4px 0;">
      <div class="form-group" style="margin-bottom:0; position:relative;">
        <label class="form-label" style="font-weight:600; color:#374151; margin-bottom:8px; display:block; font-size:13px;">
          Chọn nhân viên thực hiện (Assign to)
        </label>
        <div class="custom-multiselect" style="position:relative; width:100%;">
          <div class="multiselect-trigger" style="width:100%; min-height:42px; border:1px solid #D1D5DB; border-radius:8px; padding:6px 12px; display:flex; align-items:center; flex-wrap:wrap; gap:6px; cursor:pointer; background:#FFFFFF; box-sizing:border-box; transition:border-color 0.2s, box-shadow 0.2s;">
            <span class="material-symbols-rounded" style="font-size:18px; color:#9CA3AF; margin-right:4px;">search</span>
            <input type="text" class="multiselect-search-input" placeholder="Tìm kiếm và chọn nhân viên phụ trách..." style="border:none; outline:none; flex:1; min-width:160px; font-size:13px; padding:2px 0; background:transparent; font-family:'Inter',sans-serif; color:#111827;">
          </div>
          <div class="multiselect-dropdown" style="display:none; position:absolute; top:calc(100% + 4px); left:0; width:100%; max-height:220px; overflow-y:auto; background:#FFFFFF; border:1px solid #D1D5DB; border-radius:8px; box-shadow:0 10px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1); z-index:99999; margin-top:2px;">
            <div class="multiselect-dropdown-list" style="padding:4px 0;"></div>
          </div>
        </div>
      </div>
      
      <div id="atm-assignees-container" style="display:flex; flex-direction:column; gap:12px; margin-top:12px;"></div>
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

  const renderPills = () => {
    const pills = Array.from(selectedEmployees).map(val => {
      const opt = resolvedOptions.find(o => o.value === val);
      return \`<div class="multiselect-pill" style="display:inline-flex; align-items:center; gap:4px; background:#F3F4F6; color:#1F2937; padding:3px 8px; border-radius:6px; font-size:12px; font-weight:500; border:1px solid #E5E7EB;">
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
        <div class="assignee-card" data-employee-id="\${empId}" style="border:1px solid #E5E7EB; border-radius:8px; padding:14px; background:#F9FAFB; box-shadow:0 1px 2px rgba(0,0,0,0.03);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div style="font-weight:600; font-size:13px; color:#111827; display:flex; align-items:center; gap:6px;">
              <span class="material-symbols-rounded" style="font-size:18px; color:#FF6A00;">person</span>
              \${emp.label}
            </div>
            <button type="button" class="btn-remove-assignee" onclick="(function(){ const val='\${empId}'; const trig=document.querySelector('#embedded-assign-task-wizard-container .multiselect-trigger'); const pill=trig?trig.querySelector('.remove-pill[data-value=\\\"'+val+'\\\"]'):null; if(pill) pill.click(); else { const card=document.querySelector('.assignee-card[data-employee-id=\\\"'+val+'\\\"]'); if(card) card.remove(); } })()" style="background:none; border:none; color:#9CA3AF; cursor:pointer; font-size:12px; display:flex; align-items:center; gap:2px;" onmouseover="this.style.color='#EF4444'" onmouseout="this.style.color='#9CA3AF'">
              <span class="material-symbols-rounded" style="font-size:16px;">delete</span>
              Xóa
            </button>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
            <div>
              <label style="font-size:11px; color:#6B7280; display:block; margin-bottom:4px; font-weight:500;">Nội dung công việc</label>
              <input type="text" class="assignee-description form-input" placeholder="Nhập mô tả task..." style="width:100%; font-size:12px; height:36px; border:1px solid #D1D5DB; border-radius:6px; padding:0 10px; box-sizing:border-box;">
            </div>
            <div>
              <label style="font-size:11px; color:#6B7280; display:block; margin-bottom:4px; font-weight:500;">Hạn hoàn thành (Deadline)</label>
              <input type="date" class="assignee-deadline form-input" style="width:100%; font-size:12px; height:36px; border:1px solid #D1D5DB; border-radius:6px; padding:0 10px; box-sizing:border-box;">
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
      dropdownList.innerHTML = '<div style="padding:10px 14px; font-size:12px; color:#9CA3AF;">Không tìm thấy nhân viên</div>';
      return;
    }
    dropdownList.innerHTML = filtered.map(o => {
      const isSelected = selectedEmployees.has(o.value);
      return \`<div class="multiselect-dropdown-item \${isSelected ? 'selected' : ''}" data-value="\${o.value}" style="padding:8px 14px; font-size:13px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; background:\${isSelected ? '#FFF7ED' : 'transparent'}; transition:background 0.15s;" onmouseover="if(!\${isSelected})this.style.background='#F3F4F6'" onmouseout="if(!\${isSelected})this.style.background='transparent'">
        <span style="color:\${isSelected ? '#C2410C' : '#374151'}; font-weight:\${isSelected ? '600' : '400'};">\${o.label}</span>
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

  trigger.addEventListener('click', (e) => {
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
    dropdown.style.display = 'block';
    renderDropdownItems(e.target.value);
  });
};`;

appJs = appJs.replace(
  /window\.initEmbeddedAssignTask\s*=\s*async\s*function[\s\S]*?searchInput\.addEventListener\('input'[\s\S]*?\};\s*\};/m,
  cleanAssignTaskCode
);

// Ensure #wizard-assign has min-height and overflow:visible
appJs = appJs.replace(
  /<div id="wizard-assign" class="wizard-content" style="display:none;">/g,
  '<div id="wizard-assign" class="wizard-content" style="display:none; min-height:260px; overflow:visible !important;">'
);

// Bump version in index.html to v=1007
indexHtml = indexHtml.replace(/style\.css\?v=\d+/g, 'style.css?v=1007');
indexHtml = indexHtml.replace(/app\.js\?v=\d+/g, 'app.js?v=1007');
indexHtml = indexHtml.replace(/config\.js\?v=\d+/g, 'config.js?v=1007');
indexHtml = indexHtml.replace(/i18n\.js\?v=\d+/g, 'i18n.js?v=1007');
indexHtml = indexHtml.replace(/notifications\.js\?v=\d+/g, 'notifications.js?v=1007');
indexHtml = indexHtml.replace(/dashboard\.js\?v=\d+/g, 'dashboard.js?v=1007');
fs.writeFileSync('public/index.html', indexHtml);
console.log('1. Bumped index.html to v=1007');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('2. Successfully validated and updated app.js!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
