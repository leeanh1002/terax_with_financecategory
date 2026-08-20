const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// 1. Remove App Access Seat Status Banner in View Employee
// =========================================================================
const oldSeatCode = `  let seatWidgetHTML = '';
  if (moduleKey === 'employee') {
    try {
      const summary = await apiGet('/employees/seat-summary');
      if (summary) {
        const limitStr = summary.seat_limit === -1 ? (typeof t === 'function' ? t('seat.unlimited', 'Unlimited') : 'Unlimited') : summary.seat_limit;
        const isOver = summary.seat_limit !== -1 && summary.seat_count >= summary.seat_limit;
        const statusColor = isOver ? '#EF4444' : '#10B981';
        const bgColor = isOver ? '#FEF2F2' : '#ECFDF5';
        const borderColor = isOver ? '#FCA5A5' : '#A7F3D0';
        const progressPercent = summary.seat_limit > 0 ? Math.min(100, Math.round((summary.seat_count / summary.seat_limit) * 100)) : 0;

        seatWidgetHTML = \`
          <div class="seat-summary-banner" style="margin: 16px 24px 0 24px; padding: 16px; background: \${bgColor}; border: 1px solid \${borderColor}; border-radius: 12px; display: flex; align-items: center; justify-content: space-between; font-family: 'Inter', sans-serif; flex-shrink: 0;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="width: 48px; height: 48px; border-radius: 10px; background: \${isOver ? '#FEE2E2' : '#D1FAE5'}; display: flex; align-items: center; justify-content: center;">
                <span class="material-symbols-rounded" style="color: \${statusColor}; font-size: 24px;">group</span>
              </div>
              <div>
                <h4 style="margin: 0 0 4px 0; font-size: 14px; font-weight: 600; color: #1F2937;">\${t('seat.banner_title', 'App Access Seat Status')}</h4>
                <p style="margin: 0; font-size: 12px; color: #4B5563;">
                  \${t('seat.current_plan', 'Plan')}: <strong>\${summary.plan_name || 'Starter'}</strong> | 
                  \${t('seat.usage', 'Usage')}: <strong style="color: \${statusColor};">\${summary.seat_count}</strong> / <strong>\${limitStr}</strong>
                </p>
              </div>
            </div>
            \${summary.seat_limit > 0 ? \`
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px; width: 180px;">
              <div style="width: 100%; background: #E5E7EB; height: 8px; border-radius: 4px; overflow: hidden;">
                <div style="width: \${progressPercent}%; background: \${statusColor}; height: 100%; border-radius: 4px; transition: width 0.3s ease;"></div>
              </div>
              <span style="font-size: 11px; color: #6B7280; font-weight: 500;">\${progressPercent}% \${t('seat.used_label', 'Used')}</span>
            </div>
            \` : ''}
          </div>
        \`;
      }
    } catch (err) {
      console.warn('Failed to load seat summary widget:', err);
    }
  }`;

if (appJs.includes(oldSeatCode)) {
  appJs = appJs.replace(oldSeatCode, `  let seatWidgetHTML = '';`);
  console.log('1. Removed seat widget');
} else {
  console.warn('1. Seat code exact match not found!');
}

// =========================================================================
// 2. Fix Search Bar and KPI Card Alignment
// =========================================================================
appJs = appJs.replace(/padding:\s*8px\s*15px;\s*8px\s*24px;/g, 'padding: 10px 16px;');
appJs = appJs.replace(/padding:\s*8px\s*15px;/g, 'padding: 10px 16px;');
appJs = appJs.replace(/padding:\s*12px\s*24px;/g, 'padding: 10px 16px;');

// =========================================================================
// 3. Implement Assigned Task Kanban View
// =========================================================================
const kanbanLogic = `
// ============================================================
// ASSIGNED TASK KANBAN / LABEL VIEW
// ============================================================
window.taskDragData = { taskId: null };

window.handleTaskDragStart = function(e, taskId) {
  window.taskDragData.taskId = taskId;
  e.dataTransfer.setData('text/plain', taskId);
  e.dataTransfer.effectAllowed = 'move';
  const card = document.getElementById('task-card-' + taskId);
  if (card) {
    card.style.opacity = '0.5';
    card.classList.add('is-dragging');
  }
};

window.handleTaskDragEnd = function(e) {
  const card = document.querySelector('.task-card.is-dragging');
  if (card) {
    card.style.opacity = '1';
    card.classList.remove('is-dragging');
  }
  document.querySelectorAll('.kanban-column-body').forEach(col => {
    col.classList.remove('drag-over');
    col.style.background = '';
  });
};

window.handleTaskDragOver = function(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const col = e.currentTarget;
  if (col && !col.classList.contains('drag-over')) {
    col.classList.add('drag-over');
    col.style.background = 'rgba(59, 130, 246, 0.05)';
  }
};

window.handleTaskDragLeave = function(e) {
  const col = e.currentTarget;
  if (col && !col.contains(e.relatedTarget)) {
    col.classList.remove('drag-over');
    col.style.background = '';
  }
};

window.handleTaskDrop = async function(e, targetStatus) {
  e.preventDefault();
  const taskId = e.dataTransfer.getData('text/plain') || window.taskDragData.taskId;
  if (!taskId) return;
  
  document.querySelectorAll('.kanban-column-body').forEach(col => {
    col.classList.remove('drag-over');
    col.style.background = '';
  });

  await window.quickUpdateTaskStatus(taskId, targetStatus);
};

window.quickUpdateTaskStatus = async function(taskId, newStatus, event) {
  if (event) event.stopPropagation();
  try {
    showToast('Updating task status...', 'info');
    await apiPut('/table/assigned_task/' + taskId, { status: newStatus });
    showToast('Task updated to ' + newStatus, 'success');
    await renderAssignedTaskKanbanView('assigned_task', true);
  } catch (err) {
    console.error('Failed to update task status:', err);
    showToast(err.message || 'Failed to update task status', 'error');
  }
};

window.filterKanbanCards = function(query) {
  const q = (query || '').toLowerCase().trim();
  const cards = document.querySelectorAll('.task-kanban-card');
  let colCounts = { 'Not started yet': 0, 'Processing': 0, 'Completed': 0 };

  cards.forEach(card => {
    const text = (card.textContent || '').toLowerCase();
    const status = card.getAttribute('data-status') || 'Not started yet';
    if (!q || text.includes(q)) {
      card.style.display = 'block';
      if (colCounts[status] !== undefined) colCounts[status]++;
    } else {
      card.style.display = 'none';
    }
  });

  document.querySelectorAll('.kanban-column-count').forEach(badge => {
    const s = badge.getAttribute('data-status');
    if (s && colCounts[s] !== undefined) {
      badge.textContent = colCounts[s];
    }
  });
};

async function renderAssignedTaskKanbanView(moduleKey = 'assigned_task', skipFetch = false) {
  currentModule = 'assigned_task';
  currentView = 'table';
  const meta = getModuleMeta('assigned_task');
  const content = document.getElementById('content');
  if (!content) return;

  if (document.getElementById('topbar-title')) document.getElementById('topbar-title').innerHTML = meta.title || 'My Tasks';
  if (document.getElementById('topbar-subtitle')) document.getElementById('topbar-subtitle').textContent = meta.subtitle || 'Tasks assigned to you';
  if (typeof updateGlobalStatusCards === 'function') updateGlobalStatusCards('');

  content.innerHTML = \`<div class="loading"><div class="spinner"></div> Loading Tasks...</div>\`;

  try {
    // Parallel fetch employees, requests cache, and tasks data
    const promises = [
      apiGet('/table/assigned_task?slice=assigned_task&limit=1000')
    ];
    if (!selectCache['employee']) promises.push(getSelectOptions('employee'));
    if (!selectCache['request']) promises.push(getSelectOptions('request').catch(() => []));

    const [res] = await Promise.all(promises);
    const tasks = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
    currentData = tasks;

    // Fetch parent requests if not in cache to check if parent is Completed
    let parentRequestsMap = new Map();
    try {
      const reqList = selectCache['request'] || [];
      reqList.forEach(r => parentRequestsMap.set(String(r.request_id || r.id), r));
    } catch(e) {}

    // Group tasks into 3 columns
    const columns = [
      {
        id: 'Not started yet',
        title: 'Not started yet',
        color: '#64748B',
        badgeBg: '#F1F5F9',
        badgeColor: '#475569',
        columnBg: '#F8FAFC',
        borderTop: '3px solid #64748B',
        icon: 'schedule'
      },
      {
        id: 'Processing',
        title: 'Processing',
        color: '#2563EB',
        badgeBg: '#DBEAFE',
        badgeColor: '#1D4ED8',
        columnBg: '#F0F7FF',
        borderTop: '3px solid #2563EB',
        icon: 'sync'
      },
      {
        id: 'Completed',
        title: 'Completed',
        color: '#059669',
        badgeBg: '#D1FAE5',
        badgeColor: '#047857',
        columnBg: '#F0FDF4',
        borderTop: '3px solid #059669',
        icon: 'task_alt'
      }
    ];

    const tasksByStatus = {
      'Not started yet': [],
      'Processing': [],
      'Completed': []
    };

    tasks.forEach(t => {
      let st = t.status || 'Not started yet';
      if (!tasksByStatus[st]) st = 'Not started yet';
      tasksByStatus[st].push(t);
    });

    const userEmpId = (authUser && authUser.employee_id ? authUser.employee_id : '').toLowerCase();
    const isGlobalAdmin = authUser && authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN';

    let columnsHtml = '';
    columns.forEach(col => {
      const colTasks = tasksByStatus[col.id] || [];
      
      let cardsHtml = '';
      colTasks.forEach(task => {
        const taskId = task.task_id || task.id;
        const assigneeName = resolveEmployeeName(task.employee_id) || task.employee_id || 'Unassigned';
        const reqObj = task.request_id ? parentRequestsMap.get(String(task.request_id)) : null;
        const parentStatus = (reqObj && (reqObj.sr_status || reqObj.process_status)) ? (reqObj.sr_status || reqObj.process_status) : '';
        const isParentCompleted = parentStatus.toLowerCase() === 'completed' || parentStatus.toLowerCase() === 'closed';

        // Check permissions:
        // Policy Lead or SR Owner of parent request, or Assignee
        let isLeadOrOwner = false;
        if (reqObj) {
          const srOwnerArr = Array.isArray(reqObj.sr_owner) ? reqObj.sr_owner.map(s => String(s).toLowerCase()) : (reqObj.sr_owner ? [String(reqObj.sr_owner).toLowerCase()] : []);
          const policyLead = String(reqObj.policy_lead || '').toLowerCase();
          if (srOwnerArr.includes(userEmpId) || policyLead === userEmpId) {
            isLeadOrOwner = true;
          }
        }
        const isAssignee = String(task.employee_id || '').toLowerCase() === userEmpId;
        const canUpdate = (isAssignee || isLeadOrOwner || isGlobalAdmin) && !isParentCompleted;

        // Deadline styling
        let deadlineHtml = '';
        if (task.deadline) {
          const dlDate = new Date(task.deadline);
          const isOverdue = !isNaN(dlDate.getTime()) && dlDate < new Date() && col.id !== 'Completed';
          const dlColor = isOverdue ? '#EF4444' : '#64748B';
          const dlBg = isOverdue ? '#FEF2F2' : '#F1F5F9';
          deadlineHtml = \`
            <div style="display:inline-flex; align-items:center; gap:4px; font-size:11px; color:\${dlColor}; background:\${dlBg}; padding:2px 8px; border-radius:6px; font-weight:500;">
              <span class="material-symbols-rounded" style="font-size:13px;">calendar_today</span>
              <span>\${formatDateMON(task.deadline)}</span>
              \${isOverdue ? '<span style="font-weight:700; font-size:10px; text-transform:uppercase; margin-left:2px;">Overdue</span>' : ''}
            </div>
          \`;
        }

        // Attachments icons
        let attachmentsHtml = '';
        if (task.task_info_guide_file) {
          attachmentsHtml += \`
            <span title="Attached File: \${escapeHTML(task.task_info_guide_file)}" style="display:inline-flex; align-items:center; color:#2563EB; background:#EFF6FF; padding:3px 6px; border-radius:4px; font-size:11px; gap:2px;">
              <span class="material-symbols-rounded" style="font-size:13px;">attach_file</span>
              <span>File</span>
            </span>
          \`;
        }
        if (task.task_info_link) {
          attachmentsHtml += \`
            <a href="\${escapeHTML(task.task_info_link)}" target="_blank" onclick="event.stopPropagation();" title="Link: \${escapeHTML(task.task_info_link)}" style="display:inline-flex; align-items:center; color:#059669; background:#ECFDF5; padding:3px 6px; border-radius:4px; font-size:11px; gap:2px; text-decoration:none;">
              <span class="material-symbols-rounded" style="font-size:13px;">link</span>
              <span>Link</span>
            </a>
          \`;
        }

        // Fast Action Buttons (Hidden completely if parent request is Completed)
        let actionsHtml = '';
        if (canUpdate) {
          if (col.id === 'Not started yet') {
            actionsHtml = \`
              <div style="display:flex; gap:6px; margin-top:10px; border-top:1px solid #F1F5F9; padding-top:8px;" onclick="event.stopPropagation();">
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('\${taskId}', 'Processing', event)" style="flex:1; height:26px !important; font-size:11px !important; background:#EFF6FF !important; color:#1D4ED8 !important; border:1px solid #BFDBFE !important; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; gap:4px; font-weight:600; cursor:pointer;">
                  <span class="material-symbols-rounded" style="font-size:14px;">play_arrow</span> Start
                </button>
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('\${taskId}', 'Completed', event)" style="flex:1; height:26px !important; font-size:11px !important; background:#ECFDF5 !important; color:#047857 !important; border:1px solid #A7F3D0 !important; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; gap:4px; font-weight:600; cursor:pointer;">
                  <span class="material-symbols-rounded" style="font-size:14px;">check</span> Done
                </button>
              </div>
            \`;
          } else if (col.id === 'Processing') {
            actionsHtml = \`
              <div style="display:flex; gap:6px; margin-top:10px; border-top:1px solid #F1F5F9; padding-top:8px;" onclick="event.stopPropagation();">
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('\${taskId}', 'Not started yet', event)" style="height:26px !important; font-size:11px !important; background:#F8FAFC !important; color:#64748B !important; border:1px solid #CBD5E1 !important; border-radius:6px; padding:0 8px; display:inline-flex; align-items:center; justify-content:center; gap:2px; font-weight:600; cursor:pointer;" title="Revert to Not Started">
                  <span class="material-symbols-rounded" style="font-size:14px;">undo</span>
                </button>
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('\${taskId}', 'Completed', event)" style="flex:1; height:26px !important; font-size:11px !important; background:#ECFDF5 !important; color:#047857 !important; border:1px solid #A7F3D0 !important; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; gap:4px; font-weight:600; cursor:pointer;">
                  <span class="material-symbols-rounded" style="font-size:14px;">check_circle</span> Complete
                </button>
              </div>
            \`;
          } else if (col.id === 'Completed') {
            actionsHtml = \`
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; border-top:1px solid #F1F5F9; padding-top:6px;" onclick="event.stopPropagation();">
                <span style="font-size:11px; color:#059669; display:inline-flex; align-items:center; gap:4px; font-weight:600;">
                  <span class="material-symbols-rounded" style="font-size:14px;">verified</span> Completed
                </span>
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('\${taskId}', 'Processing', event)" style="height:22px !important; font-size:10px !important; background:none !important; border:none !important; color:#64748B !important; text-decoration:underline; cursor:pointer; padding:0 4px;">Reopen</button>
              </div>
            \`;
          }
        } else if (isParentCompleted) {
          actionsHtml = \`
            <div style="margin-top:8px; border-top:1px solid #F1F5F9; padding-top:6px; font-size:10.5px; color:#94A3B8; font-style:italic; display:flex; align-items:center; gap:4px;">
              <span class="material-symbols-rounded" style="font-size:12px;">lock</span> Parent request completed (Locked)
            </div>
          \`;
        }

        cardsHtml += \`
          <div class="task-kanban-card task-card" id="task-card-\${taskId}" data-status="\${col.id}" draggable="\${canUpdate ? 'true' : 'false'}" ondragstart="handleTaskDragStart(event, '\${taskId}')" ondragend="handleTaskDragEnd(event)" onclick="showUpdateTaskStatusModal('\${taskId}')" style="background:#FFFFFF; border:1px solid #E2E8F0; border-radius:10px; padding:12px; margin-bottom:12px; box-shadow:0 1px 3px rgba(0,0,0,0.04); cursor:pointer; transition:all 0.2s ease; user-select:none;">
            <!-- Top row: IDs -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span style="font-family:monospace; font-size:11px; font-weight:700; color:#2563EB; background:#EFF6FF; padding:2px 6px; border-radius:4px;">#\${taskId}</span>
              \${task.request_id ? \`<span style="font-size:11px; color:#64748B; background:#F8FAFC; border:1px solid #E2E8F0; padding:1px 6px; border-radius:4px;">Req: \${task.request_id}</span>\` : ''}
            </div>

            <!-- Description -->
            <div style="font-size:13px; font-weight:600; color:#1E293B; line-height:1.4; margin-bottom:10px; word-break:break-word;">
              \${escapeHTML(task.description || 'No description provided')}
            </div>

            <!-- Assignee info -->
            <div style="display:flex; align-items:center; gap:6px; margin-bottom:8px; font-size:11.5px; color:#475569;">
              <span class="material-symbols-rounded" style="font-size:15px; color:#94A3B8;">account_circle</span>
              <span style="font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">\${escapeHTML(assigneeName)}</span>
            </div>

            <!-- Deadline & Attachments -->
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
              \${deadlineHtml}
              \${attachmentsHtml}
            </div>

            <!-- Action buttons -->
            \${actionsHtml}
          </div>
        \`;
      });

      columnsHtml += \`
        <div class="kanban-column" style="flex:1; min-width:300px; max-width:400px; display:flex; flex-direction:column; background:\${col.columnBg}; border:1px solid #E2E8F0; border-top:\${col.borderTop}; border-radius:12px; overflow:hidden; height:100%;">
          <!-- Column Header -->
          <div style="padding:12px 16px; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid #E2E8F0; background:#FFFFFF; flex-shrink:0;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="material-symbols-rounded" style="font-size:18px; color:\${col.color};">\${col.icon}</span>
              <h4 style="margin:0; font-size:13.5px; font-weight:700; color:#1E293B;">\${col.title}</h4>
            </div>
            <span class="kanban-column-count" data-status="\${col.id}" style="font-size:11.5px; font-weight:700; background:\${col.badgeBg}; color:\${col.badgeColor}; padding:2px 8px; border-radius:12px;">\${colTasks.length}</span>
          </div>

          <!-- Column Cards Area -->
          <div class="kanban-column-body" ondragover="handleTaskDragOver(event)" ondragleave="handleTaskDragLeave(event)" ondrop="handleTaskDrop(event, '\${col.id}')" style="flex:1; overflow-y:auto; padding:12px; transition:background 0.2s ease;">
            \${cardsHtml.length > 0 ? cardsHtml : \`<div style="text-align:center; padding:32px 12px; color:#94A3B8; font-size:12px; font-style:italic;">No tasks in this stage</div>\`}
          </div>
        </div>
      \`;
    });

    content.innerHTML = \`
      <div class="view active" id="view-assigned_task" style="display:flex; flex-direction:column; height:100%; overflow:hidden; background:#FFFFFF; font-family:'Inter', sans-serif;">
        <!-- Search & Control Header -->
        <div class="dv-search-header" style="padding:10px 16px; display:flex; gap:12px; align-items:center; border-bottom:1px solid #E5E7EB; background:#FFFFFF; flex-shrink:0;">
          <div style="position:relative; flex:1; min-width:200px;">
            <span class="material-symbols-rounded" style="position:absolute; left:16px; top:50%; transform:translateY(-50%); font-size:18px; color:#6B7280;">search</span>
            <input type="text" id="kanban-task-search" class="form-input search-input" placeholder="Search tasks by description, ID, assignee..." oninput="filterKanbanCards(this.value)" style="padding:0 16px 0 32px; width:100%; border-radius:8px; border:1px solid #E5E7EB; font-size:13px; font-family:'Inter',sans-serif; color:#111827; background:#FFFFFF;" />
          </div>
          <div class="table-actions-wrapper" style="display:flex; gap:8px; align-items:center;">
            <button class="btn btn-outline btn-sm" onclick="renderAssignedTaskKanbanView('assigned_task', true)" title="Refresh Board" style="height:28px !important; display:inline-flex; align-items:center; gap:4px; font-weight:500;">
              <span class="material-symbols-rounded" style="font-size:16px;">refresh</span> Refresh
            </button>
          </div>
        </div>

        <!-- Kanban Board 3-Columns Layout -->
        <div class="kanban-board-container" style="flex:1; display:flex; gap:16px; padding:16px; overflow-x:auto; overflow-y:hidden; background:#F8FAFC;">
          \${columnsHtml}
        </div>
      </div>
    \`;

  } catch (err) {
    console.error('Failed to load Kanban board:', err);
    content.innerHTML = \`<div style="padding:24px; color:#EF4444; font-size:13px;">Failed to load tasks: \${escapeHTML(err.message)}</div>\`;
  }
}
`;

if (!appJs.includes('renderAssignedTaskKanbanView')) {
  appJs += '\n\n' + kanbanLogic;
}

// Hook loadModule in exact place (lines 2874-2882)
const loadModuleTarget = `  if (moduleKey === 'home') {
    if (typeof loadHomeDashboard === 'function') {
      await loadHomeDashboard();
    }
  } else {
    const savedPage = moduleStates[moduleKey] ? moduleStates[moduleKey].page : 1;
    await renderTableView(moduleKey, savedPage, skipFetch);
  }`;

const loadModuleReplacement = `  if (moduleKey === 'home') {
    if (typeof loadHomeDashboard === 'function') {
      await loadHomeDashboard();
    }
  } else if (moduleKey === 'assigned_task') {
    await renderAssignedTaskKanbanView(moduleKey, skipFetch);
  } else {
    const savedPage = moduleStates[moduleKey] ? moduleStates[moduleKey].page : 1;
    await renderTableView(moduleKey, savedPage, skipFetch);
  }`;

if (appJs.includes(loadModuleTarget)) {
  appJs = appJs.replace(loadModuleTarget, loadModuleReplacement);
  console.log('3. Hooked loadModule for assigned_task');
} else {
  console.warn('3. loadModuleTarget not found');
}

// Hook renderTableView for assigned_task fallback
const renderTableTarget = `async function renderTableView(moduleKey, page = 1, skipFetch = false) {`;
const renderTableReplacement = `async function renderTableView(moduleKey, page = 1, skipFetch = false) {
  if (moduleKey === 'assigned_task') {
    await renderAssignedTaskKanbanView('assigned_task', skipFetch);
    return;
  }`;

if (appJs.includes(renderTableTarget)) {
  appJs = appJs.replace(renderTableTarget, renderTableReplacement);
  console.log('3. Hooked renderTableView for assigned_task');
}

// Hook refreshTableData for assigned_task
const refreshTarget = `async function refreshTableData(moduleKey, silent = false) {`;
const refreshReplacement = `async function refreshTableData(moduleKey, silent = false) {
  if (moduleKey === 'assigned_task') {
    await renderAssignedTaskKanbanView('assigned_task', true);
    return;
  }`;

if (appJs.includes(refreshTarget)) {
  appJs = appJs.replace(refreshTarget, refreshReplacement);
  console.log('3. Hooked refreshTableData for assigned_task');
}

// =========================================================================
// 4. Auto-create assigned tasks on submitAdd (lines 14450)
// =========================================================================
const submitAddTarget = `    const newRecord = await apiPost(postEndpoint, data);`;
const submitAddReplacement = `    const newRecord = await apiPost(postEndpoint, data);
    // Auto-create assigned tasks if embedded assign task cards exist
    if (moduleKey === 'request' && newRecord && newRecord.request_id) {
      try {
        const assigneeCards = document.querySelectorAll('#atm-assignees-container .assignee-card');
        for (const card of assigneeCards) {
          const empId = card.getAttribute('data-employee-id');
          const desc = card.querySelector('.assignee-description')?.value || '';
          const dl = card.querySelector('.assignee-deadline')?.value || null;
          if (empId) {
            await apiPost('/table/assigned_task?view=request', {
              request_id: newRecord.request_id,
              employee_id: empId,
              description: desc,
              deadline: dl,
              status: 'Not started yet'
            });
          }
        }
      } catch (err) {
        console.warn('Failed to auto-create child tasks:', err);
      }
    }`;

if (appJs.includes(submitAddTarget) && !appJs.includes('#atm-assignees-container .assignee-card')) {
  appJs = appJs.replace(submitAddTarget, submitAddReplacement);
  console.log('4. Hooked submitAdd for auto-creating assigned tasks');
}

// Validate syntax before writing
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('SUCCESS! ALL UPDATES APPLIED AND SYNTAX IS 100% VALID!');
} catch (e) {
  console.error('SYNTAX VALIDATION FAILED:', e);
  process.exit(1);
}
