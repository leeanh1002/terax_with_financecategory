const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// 1. EMBEDDED ASSIGN TASK WIZARD BUILDER
// =========================================================================
const embeddedAssignTaskFn = `
// ============================================================
// EMBEDDED ASSIGN TASK COMPONENT FOR ADD REQUEST WIZARD
// ============================================================
window.initEmbeddedAssignTask = async function(containerId = 'embedded-assign-task-wizard-container') {
  const container = document.getElementById(containerId);
  if (!container) return;

  // Prevent re-rendering if already initialized
  if (container.dataset.initialized === 'true' && container.querySelector('.multiselect-trigger')) {
    return;
  }

  let employees = [];
  try {
    employees = await getSelectOptions('employee');
  } catch (e) {
    console.warn("Failed to load employees for embedded assign task:", e);
  }

  const reqDescEl = document.getElementById('f-description');
  const defaultDesc = reqDescEl ? reqDescEl.value.trim() : '';

  container.dataset.initialized = 'true';
  container.innerHTML = \`
    <div style="display:flex; flex-direction:column; gap:16px; font-family:'Inter', sans-serif;">
      <div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:12px 16px;">
        <h4 style="margin:0 0 4px 0; font-size:13px; font-weight:700; color:#1E293B; display:flex; align-items:center; gap:6px;">
          <span class="material-symbols-rounded" style="color:#F97316; font-size:18px;">assignment_add</span> Giao việc cho nhân viên (Assign Tasks)
        </h4>
        <p style="margin:0; font-size:12px; color:#64748B;">Chọn các nhân viên phụ trách thực hiện task con cho yêu cầu này và gán hạn chót/mô tả cụ thể.</p>
      </div>

      <div>
        <label style="display:block; font-size:12px; font-weight:600; color:#1E293B; margin-bottom:6px;">SELECT ASSIGNEES (Chọn nhân viên giao việc) <span style="color:#EF4444;">*</span></label>
        <div class="searchable-multiselect-container" style="position: relative; width: 100%;">
          <div class="multiselect-trigger" style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 36px; padding: 4px 10px; cursor: pointer; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 6px; box-sizing: border-box;">
            <div class="selected-pills" style="display: flex; flex-wrap: wrap; gap: 4px;"></div>
            <input type="text" class="multiselect-search-input" placeholder="Type name or email to select..." style="border: none; outline: none; background: transparent; flex: 1; min-width: 140px; font-size: 12.5px; padding: 0; margin: 0; height: 26px; color: #1E293B; font-family: inherit;" autocomplete="off" />
            <span class="material-symbols-rounded" style="color: #94A3B8; margin-left: auto; font-size: 18px; pointer-events: none;">arrow_drop_down</span>
          </div>
          <div class="multiselect-dropdown-list" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 6px; margin-top: 4px; max-height: 180px; overflow-y: auto; z-index: 10000; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); box-sizing: border-box; text-align: left;">
          </div>
        </div>
      </div>

      <!-- Dynamic Assignee Cards Container -->
      <div id="atm-assignees-container" style="display:flex; flex-direction:column; gap:12px;"></div>
    </div>
  \`;

  const trigger = container.querySelector('.multiselect-trigger');
  const searchInput = container.querySelector('.multiselect-search-input');
  const dropdownList = container.querySelector('.multiselect-dropdown-list');
  const pillsContainer = container.querySelector('.selected-pills');
  const assigneesContainer = container.querySelector('#atm-assignees-container');

  const selectedEmployees = new Set();

  const resolvedOptions = employees.map(emp => {
    return {
      value: String(emp.employee_id || emp.email),
      label: typeof formatEmployeeLabel === 'function' ? formatEmployeeLabel(emp) : (emp.full_name || emp.email)
    };
  });

  const renderDropdownItems = (filterText = '') => {
    dropdownList.innerHTML = '';
    const q = filterText.toLowerCase();
    const filtered = resolvedOptions.filter(o => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));

    if (filtered.length === 0) {
      dropdownList.innerHTML = '<div style="padding: 10px 12px; color: #94A3B8; font-size: 12px; text-align:center;">No employees found</div>';
      return;
    }

    filtered.forEach(opt => {
      const isSelected = selectedEmployees.has(opt.value);
      const item = document.createElement('div');
      item.className = 'multiselect-dropdown-item';
      item.style.cssText = 'padding: 8px 12px; cursor: pointer; font-size: 12.5px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #F1F5F9; color: #1E293B;';
      if (isSelected) item.style.backgroundColor = '#EFF6FF';

      item.innerHTML = \`
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1; padding-right:8px;">\${escapeHTML(opt.label)}</span>
        \${isSelected ? '<span class="material-symbols-rounded" style="color: #2563EB; font-size: 16px;">check</span>' : ''}
      \`;

      item.addEventListener('mouseenter', () => {
        if (!isSelected) item.style.backgroundColor = '#F8FAFC';
      });
      item.addEventListener('mouseleave', () => {
        if (!isSelected) item.style.backgroundColor = 'transparent';
      });

      item.addEventListener('click', (e) => {
        e.stopPropagation();
        if (selectedEmployees.has(opt.value)) {
          selectedEmployees.delete(opt.value);
        } else {
          selectedEmployees.add(opt.value);
        }
        renderPills();
        renderDropdownItems(searchInput.value.trim());
        searchInput.focus();
      });

      dropdownList.appendChild(item);
    });
  };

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
        const currentReqDesc = (document.getElementById('f-description')?.value || defaultDesc || '').trim();
        const card = document.createElement('div');
        card.className = 'assignee-card';
        card.setAttribute('data-employee-id', val);
        card.style.cssText = 'border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px; background: #FFFFFF; display: flex; flex-direction: column; gap: 10px; position: relative; box-shadow: 0 1px 2px rgba(0,0,0,0.03);';
        card.innerHTML = \`
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #F1F5F9; padding-bottom: 6px;">
            <span style="font-weight: 700; font-size: 12.5px; color: #1E293B; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1; padding-right:8px; display:flex; align-items:center; gap:6px;">
              <span class="material-symbols-rounded" style="color:#2563EB; font-size:16px;">person</span> \${escapeHTML(label)}
            </span>
            <button type="button" class="remove-assignee-card-btn" style="background: none; border: none; cursor: pointer; color: #EF4444; padding: 2px; display: inline-flex; flex-shrink: 0;" title="Remove employee"><span class="material-symbols-rounded" style="font-size: 16px;">delete</span></button>
          </div>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
            <div>
              <label style="display:block; font-size:11px; font-weight:600; color:#64748B; margin-bottom:4px;">DEADLINE</label>
              <input type="date" class="assignee-deadline form-input" min="\${new Date().toISOString().split('T')[0]}" style="width:100%; height:28px; padding:0 8px; border:1px solid #CBD5E1; border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; background:#FFFFFF; color:#1E293B;" />
            </div>

            <div>
              <label style="display:block; font-size:11px; font-weight:600; color:#64748B; margin-bottom:4px;">TASK INFO LINK</label>
              <input type="text" class="assignee-info-link form-input" style="width:100%; height:28px; padding:0 8px; border:1px solid #CBD5E1; border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; background:#FFFFFF; color:#1E293B;" placeholder="https://..." />
            </div>
          </div>

          <div>
            <label style="display:block; font-size:11px; font-weight:600; color:#64748B; margin-bottom:4px;">TASK DESCRIPTION <span style="color:#EF4444;">*</span></label>
            <textarea class="assignee-description" style="width:100%; height:50px; padding:6px 8px; border:1px solid #CBD5E1; border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; resize:none; background:#FFFFFF; color:#1E293B;" placeholder="Enter specific task instructions for this assignee...">\${escapeHTML(currentReqDesc)}</textarea>
          </div>
        \`;

        card.querySelector('.remove-assignee-card-btn').addEventListener('click', () => {
          selectedEmployees.delete(val);
          renderPills();
          renderDropdownItems(searchInput.value.trim());
        });

        assigneesContainer.appendChild(card);
      }
    });
  };

  trigger.addEventListener('click', () => {
    const isHidden = dropdownList.style.display === 'none';
    if (isHidden) {
      renderDropdownItems(searchInput.value.trim());
      dropdownList.style.display = 'block';
      searchInput.focus();
    } else {
      dropdownList.style.display = 'none';
    }
  });

  searchInput.addEventListener('input', (e) => {
    dropdownList.style.display = 'block';
    renderDropdownItems(e.target.value.trim());
  });

  document.addEventListener('click', (e) => {
    if (!container.contains(e.target)) {
      dropdownList.style.display = 'none';
    }
  });
};
`;

if (!appJs.includes('window.initEmbeddedAssignTask =')) {
  appJs += '\n\n' + embeddedAssignTaskFn;
}

// =========================================================================
// 2. SWITCH WIZARD TAB & INITIALIZATION
// =========================================================================
const switchWizardTabFn = `
window.switchWizardTab = function(tabName) {
  document.querySelectorAll('.wizard-tab').forEach(btn => {
    btn.classList.remove('active');
    btn.style.color = '#64748B';
    btn.style.borderBottomColor = 'transparent';
    btn.style.fontWeight = '500';
  });
  document.querySelectorAll('.wizard-content').forEach(pane => {
    pane.style.display = 'none';
    pane.classList.remove('active');
  });

  const activeBtn = document.querySelector(\`.wizard-tab[onclick*="\${tabName}"]\`);
  if (activeBtn) {
    activeBtn.classList.add('active');
    activeBtn.style.color = '#111827';
    activeBtn.style.borderBottomColor = '#3B82F6';
    activeBtn.style.fontWeight = '600';
  }

  const activePane = document.getElementById(\`wizard-\${tabName}\`);
  if (activePane) {
    activePane.style.display = 'block';
    activePane.classList.add('active');
  }

  if (tabName === 'assign' && window.initEmbeddedAssignTask) {
    window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
  }
};
`;

if (!appJs.includes('window.switchWizardTab =')) {
  appJs += '\n\n' + switchWizardTabFn;
}

// =========================================================================
// 3. STANDARDIZE DASHBOARD VIEW LAYOUT & SEARCH (INVOICE VIEW PARITY)
// =========================================================================
const renderDashboardViewReplacement = `function renderDashboardView(viewKey, data) {
  const meta = DASHBOARD_META[viewKey];
  const content = document.getElementById('content');

  // Build status cards matching invoice view proportions
  const statusCards = buildStatusCards(viewKey, data);
  updateGlobalStatusCards(statusCards);

  // Build filter sidebar
  const filterSidebar = buildFilterSidebar(viewKey, data);

  content.innerHTML = \`
    <div class="view active" id="view-\${viewKey}" style="display: flex; flex-direction: column; height: 100%; overflow: hidden; background: #FFFFFF; font-family: 'Inter', sans-serif;">
      <!-- Standardized Search Header (matches Invoice View) -->
      <div class="dv-search-header" style="padding: 10px 16px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #E5E7EB; background: #FFFFFF; flex-shrink: 0; box-sizing: border-box;">
        <div style="position: relative; flex: 1; min-width: 200px;">
          <span class="material-symbols-rounded" style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: 18px; color: #6B7280; pointer-events: none;">search</span>
          <input type="text" id="dv-search-input-\${viewKey}" class="form-input search-input" placeholder="Search requests by policy, requester, owner, description..." value="\${moduleStates[viewKey]?.search || ''}" oninput="filterDashboardTable('\${viewKey}', this.value)" style="padding: 0 12px 0 34px; width: 100%; border-radius: 6px; border: 1px solid #E5E7EB; height: 28px; font-size: 13px; font-family: 'Inter', sans-serif; color: #111827; background: #FFFFFF; box-sizing: border-box;" />
        </div>
        <!-- Standardized Table Actions Inline -->
        <div class="table-actions-wrapper" id="table-actions-\${viewKey}" style="display:flex; gap:8px; align-items:center;">
          <button class="btn table-filter-sidebar-toggle" id="dashboard-filter-toggle-\${viewKey}" type="button" aria-expanded="\${!window.dashboardFilterSidebarHidden[viewKey]}" onclick="toggleDashboardFilterSidebar('\${viewKey}')" style="height:28px !important; display:inline-flex; align-items:center; gap:4px; font-size:13px;"><span class="material-symbols-rounded" style="font-size:16px;">filter_list</span><span class="dashboard-filter-toggle-label">\${window.dashboardFilterSidebarHidden[viewKey] ? t('table.show_filter', 'Hiện filter') : t('table.hide_filter', 'Ẩn filter')}</span></button>
          \${isActionAllowed(viewKey, 'add') && !['my_approval', 'my_task', 'my_team'].includes(viewKey) ?
            \`<button class="btn btn-custom-action" onclick="openAddModal('request')" style="height:28px !important; display:inline-flex; align-items:center; gap:4px; font-size:13px; font-weight:600;"><span class="material-symbols-rounded" style="font-size:16px;">add</span><span>\${t('table.add', 'Add')}</span></button>\` : ''
          }
          <button class="btn btn-outline btn-sm" onclick="exportToCSV('\${viewKey}')" style="height:28px !important; display:inline-flex; align-items:center; gap:4px; font-size:13px;"><span class="material-symbols-rounded" style="font-size:14px;">upload</span> \${t('table.export', 'Export')}</button>
        </div>
      </div>

      <!-- Split Layout: Sidebar (left 260px) + Table Area (right) -->
      <div class="dv-main-layout" style="flex: 1; display: flex; min-height: 0; overflow: hidden; background: #ffffff; gap: 0;">
        <!-- Left Filter Sidebar -->
        <div class="dv-filter-sidebar \${window.dashboardFilterSidebarHidden[viewKey] ? 'is-hidden' : ''}" id="dashboard-filter-sidebar-\${viewKey}" style="width: 260px; flex-shrink: 0; background: #ffffff; border-right: 1px solid #E5E7EB; overflow-y: auto; display: flex; flex-direction: column; padding: 16px; box-sizing: border-box;">
          <div class="dv-filter-header" onclick="toggleMobileFilterSidebarCollapse('\${viewKey}', this)" style="display:flex; align-items:center; gap:6px; padding:2px 2px; font-size:12px; font-weight:700; color:#111827; border-bottom:1px solid #E5E7EB; flex-shrink:0; cursor:pointer; user-select:none; padding-bottom: 8px;">
            <span class="material-symbols-rounded" style="font-size:14px; color:#2563EB;">filter_list</span>
            <span style="font-family: 'Inter', sans-serif; text-transform: uppercase; font-size: 12px; letter-spacing: 0.5px;">Filters</span>
            <span id="dv-filter-collapse-btn" class="material-symbols-rounded" style="font-size:16px; color:#9CA3AF; transition: transform 0.2s; margin-left:4px;">expand_less</span>
            <button class="dv-filter-clear" onclick="event.stopPropagation(); clearDashboardFilters('\${viewKey}')" style="margin-left:auto; background:none; border:none; color:#2563EB; font-size:10px; font-weight:600; cursor:pointer; padding:2px 6px; border-radius:4px;">Clear all</button>
          </div>
          <div class="dv-filter-groups-container">
            \${filterSidebar}
          </div>
        </div>

        <!-- Right: Table Area -->
        <div style="flex: 1; display: flex; flex-direction: column; overflow: hidden; background: #ffffff;">
          <div class="dv-cards-list table-wrapper" id="dv-cards-list-\${viewKey}" style="flex:1; overflow-y:auto; overflow-x:auto !important; display: block !important; padding: 0 !important;">
            <!-- Table rendered here -->
          </div>
          <div id="dv-pagination-\${viewKey}" style="padding: 10px 16px; border-top: 1px solid #E5E7EB; display:flex; justify-content:space-between; align-items:center; background:#ffffff;">
            <!-- Pagination rendered here -->
          </div>
        </div>
      </div>

    </div>
  \`;
  currentDashboardPage = 1;
  applyDashboardFilters(viewKey);
}`;

appJs = appJs.replace(
  /function renderDashboardView\(viewKey, data\)\s*\{[\s\S]*?currentDashboardPage = 1;\s*applyDashboardFilters\(viewKey\);\s*\}/,
  renderDashboardViewReplacement
);

// Standardize buildStatusCards for dashboard views to match invoice status card style
appJs = appJs.replace(
  /let html = '<div class="dv-kpi-cards-row" style="display:flex; gap:12px; width: 100%; overflow-x: auto; padding-bottom: 2px;">';/,
  `let html = '<div class="dv-status-cards" style="display:flex; gap:12px; width: 100%; overflow-x: auto; padding-bottom: 2px;">';`
);

appJs = appJs.replace(
  /<div class="dv-kpi-card" style="flex:1; min-width:120px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow: 0 1px 2px rgba\(16,24,40,0.04\); border-bottom: 3px solid \${card.color}; transition: all 0.2s ease;">/g,
  `<div class="dv-status-card dv-kpi-card" style="flex:1; min-width:150px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow:0 1px 2px rgba(16,24,40,0.04); border-bottom:3px solid \${card.color};">`
);

// Validate with vm
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('STANDARDIZED DASHBOARD LAYOUT & EMBEDDED ASSIGN TASK BUILDER SUCCESSFULLY!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
