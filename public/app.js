
/* ============================================================
   CRC APP - Main JavaScript Application
   ============================================================ */

const API_BASE = '/api';

window.onerror = function (message, source, lineno, colno, error) {
  fetch('/api/debug-log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'onerror', message, source, lineno, colno, error: error ? error.stack : null })
  }).catch(() => { });
};
window.addEventListener('unhandledrejection', function (event) {
  fetch('/api/debug-log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'unhandledrejection', message: String(event.reason), error: event.reason ? event.reason.stack : null })
  }).catch(() => { });
});

// --- Debounce Helper ---
function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

const SERVER_SEARCH_MODULES = new Set(['employee', 'employee_active', 'payment', 'invoice', 'request', 'service', 'asset', 'mtr', 'account', 'request_activity_log', 'finance', 'contract', 'action_rules']);

function isServerSearchModule(moduleKey) {
  return SERVER_SEARCH_MODULES.has(moduleKey);
}

function sortFilterEntries(filterModuleKey, filterKey, entries) {
  if (filterKey === 'fy') {
    return entries.sort(([a], [b]) => {
      const yearA = parseInt(String(a).match(/\d{4}/)?.[0] || '0', 10);
      const yearB = parseInt(String(b).match(/\d{4}/)?.[0] || '0', 10);
      if (yearA !== yearB) return yearB - yearA;
      return String(b).localeCompare(String(a));
    });
  }

  // Sort by count descending. If counts are equal, sort alphabetically
  return entries.sort((a, b) => {
    const countA = a[1];
    const countB = b[1];
    if (countB !== countA) return countB - countA;
    return String(a[0]).localeCompare(String(b[0]), undefined, { numeric: true, sensitivity: 'base' });
  });
}

function getStickyTableColumnStyle(moduleKey, columnKey, isHeader, mod = null) {
  const background = isHeader ? '#f8fafc' : '#ffffff';
  const zIndex = isHeader ? 12 : 8;

  if ((moduleKey === 'employee' || moduleKey === 'employee_active') && columnKey === 'full_name') {
    return `position: sticky; left: 0; background: ${background}; z-index: ${zIndex}; border-right: 1px solid #E2E8F0; width: 240px; min-width: 240px; max-width: 240px;`;
  }

  if (moduleKey === 'payment' && columnKey === 'payment_description') {
    return `position: sticky; left: 60px; background: ${background}; z-index: ${isHeader ? 11 : 7}; border-right: 1px solid #E2E8F0; width: 395px; min-width: 395px; max-width: 395px;${isHeader ? '' : ' white-space: nowrap; overflow: hidden; text-overflow: ellipsis;'}`;
  }

  if (moduleKey === 'contract' && columnKey === 'contract_label') {
    return `position: sticky; left: 60px; background: ${background}; z-index: ${zIndex}; border-right: 1px solid #E2E8F0;`;
  }

  const leftPinnedColumns = {
    account: 'account_name',
    service: 'service_name',
    asset: 'asset_name',
    policy: 'policy_name'
  };
  if (leftPinnedColumns[moduleKey] === columnKey) {
    return `position: sticky; left: 0; background: ${background}; z-index: ${zIndex}; border-right: 1px solid #E2E8F0;`;
  }

  if (moduleKey === 'finance') {
    if (columnKey === 'finance_account_number') {
      const offsetLeft = mod && mod.hasRowActions ? 70 : 0;
      return `position: sticky; left: ${offsetLeft}px; background: ${background}; z-index: ${zIndex}; border-right: 1px solid #E2E8F0; width: 110px; min-width: 110px; max-width: 110px;`;
    }
    if (columnKey === 'finance_account_name') {
      const offsetLeft = mod && mod.hasRowActions ? 180 : 110;
      return `position: sticky; left: ${offsetLeft}px; background: ${background}; z-index: ${zIndex}; border-right: 1px solid #E2E8F0; width: 280px; min-width: 280px; max-width: 280px;${isHeader ? '' : ' white-space: nowrap; overflow: hidden; text-overflow: ellipsis;'}`;
    }
  }

  return '';
}

// --- Authentication Check ---
if (window.location.hash.includes('token=')) {
  const hashParams = new URLSearchParams(window.location.hash.substring(1));
  const token = hashParams.get('token');
  if (token) {
    localStorage.setItem('crc_token', token);
    const userParam = hashParams.get('user');
    if (userParam) {
      try {
        localStorage.setItem('crc_user', decodeURIComponent(userParam));
      } catch (e) { }
    }
    // Clean the hash from the URL to keep it clean
    window.history.replaceState(null, null, window.location.pathname + window.location.search);
  }
}

if (!localStorage.getItem('crc_token')) {
  window.location.href = '/login.html';
}
const authUser = JSON.parse(localStorage.getItem('crc_user') || '{}');

function logout() {
  localStorage.removeItem('crc_token');
  localStorage.removeItem('crc_user');
  window.location.href = '/login.html';
}

let userSwitcherUsers = [];

function closeUserSwitcher() {
  const dropdown = document.getElementById('user-switcher-dropdown');
  if (dropdown) dropdown.style.display = 'none';
}

async function toggleUserSwitcher(event) {
  if (event) event.stopPropagation();

  const dropdown = document.getElementById('user-switcher-dropdown');
  const list = document.getElementById('user-switcher-list');
  const search = document.getElementById('user-switcher-search');
  if (!dropdown || !list) return;

  const willOpen = dropdown.style.display !== 'block';
  if (!willOpen) {
    closeUserSwitcher();
    return;
  }

  dropdown.style.display = 'block';
  if (search) {
    search.value = '';
    setTimeout(() => search.focus(), 0);
  }

  if (userSwitcherUsers.length === 0) {
    list.innerHTML = `<div style="padding:14px; color:#64748B; font-size:12px;">Loading users...</div>`;
    try {
      const res = await apiGet('/auth/switch-users');
      userSwitcherUsers = Array.isArray(res.data) ? res.data : [];
    } catch (err) {
      list.innerHTML = `<div style="padding:14px; color:#EF4444; font-size:12px;">${escapeHTML(err.message || 'Could not load users.')}</div>`;
      return;
    }
  }

  renderUserSwitcherList(userSwitcherUsers);
}

function renderUserSwitcherList(users) {
  const list = document.getElementById('user-switcher-list');
  if (!list) return;

  if (!users || users.length === 0) {
    list.innerHTML = `<div style="padding:14px; color:#64748B; font-size:12px;">No users found.</div>`;
    return;
  }

  const currentId = String(authUser.employee_id || '').toLowerCase();
  list.innerHTML = users.map(user => {
    const employeeId = String(user.employee_id || '');
    const isCurrent = employeeId.toLowerCase() === currentId;
    const name = user.full_name || user.email || user.username || employeeId;
    const meta = [user.position, user.role, user.email].filter(Boolean).join(' • ');
    return `
      <button type="button" onclick="switchToUser('${escapeHTML(employeeId).replace(/'/g, "\\'")}')" style="width:100%; display:flex; align-items:center; justify-content:space-between; gap:10px; border:none; background:${isCurrent ? '#FFF7ED' : '#FFFFFF'}; color:#0F172A; text-align:left; padding:10px 12px; border-radius:6px; cursor:pointer; font-family:inherit;">
        <span style="min-width:0;">
          <span style="display:block; font-size:13px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(name)}</span>
          <span style="display:block; margin-top:2px; font-size:11px; color:#64748B; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(meta)}</span>
        </span>
        ${isCurrent ? `<span class="material-symbols-rounded" style="font-size:17px; color:#F97316;">check_circle</span>` : ''}
      </button>
    `;
  }).join('');
}

function filterUserSwitcher(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) {
    renderUserSwitcherList(userSwitcherUsers);
    return;
  }

  renderUserSwitcherList(userSwitcherUsers.filter(user => [
    user.employee_id,
    user.full_name,
    user.email,
    user.username,
    user.role,
    user.position
  ].some(v => String(v || '').toLowerCase().includes(q))));
}

async function switchToUser(employeeId) {
  if (!employeeId || String(employeeId).toLowerCase() === String(authUser.employee_id || '').toLowerCase()) {
    closeUserSwitcher();
    return;
  }

  try {
    const res = await apiPost('/auth/switch-user', { employee_id: employeeId });
    localStorage.setItem('crc_token', res.token);
    localStorage.setItem('crc_user', JSON.stringify(res.user));

    const hashParts = window.location.hash.replace('#', '').split('/');
    const viewName = hashParts[0];
    const recordId = hashParts[1];
    if (recordId && ['my_request', 'my_approval', 'my_task', 'my_team'].includes(viewName)) {
      try {
        await apiGet(`/table/request/${encodeURIComponent(recordId)}?pk=request_id&view=${viewName}`);
      } catch (err) {
        redirectToAccessDenied();
        return;
      }
    }

    window.location.reload();
  } catch (err) {
    showToast(err.message || 'Could not switch user.', 'error');
  }
}

document.addEventListener('click', function (e) {
  const switcher = document.getElementById('topbar-user-switcher');
  if (switcher && !switcher.contains(e.target)) {
    closeUserSwitcher();
  }
}, true);

function redirectToAccessDenied() {
  const returnTo = window.location.hash || '';
  window.location.href = `/access-denied.html?returnTo=${encodeURIComponent(returnTo)}`;
}

function isAccessDeniedError(err) {
  const msg = String(err && err.message ? err.message : err || '').toLowerCase();
  return msg.includes('access denied') ||
    msg.includes('permission') ||
    msg.includes('403');
}

// ============================================================
// MODULE CONFIGURATION (Now loaded dynamically from config.js for better architecture)
// ============================================================

// ============================================================
// STATE
// ============================================================
let currentModule = null;
let currentView = 'table'; // 'table' | 'detail'
let currentRecord = null;
let currentData = [];
let selectCache = {};
let selectedIds = new Set();
let currentSearch = '';
let inFlightSelectRequests = {};
let currentTableTotal = 0;
let currentTableLimit = 50;
let currentTablePage = 1;
let currentTableSummary = null;
let currentFacetedSummary = null;
let originalFacetedSummary = {}; // cache for full unfiltered faceted summary
let originalClientData = {};   // cache for full unfiltered client-side data (for filter count preservation)
let moduleStates = {};
let companyTypeCounts = {};

// --- Active Base Currency Helper for Dynamic labels (with memoized caching) ---
let lastCurrencyCache = { key: null, value: 'VND' };
window.getActiveBaseCurrency = function () {
  if (!selectCache || !selectCache['my_company'] || selectCache['my_company'].length === 0) {
    return 'Base Currency';
  }

  // Build a unique cache key based on the current state parameters
  const modKey = typeof currentModule !== 'undefined' ? currentModule : '';
  const viewKey = typeof currentView !== 'undefined' ? currentView : 'table';
  const filterVal = (modKey && typeof activeDropdownFilters !== 'undefined' && activeDropdownFilters[modKey] && activeDropdownFilters[modKey]['my_company'])
    ? Array.from(activeDropdownFilters[modKey]['my_company'])[0]
    : '';
  const recordId = (viewKey === 'detail' && typeof currentRecord !== 'undefined' && currentRecord)
    ? (currentRecord.my_company_id || currentRecord.company_id || currentRecord.company_entity)
    : '';
  const firstRowId = (typeof currentData !== 'undefined' && Array.isArray(currentData) && currentData.length > 0)
    ? (currentData[0].my_company_id || currentData[0].company_id || currentData[0].company_entity)
    : '';

  const stateKey = `${modKey}_${viewKey}_${recordId}_${filterVal}_${firstRowId}`;
  if (lastCurrencyCache.key === stateKey) {
    return lastCurrencyCache.value;
  }

  let resolvedCurrency = 'Base Currency';

  // 1. If currently viewing a detail record
  if (viewKey === 'detail' && typeof currentRecord !== 'undefined' && currentRecord) {
    const record = currentRecord;
    if (modKey === 'my_company') {
      resolvedCurrency = record.base_currency || 'Base Currency';
    } else {
      let compId = record.my_company_id || record.company_id || record.company_entity;
      if (!compId && record.requester && selectCache['employee']) {
        const emp = selectCache['employee'].find(e => e.email === record.requester);
        if (emp) compId = emp.company_id;
      }
      if (!compId && record.request_type && selectCache['policy']) {
        const pol = selectCache['policy'].find(p => p.policy_name === record.request_type || p.policy_id === record.request_type);
        if (pol) compId = pol.company_id;
      }
      if (compId) {
        const comp = selectCache['my_company'].find(c =>
          String(c.my_company_id) === String(compId) ||
          c.company_shortname === compId
        );
        if (comp && comp.base_currency) resolvedCurrency = comp.base_currency;
      }
    }
  }

  // 2. Check active sidebar filters
  if (resolvedCurrency === 'Base Currency' && modKey && typeof activeDropdownFilters !== 'undefined' && activeDropdownFilters[modKey]) {
    const companyFilter = activeDropdownFilters[modKey]['my_company'];
    if (companyFilter && companyFilter.size > 0) {
      const filterValStr = Array.from(companyFilter)[0];
      const comp = selectCache['my_company'].find(c =>
        String(c.my_company_id) === String(filterValStr) ||
        c.company_shortname === filterValStr ||
        c.company_fullname === filterValStr
      );
      if (comp && comp.base_currency) resolvedCurrency = comp.base_currency;
    }
  }

  // 3. Check current data rows
  if (resolvedCurrency === 'Base Currency' && typeof currentData !== 'undefined' && Array.isArray(currentData) && currentData.length > 0) {
    const firstRow = currentData[0];
    const compId = firstRow.my_company_id || firstRow.company_id || firstRow.company_entity;
    if (compId) {
      const comp = selectCache['my_company'].find(c =>
        String(c.my_company_id) === String(compId) ||
        c.company_shortname === compId
      );
      if (comp && comp.base_currency) resolvedCurrency = comp.base_currency;
    }
  }

  // 4. Default: first company in selectCache
  if (resolvedCurrency === 'Base Currency') {
    const firstComp = selectCache['my_company'][0];
    resolvedCurrency = firstComp.base_currency || 'Base Currency';
  }

  lastCurrencyCache.key = stateKey;
  lastCurrencyCache.value = resolvedCurrency;
  return resolvedCurrency;
};

// Helper to escape HTML to prevent XSS
function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Helper to handle PostgreSQL bytea Buffer objects sent as JSON
function parseBufferVal(val) {
  if (val && typeof val === 'object' && val.type === 'Buffer' && Array.isArray(val.data)) {
    // Chunk processing to avoid "Maximum call stack size exceeded" on large base64 buffers
    let str = "";
    const chunk = 8192;
    for (let i = 0; i < val.data.length; i += chunk) {
      str += String.fromCharCode.apply(null, val.data.slice(i, i + chunk));
    }
    return str;
  }
  return val;
}

// ============================================================
// API HELPERS
// ============================================================
async function apiFetch(endpoint, method = 'GET', body = null) {
  const token = localStorage.getItem('crc_token');
  const user = localStorage.getItem('crc_user'); // JSON string

  const headers = {
    'Content-Type': 'application/json'
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(API_BASE + endpoint, {
    method,
    headers,
    cache: 'no-store',
    body: body ? JSON.stringify(body) : null
  });

  const text = await res.text();

  if (res.status === 401) {
    localStorage.removeItem('crc_token');
    window.location.href = '/login.html';
    return;
  }

  let json = null;
  let isJson = false;
  try {
    json = JSON.parse(text);
    isJson = true;
  } catch (parseErr) {
    isJson = false;
  }

  if (isJson) {
    if (res.status === 403) {
      const msg = json.error_code ? (typeof t === 'function' ? t(json.error_code, json.error) : json.error) : (json.error || 'Access denied (403)');
      throw new Error(msg);
    }
    if (!res.ok) {
      const msg = json.error_code ? (typeof t === 'function' ? t(json.error_code, json.error) : json.error) : (json.error || 'Request failed');
      throw new Error(msg);
    }
    return json;
  } else {
    if (res.status === 403) {
      throw new Error('Access denied (403): You do not have permission to perform this action.');
    }
    if (!res.ok) {
      const errorSnippet = text.length > 150 ? text.substring(0, 150) + '...' : text;
      throw new Error(`Server returned error ${res.status}: ${errorSnippet || 'Unknown error'}`);
    }
    throw new Error('Server returned invalid data format. Please check Console.');
  }
}

async function apiGet(path) { return apiFetch(path); }
async function apiPost(path, body) { return apiFetch(path, 'POST', body); }
async function apiPut(path, body) { return apiFetch(path, 'PUT', body); }
async function apiDelete(path) { return apiFetch(path, 'DELETE'); }

function getRecordEndpoint(moduleKey, pkVal, withParams = true) {
  const mod = MODULES[moduleKey];
  if (!mod) return '';
  if (moduleKey === 'permissions') {
    return `/permissions/column-permissions/${pkVal}`;
  }
  let endpoint = mod.endpoint;
  if (endpoint.startsWith('/my-views/') && moduleKey !== 'request_activity_log') {
    endpoint = `/table/${mod.writeTable || 'request'}`;
  }
  let path = `${endpoint}/${pkVal}`;
  if (withParams && mod.pk) {
    path += `?pk=${mod.pk}`;
  }
  const hashModule = window.location.hash.replace('#', '').split('/')[0];
  if (moduleKey === 'request' && ['my_request', 'my_approval', 'my_task', 'my_team'].includes(hashModule)) {
    path += (path.includes('?') ? '&' : '?') + `view=${hashModule}`;
  }
  return path;
}

// ============================================================
// TOAST NOTIFICATIONS
// ============================================================
function showToast(msg, type = 'info', title = null, requireHoverToDismiss = false) {
  const icons = { success: 'check_circle', error: 'warning', warning: 'warning', info: 'info' };
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.style.boxShadow = '0 10px 30px rgba(0,0,0,0.1)';

  if (title) {
    toast.innerHTML = `
      <div style="display:flex; align-items:flex-start; gap:14px;">
        <span class="material-symbols-rounded" style="font-size:23px; color:#fff; margin-top:2px;">${icons[type] || 'info'}</span>
        <div style="display:flex; flex-direction:column; gap:6px; max-width: 320px;">
          <strong style="font-size:14px; color:#fff; line-height: 1.3;">${title}</strong>
          <span style="font-size:12px; color:rgba(255,255,255,0.9); line-height: 1.5; word-wrap: break-word;">${msg}</span>
        </div>
      </div>
    `;
    toast.style.padding = '20px 24px';
    toast.style.background = 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)';
    toast.style.border = 'none';
    toast.style.boxShadow = '0 15px 40px rgba(234, 88, 12, 0.4)';
    toast.style.color = '#fff';
  } else {
    toast.innerHTML = `<span class="material-symbols-rounded" style="font-size:18px; color:inherit;">${icons[type] || 'info'}</span><span>${msg}</span>`;
  }

  container.appendChild(toast);

  let dismissTimeout;
  const fadeOut = () => {
    toast.style.animation = 'fadeOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  };

  if (requireHoverToDismiss) {
    let hasHovered = false;
    toast.style.cursor = 'pointer';
    toast.addEventListener('mouseenter', () => {
      hasHovered = true;
    });
    toast.addEventListener('mouseleave', () => {
      if (hasHovered) fadeOut();
    });
    toast.addEventListener('click', () => {
      fadeOut();
    });
    // No timeout! It will stay indefinitely until hovered.
  } else {
    dismissTimeout = setTimeout(fadeOut, 3000);
  }
}

function showAlert(msg, type = 'success', title = 'Done!') {
  const icons = { success: 'check_circle', error: 'warning', warning: 'warning', info: 'info' };
  const iconEl = document.getElementById('alert-icon');
  if (iconEl) {
    iconEl.textContent = icons[type] || 'info';
    iconEl.style.color = type === 'success' ? 'var(--accent)' : 'var(--accent-red)';
  }

  const titleEl = document.getElementById('alert-title');
  if (titleEl) titleEl.textContent = title;

  const msgEl = document.getElementById('alert-message');
  if (msgEl) msgEl.textContent = msg;

  openModal('alert-modal');
}

window.getFormattedRequestCode = function (record) {
  if (!record) return '';
  const reqNum = record.request_id || '';

  // If the request_id is already formatted (contains dashes and is not a UUID)
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reqNum);
  if (reqNum.includes('-') && !isUUID) {
    return reqNum;
  }

  const processCode = record.request_type || '';

  let dateStr = '';
  if (record.sr_submitted_date) {
    const d = new Date(record.sr_submitted_date);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yy = String(d.getFullYear()).slice(-2);
      dateStr = `${dd}${mm}${yy}`;
    }
  }
  if (!dateStr) {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = String(d.getFullYear()).slice(-2);
    dateStr = `${dd}${mm}${yy}`;
  }

  let reqPrefix = '';
  const requesterEmail = record.requester || '';
  if (requesterEmail) {
    const prefix = requesterEmail.split('@')[0];
    reqPrefix = prefix.slice(0, 2).toUpperCase();
  }

  // [Process]-[ddmmyy]-[2 chars requester]-[request_id]
  return `${processCode}-${dateStr}-${reqPrefix}-${reqNum}`;
};

function formatFileNameDisplay(val) {
  if (!val) return '';
  if (typeof val !== 'string') return String(val);
  if (val.startsWith('data:')) return 'Attached File';
  const raw = val.split('/').pop().split('?')[0];
  const cleanName = raw.replace(/^(upload_\d+_\d*_?|\d{10,}_?)/i, '') || raw || 'Attachment';
  return cleanName;
}

window.getBadgeStyles = function (status, customColor) {
  const idToKey = {
    '1': 'draft', '2': 'pending_approval', '3': 'approved', '4': 'rejected', '5': 'closed', '6': 'cancelled',
    '7': 'not_started', '8': 'processing', '9': 'completed',
    '17': 'active', '18': 'inactive',
    '19': 'active', '20': 'inactive',
    '21': 'active', '22': 'inactive',
    '34': 'draft', '35': 'issued', '36': 'issued', '37': 'paid', '38': 'void', '39': 'deleted',
    '40': 'active', '41': 'grace', '42': 'expired', '43': 'canceled', '44': 'inactive',
    '45': 'active', '46': 'grace', '47': 'expired', '48': 'canceled', '49': 'inactive',
    '50': 'active'
  };
  const mappedStatus = idToKey[String(status)] || status;
  const hex = (customColor && String(customColor).startsWith('#')) ? customColor 
            : (typeof mappedStatus === 'string' && mappedStatus.startsWith('#')) ? mappedStatus : null;
  if (hex) {
    return `background: ${hex}15; color: ${hex}; border: 1px solid ${hex}33;`;
  }
  const s = String(mappedStatus || '').toLowerCase().trim();
  if (['active', 'approved', 'completed', 'ready for payment', 'ready to issue', 'issued', 'paid', 'yes', 'true', 'success'].includes(s) || s.includes('approved') || s.includes('completed')) {
    return 'background: #ECFDF5; color: #10B981; border: 1px solid rgba(16, 185, 129, 0.2);';
  }
  if (['inactive', 'resigned', 'rejected', 'cancelled', 'failed', 'no', 'false', 'void', 'closed'].includes(s) || s.includes('rejected') || s.includes('cancel')) {
    return 'background: #FEF2F2; color: #EF4444; border: 1px solid rgba(239, 68, 68, 0.2);';
  }
  if (s.includes('approval') || s.includes('warn')) {
    return 'background: #FFFBEB; color: #F59E0B; border: 1px solid rgba(245, 158, 11, 0.2);';
  }
  if (['processing', 'pending'].includes(s) || s.includes('pending') || s.includes('processing')) {
    return 'background: #EFF6FF; color: #3B82F6; border: 1px solid rgba(59, 130, 246, 0.2);';
  }
  if (s.includes('draft') || s.includes('not started')) {
    return 'background: #F3F4F6; color: #6B7280; border: 1px solid rgba(107, 114, 128, 0.2);';
  }
  return 'background: #FFF1E8; color: #F97316; border: 1px solid rgba(249, 115, 22, 0.2);';
};

function renderApprovalFlowWidget(record) {
  let flow = record ? record.approval_flow : null;
  if (typeof flow === 'string') {
    try { flow = JSON.parse(flow); } catch (e) { }
  }

  if (!flow || !Array.isArray(flow.steps) || flow.steps.length === 0) {
    const fallbackSteps = [];
    if (record && (record.policy_lead || record.sr_owner)) {
      if (record.policy_lead) {
        fallbackSteps.push({ level: 1, approver: record.policy_lead, status: Number(record.sr_status) === 3 ? 'Approved' : (Number(record.sr_status) === 4 ? 'Rejected' : 'Pending Approval') });
      }
      if (record.sr_owner) {
        const srOwnerVal = Array.isArray(record.sr_owner) ? record.sr_owner.join(', ') : record.sr_owner;
        fallbackSteps.push({ level: 2, approver: srOwnerVal, status: Number(record.sr_status) === 3 ? 'Approved' : 'Not started yet' });
      }
    }
    if (fallbackSteps.length > 0) {
      flow = { steps: fallbackSteps };
    } else {
      return `<div style="padding: 12px; color: #94A3B8; font-size: 13px; font-style: italic;">—</div>`;
    }
  }

  let html = `<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px 20px; width: 100%;">`;

  flow.steps.forEach((step, idx) => {
    const level = step.level || (idx + 1);
    const status = step.status || 'Not started yet';
    const statusLower = String(status).toLowerCase();

    let statusIcon = 'radio_button_unchecked';
    if (statusLower === 'approved') {
      statusIcon = 'check_circle';
    } else if (statusLower === 'pending approval') {
      statusIcon = 'hourglass_top';
    } else if (statusLower === 'rejected') {
      statusIcon = 'cancel';
    }

    const approverVal = step.approver || '';
    const approverObj = (typeof selectCache !== 'undefined' && selectCache['employee']) ? selectCache['employee'].find(e => String(e.employee_id).toLowerCase() === String(approverVal).toLowerCase() || String(e.email).toLowerCase() === String(approverVal).toLowerCase()) : null;
    const approverName = approverObj ? approverObj.full_name : (approverVal || '—');

    const actionByVal = step.action_by || '';
    const actionByObj = (actionByVal && typeof selectCache !== 'undefined' && selectCache['employee']) ? selectCache['employee'].find(e => String(e.employee_id).toLowerCase() === String(actionByVal).toLowerCase() || String(e.email).toLowerCase() === String(actionByVal).toLowerCase()) : null;
    const actionByName = actionByObj ? actionByObj.full_name : actionByVal;

    const actionDate = step.action_date ? formatDateTime(step.action_date) : null;
    let dateStr = '—';
    if (actionDate) {
      dateStr = actionByName && actionByName !== approverName ? `${actionDate} (By ${actionByName})` : actionDate;
    }

    const approverLabel = typeof t === 'function' ? (t(`col.tier_${level}_approver`, t(`col.tier_${level}_approval`, `Tier ${level} Approver`))) : `Tier ${level} Approver`;
    const statusLabel = typeof t === 'function' ? t(`col.tier_${level}_status`, `Tier ${level} Status`) : `Tier ${level} Status`;
    const updateDateLabel = typeof t === 'function' ? t(`col.tier_${level}_update_date`, `Tier ${level} Update Date`) : `Tier ${level} Update Date`;

    // Column 1: Tier N Approver
    html += `
      <div class="field-row" style="grid-column: span 1; display: flex; flex-direction: column; gap: 4px; min-height: unset; justify-content: flex-start; box-sizing: border-box; padding: 0;">
        <div style="font-size: 13px; font-weight: 500; color: #6B7280; line-height: 1.3;">${escapeHTML(approverLabel)}</div>
        <div style="font-size: 14px; font-weight: 400; color: #111827; word-break: break-word; line-height: 1.4;">${escapeHTML(approverName)}</div>
      </div>
    `;

    // Column 2: Tier N Status
    html += `
      <div class="field-row" style="grid-column: span 1; display: flex; flex-direction: column; gap: 4px; min-height: unset; justify-content: flex-start; box-sizing: border-box; padding: 0;">
        <div style="font-size: 13px; font-weight: 500; color: #6B7280; line-height: 1.3;">${escapeHTML(statusLabel)}</div>
        <div style="font-size: 14px; font-weight: 400; color: #111827; word-break: break-word; line-height: 1.4;">
          <span style="display: inline-flex; align-items: center; padding: 4px 8px; border-radius: 6px; font-size: 12px; font-weight: 600; ${getBadgeStyles(status)}">
            ${escapeHTML(t_val(status))}
          </span>
        </div>
      </div>
    `;

    // Column 3: Tier N Update Date
    html += `
      <div class="field-row" style="grid-column: span 1; display: flex; flex-direction: column; gap: 4px; min-height: unset; justify-content: flex-start; box-sizing: border-box; padding: 0;">
        <div style="font-size: 13px; font-weight: 500; color: #6B7280; line-height: 1.3;">${escapeHTML(updateDateLabel)}</div>
        <div style="font-size: 14px; font-weight: 400; color: #111827; word-break: break-word; line-height: 1.4;">${escapeHTML(dateStr)}</div>
      </div>
    `;
  });

  html += `</div>`;
  return html;
}

function formatDateTime(val) {
  if (!val || (typeof val === 'object' && !(val instanceof Date))) return '';

  let date;
  if (val instanceof Date) {
    date = val;
  } else if (typeof val === 'string') {
    const legacyFormat = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/;
    if (legacyFormat.test(val)) {
      date = new Date(val + ' +07:00');
    } else {
      date = new Date(val);
    }
  } else {
    date = new Date(val);
  }

  if (isNaN(date.getTime())) return '';

  const pad = (n) => String(n).padStart(2, '0');
  const h = pad(date.getHours());
  const m = pad(date.getMinutes());
  const s = pad(date.getSeconds());
  const D = pad(date.getDate());
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const monthStr = months[date.getMonth()];
  const Y = date.getFullYear();

  return `${D}-${monthStr}-${Y} ${h}:${m}:${s}`;
}

function formatDateMON(val) {
  if (!val || (typeof val === 'object' && !(val instanceof Date))) return '';
  // If the date string does not have time or timezone, e.g. "2026-12-30", append T00:00:00Z to ensure it is parsed as UTC
  let d;
  if (val instanceof Date) {
    d = val;
  } else if (typeof val === 'string' && val.match(/^\d{4}-\d{2}-\d{2}$/)) {
    d = new Date(val + 'T00:00:00Z');
  } else {
    d = new Date(val);
  }
  if (isNaN(d.getTime())) return '';
  const day = String(d.getUTCDate()).padStart(2, '0');
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const monthStr = months[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return `${day}-${monthStr}-${year}`;
}

/**
 * Logic to determine if the current user can edit a specific record
 * This checks record-level BUSINESS RULES only (e.g. request status).
 * The RBAC permission gate is handled separately by isActionAllowed().
 */
function fieldContainsEmail(value, email) {
  const target = String(email || '').toLowerCase();
  if (!target) return false;

  if (Array.isArray(value)) {
    return value.some(v => String(v || '').toLowerCase() === target);
  }

  return String(value || '')
    .split(',')
    .map(v => v.trim().replace(/^\[|\]$/g, '').toLowerCase())
    .some(v => v === target);
}

function shouldHideRequestEditDeleteActions(moduleKey) {
  const hashModule = window.location.hash.replace('#', '').split('/')[0];
  return [moduleKey, hashModule, currentModule]
    .map(v => String(v || '').toLowerCase())
    .some(v => ['my_approval', 'my_task', 'my_team'].includes(v));
}

function shouldHideRequestDynamicAction(moduleKey, actionId) {
  return (moduleKey === 'my_request' && actionId === 'ACT-REQUEST-02') ||
    (moduleKey === 'my_task' && actionId === 'ACT-REQUEST-04');
}

function shouldShowRequestChildTables(moduleKey, record) {
  const requestViews = ['my_request', 'my_approval', 'my_task', 'my_team', 'request'];
  const isActualRequest = requestViews.includes(String(moduleKey || '').toLowerCase());
  if (!isActualRequest) return true;

  const processStatus = String(record?.process_status || '').trim().toLowerCase();
  return ['processing', 'completed'].includes(processStatus);
}

function getAllowedDetailChildModules(moduleKey, record, childModules) {
  if (shouldShowRequestChildTables(moduleKey, record)) return childModules;

  return childModules.filter(childKey =>
    childKey === 'comment' ||
    childKey === 'ticket_comment' ||
    childKey === 'logs'
  );
}

function canUserEditRecord(moduleKey, record) {
  if (!authUser) return false;
  if (moduleKey === 'my_approval') {
    return false; // Edit not shown in My Approval view
  }
  
  if (moduleKey === 'assigned_task' && record) {
    if (authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN') return true;
    const isAssignee = String(record.employee_id).toLowerCase() === (authUser.employee_id || '').toLowerCase();
    if (isAssignee) return false; // Assignee cannot edit task
    if (currentRecord && String(currentRecord.request_id) === String(record.request_id)) {
      const userEmpId = (authUser.employee_id || '').toLowerCase();
      const isLeadOrOwner = (
        userEmpId === (currentRecord.sr_creater || '').toLowerCase() ||
        userEmpId === (currentRecord.requester || '').toLowerCase() ||
        userEmpId === (currentRecord.policy_lead || '').toLowerCase() ||
        fieldContainsEmail(currentRecord.sr_owner, userEmpId)
      );
      if (isLeadOrOwner) return true;
    }
    return false;
  }

  const actualModule = ['my_request', 'my_approval', 'my_task', 'my_team', 'request'].includes(moduleKey) ? 'request' : moduleKey;

  if (actualModule === 'request') {
    let isTier1Approved = false;
    let flow = record.approval_flow;
    if (typeof flow === 'string') {
      try { flow = JSON.parse(flow); } catch (e) { }
    }
    if (flow && Array.isArray(flow.steps)) {
      const step1 = flow.steps.find(s => s.level === 1);
      if (step1 && String(step1.status || '').toLowerCase().startsWith('approved')) {
        isTier1Approved = true;
      }
    } else {
      const tier1Status = String(record.tier_1_status || '').toLowerCase().trim();
      isTier1Approved = tier1Status.startsWith('approved');
    }
    const srStatus = Number(record.sr_status);
    if (srStatus !== 1 && String(record.sr_status || '').toLowerCase().trim() !== 'draft') {
      return false;
    }

    const creator = record.sr_creater;
    const requester = record.requester;

    // 2. Super Admin can edit if the status itself is editable
    if (authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN') return true;

    // 3. View-specific User check:
    const userEmpId = (authUser.employee_id || '').toLowerCase();

    if (moduleKey === 'my_request') {
      const isCreatorOrRequester = (
        userEmpId === (creator || '').toLowerCase() ||
        userEmpId === (requester || '').toLowerCase()
      );
      return isCreatorOrRequester;
    }

    if (moduleKey === 'my_task' || moduleKey === 'my_team') {
      const isLeadOrOwner = (
        userEmpId === (record.policy_lead || '').toLowerCase() ||
        fieldContainsEmail(record.sr_owner, userEmpId)
      );
      return isLeadOrOwner;
    }

    if (moduleKey === 'my_approval') {
      return false; // Edit not shown in My Approval view
    }

    // Fallback for general 'request' view
    const isAuthorizedUser = (
      userEmpId === (creator || '').toLowerCase() ||
      userEmpId === (requester || '').toLowerCase() ||
      fieldContainsEmail(record.sr_owner, userEmpId) ||
      userEmpId === (record.policy_lead || '').toLowerCase()
    );
    return isAuthorizedUser;
  }

  // Child tables logic:
  const childModules = ['payment', 'invoice', 'mtr', 'service', 'asset', 'target_table'];
  if (childModules.includes(moduleKey)) {
    if (moduleKey === 'mtr') {
      const accountId = record.account;
      if (accountId) {
        const account = (selectCache['account'] || []).find(a => String(a.account_id) === String(accountId));
        if (account) {
          const mtrStatus = String(record.status || '').toLowerCase().trim();
          const userEmpId = authUser.employee_id;
          const financeControl = account.finance_control;
          const managedByVal = account.transaction_managed_by;

          let managedByArr = [];
          if (Array.isArray(managedByVal)) {
            managedByArr = managedByVal.map(String);
          } else if (typeof managedByVal === 'string') {
            managedByArr = managedByVal.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
          }

          const isManagedBy = managedByArr.includes(userEmpId);
          const isFinanceControl = (financeControl === userEmpId);

          if (mtrStatus === 'closed') {
            if (!isManagedBy) return false;
          } else if (mtrStatus === 'open') {
            if (!isManagedBy && !isFinanceControl) return false;
          }
        }
      }
    }

    if (moduleKey === 'payment') {
      const payStatus = Number(record.payment_status);
      if (payStatus !== 30 && String(record.payment_status || '').toLowerCase() !== 'draft') return false;
    }

    if (moduleKey === 'target_table') {
      const parentId = record.request || record.request_id;
      if (parentId) {
        const parentRequest = selectCache['request']?.find(r => String(r.request_id) === String(parentId));
        if (parentRequest) {
          const srStatus = Number(parentRequest.sr_status);
          if (![1, 4].includes(srStatus) && !['draft', 'rejected'].includes(String(parentRequest.sr_status || '').toLowerCase())) return false;
        }
      }
    }

    if (authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN') return true;

    // 2. Parent request context checks
    const parentId = record.request || record.request_id;
    if (parentId) {
      const parentRequest = selectCache['request']?.find(r => String(r.request_id) === String(parentId));
      if (parentRequest) {
        const processStatus = Number(parentRequest.process_status);
        const userEmpId = (authUser.employee_id || '').toLowerCase();

        const requester = (parentRequest.requester || '').toLowerCase();
        const creator = (parentRequest.sr_creater || '').toLowerCase();
        const srOwnerArr = Array.isArray(parentRequest.sr_owner)
          ? parentRequest.sr_owner.map(s => s.toLowerCase())
          : (parentRequest.sr_owner ? [parentRequest.sr_owner.toLowerCase()] : []);
        const policyLead = (parentRequest.policy_lead || '').toLowerCase();

        // Processing / Completed: SR Owner or Policy Lead can edit child records
        const isProcessHandler = (processStatus === 8 || processStatus === 9 || ['processing', 'completed'].includes(String(parentRequest.process_status || '').toLowerCase())) && (srOwnerArr.includes(userEmpId) || userEmpId === policyLead);

        if (!isProcessHandler) {
          return false;
        }
      }
    }



    return true;
  }

  if (authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN') return true;

  // For all other modules: business logic allows editing (RBAC gate = isActionAllowed)
  return true;
}

function canUserDeleteRecord(moduleKey, record) {
  if (!authUser) return false;
  if (moduleKey === 'my_approval') {
    return false; // Delete not allowed in My Approval view
  }

  if (moduleKey === 'assigned_task' && record) {
    if (authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN') return true;
    const isAssignee = String(record.employee_id).toLowerCase() === (authUser.employee_id || '').toLowerCase();
    if (isAssignee) return false; // Assignee cannot delete task
    if (currentRecord && String(currentRecord.request_id) === String(record.request_id)) {
      const userEmpId = (authUser.employee_id || '').toLowerCase();
      const isLeadOrOwner = (
        userEmpId === (currentRecord.sr_creater || '').toLowerCase() ||
        userEmpId === (currentRecord.requester || '').toLowerCase() ||
        userEmpId === (currentRecord.policy_lead || '').toLowerCase() ||
        fieldContainsEmail(currentRecord.sr_owner, userEmpId)
      );
      if (isLeadOrOwner) return true;
    }
    return false;
  }

  if (shouldHideRequestEditDeleteActions(moduleKey)) return false;

  const actualModule = ['my_request', 'my_approval', 'my_task', 'my_team', 'request'].includes(moduleKey) ? 'request' : moduleKey;

  if (actualModule === 'request') {
    let isTier1Approved = false;
    let flow = record.approval_flow;
    if (typeof flow === 'string') {
      try { flow = JSON.parse(flow); } catch (e) { }
    }
    if (flow && Array.isArray(flow.steps)) {
      const step1 = flow.steps.find(s => s.level === 1);
      if (step1 && String(step1.status || '').toLowerCase().startsWith('approved')) {
        isTier1Approved = true;
      }
    } else {
      const tier1Status = String(record.tier_1_status || '').toLowerCase().trim();
      isTier1Approved = tier1Status.startsWith('approved');
    }
    const isLockedStatus = [5, 6].includes(Number(record.sr_status)) || Number(record.process_status) === 9 || ['completed', 'closed', 'cancelled'].includes(String(record.sr_status || '').toLowerCase());

    // Hide delete button ONLY IF Tier 1 has approved, OR request is completed/closed/cancelled
    if (isTier1Approved || isLockedStatus) {
      return false;
    }

    if (authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN') return true;

    const userEmail = (authUser.email || '').toLowerCase();
    const creator = (record.sr_creater || '').toLowerCase();
    const requester = (record.requester || '').toLowerCase();

    return userEmail === creator || userEmail === requester;
  }

  const childModules = ['payment', 'invoice', 'mtr', 'service', 'asset', 'target_table'];
  if (childModules.includes(moduleKey)) {
    if (moduleKey === 'mtr') {
      const accountId = record.account;
      if (accountId) {
        const account = (selectCache['account'] || []).find(a => String(a.account_id) === String(accountId));
        if (account) {
          const mtrStatus = String(record.status || '').toLowerCase().trim();
          const userEmpId = authUser.employee_id;
          const financeControl = account.finance_control;
          const managedByVal = account.transaction_managed_by;

          let managedByArr = [];
          if (Array.isArray(managedByVal)) {
            managedByArr = managedByVal.map(String);
          } else if (typeof managedByVal === 'string') {
            managedByArr = managedByVal.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
          }

          const isManagedBy = managedByArr.includes(userEmpId);
          const isFinanceControl = (financeControl === userEmpId);

          if (mtrStatus === 'closed') {
            if (!isManagedBy) return false;
          } else if (mtrStatus === 'open') {
            if (!isManagedBy && !isFinanceControl) return false;
          }
        }
      }
    }

    if (moduleKey === 'payment') {
      const payStatus = Number(record.payment_status);
      if (payStatus !== 30 && String(record.payment_status || '').toLowerCase() !== 'draft') return false;
    }

    if (moduleKey === 'target_table') {
      const parentId = record.request || record.request_id;
      if (parentId) {
        const parentRequest = selectCache['request']?.find(r => String(r.request_id) === String(parentId));
        if (parentRequest) {
          const srStatus = Number(parentRequest.sr_status);
          if (![1, 4].includes(srStatus) && !['draft', 'rejected'].includes(String(parentRequest.sr_status || '').toLowerCase())) return false;
        }
      }
    }

    // 2. Parent request context checks
    const parentId = record.request || record.request_id;
    if (parentId) {
      const parentRequest = selectCache['request']?.find(r => String(r.request_id) === String(parentId));
      if (parentRequest) {
        const processStatus = Number(parentRequest.process_status);
        const userEmpId = (authUser.employee_id || '').toLowerCase();

        const requester = (parentRequest.requester || '').toLowerCase();
        const creator = (parentRequest.sr_creater || '').toLowerCase();
        const srOwnerArr = Array.isArray(parentRequest.sr_owner)
          ? parentRequest.sr_owner.map(s => s.toLowerCase())
          : (parentRequest.sr_owner ? [parentRequest.sr_owner.toLowerCase()] : []);
        const policyLead = (parentRequest.policy_lead || '').toLowerCase();

        // Processing / Completed: SR Owner or Policy Lead can delete child records
        const isProcessHandler = (processStatus === 8 || processStatus === 9 || ['processing', 'completed'].includes(String(parentRequest.process_status || '').toLowerCase())) && (srOwnerArr.includes(userEmpId) || userEmpId === policyLead);

        if (!isProcessHandler) {
          return false;
        }
      }
    }



    return true;
  }

  return true;
}

function formatLogEntry(val) {
  if (!val) return '';

  let logsArray = null;
  if (Array.isArray(val)) {
    logsArray = val;
  } else if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        logsArray = JSON.parse(trimmed);
      } catch (e) { }
    }
  }

  // If we have a JSON array of logs, format it directly and elegantly
  if (logsArray && Array.isArray(logsArray)) {
    return [...logsArray].reverse().map(item => {
      if (!item || typeof item !== 'object') return String(item || '');
      const ts = (item.timestamp || item.at) ? formatDateTime(item.timestamp || item.at) : '';
      const userRaw = item.user || item.by || 'system';
      const user = resolveEmployeeName(userRaw);
      const action = typeof t_val === 'function' ? t_val(item.action) : (item.action || 'updated');

      let changesHtml = '';
      const changesObj = item.changes;
      if (changesObj && typeof changesObj === 'object' && !Array.isArray(changesObj)) {
        const changeDetails = Object.entries(changesObj)
          .filter(([k, v]) => k !== 'approval_flow') // hide complex approval_flow internal updates
          .map(([k, v]) => {
            let valHtml = '';
            if (v && typeof v === 'object' && 'old' in v && 'new' in v) {
              const oldVal = v.old === null || v.old === undefined ? 'null' : (typeof v.old === 'object' ? JSON.stringify(v.old) : String(v.old));
              const newVal = v.new === null || v.new === undefined ? 'null' : (typeof v.new === 'object' ? JSON.stringify(v.new) : String(v.new));
              if (v.old === null || v.old === undefined) {
                valHtml = `<span style="color:var(--accent); font-weight:500;">${escapeHTML(newVal)}</span>`;
              } else {
                valHtml = `<span style="text-decoration: line-through; color:var(--text-muted); opacity:0.7;">${escapeHTML(oldVal)}</span> ➔ <span style="color:var(--accent); font-weight:500;">${escapeHTML(newVal)}</span>`;
              }
            } else {
              valHtml = `<span style="color:var(--text-primary);">${escapeHTML(typeof v === 'object' ? JSON.stringify(v) : String(v))}</span>`;
            }
            return `<span style="color:var(--text-muted);">${k}:</span> ${valHtml}`;
          })
          .join(', ');
        if (changeDetails) {
          changesHtml = `<div style="margin-left:16px; font-size:11px; color:var(--text-secondary); opacity:0.8;">↳ ${changeDetails}</div>`;
        }
      } else if (Array.isArray(changesObj)) {
        const changeDetails = changesObj.map(ch => {
          let str = String(ch);
          str = str.replace(/^([a-z0-9_]+)(?=:)/i, (match) => typeof t === 'function' ? t('col.' + match, match) : match);
          return str.split(/( -> |: )/).map(part => {
            if (part === ' -> ' || part === ': ') return part;
            return typeof t_val === 'function' ? t_val(part) : part;
          }).join('');
        }).join(', ');
        if (changeDetails) {
          changesHtml = `<div style="margin-left:16px; font-size:11px; color:var(--text-secondary); opacity:0.8;">↳ ${changeDetails}</div>`;
        }
      }

      return `<div style="margin-bottom: 8px; font-size:12px;"><span style="color:var(--accent);font-weight:600;">[${ts}]</span> <span style="font-weight:500;">${user}</span>: ${action}${changesHtml}</div>`;
    }).join('');
  }

  // Fallback to the original text-parsing parser if it's the old newline-separated string
  if (typeof val === 'string') {
    let parsedLogs = [];
    let tempVal = '';

    // Robust brace balancer to extract JSON objects (including nested ones) safely
    let inJson = false;
    let braceCount = 0;
    let inString = false;
    let escape = false;
    let currentJson = '';

    for (let i = 0; i < val.length; i++) {
      const char = val[i];

      if (!inJson) {
        if (char === '{') {
          inJson = true;
          braceCount = 1;
          currentJson = char;
        } else {
          tempVal += char;
        }
      } else {
        currentJson += char;

        if (escape) {
          escape = false;
        } else if (char === '\\') {
          escape = true;
        } else if (char === '"') {
          inString = !inString;
        } else if (!inString) {
          if (char === '{') {
            braceCount++;
          } else if (char === '}') {
            braceCount--;
            if (braceCount === 0) {
              inJson = false;
              try {
                const item = JSON.parse(currentJson);
                if (item.timestamp && item.user && item.action) {
                  parsedLogs.push(item);
                  tempVal += `__JSON_LOG_${parsedLogs.length - 1}__\n`;
                } else {
                  tempVal += currentJson;
                }
              } catch (e) {
                tempVal += currentJson;
              }
              currentJson = '';
            }
          }
        }
      }
    }

    const lines = tempVal.trim().split('\n').filter(l => l.trim() !== '');
    return lines.reverse().map(line => {
      line = line.trim();

      const jsonMatch = line.match(/^__JSON_LOG_(\d+)__$/);
      if (jsonMatch) {
        const item = parsedLogs[parseInt(jsonMatch[1])];
        const ts = item.timestamp ? formatDateTime(item.timestamp) : '';
        const action = typeof t_val === 'function' ? t_val(item.action) : (item.action || 'updated');

        // Format JSON changes elegantly if present
        let changesHtml = '';
        if (item.changes && Object.keys(item.changes).length > 0) {
          const changeDetails = Object.entries(item.changes)
            .filter(([k, v]) => k !== 'approval_flow') // hide complex approval_flow internal updates
            .map(([k, v]) => {
              let valHtml = '';
              if (v && typeof v === 'object' && 'old' in v && 'new' in v) {
                const oldVal = v.old === null || v.old === undefined ? 'null' : (typeof v.old === 'object' ? JSON.stringify(v.old) : String(v.old));
                const newVal = v.new === null || v.new === undefined ? 'null' : (typeof v.new === 'object' ? JSON.stringify(v.new) : String(v.new));
                if (v.old === null || v.old === undefined) {
                  valHtml = `<span style="color:var(--accent); font-weight:500;">${escapeHTML(newVal)}</span>`;
                } else {
                  valHtml = `<span style="text-decoration: line-through; color:var(--text-muted); opacity:0.7;">${escapeHTML(oldVal)}</span> ➔ <span style="color:var(--accent); font-weight:500;">${escapeHTML(newVal)}</span>`;
                }
              } else {
                valHtml = `<span style="color:var(--text-primary);">${escapeHTML(typeof v === 'object' ? JSON.stringify(v) : String(v))}</span>`;
              }
              return `<span style="color:var(--text-muted);">${k}:</span> ${valHtml}`;
            })
            .join(', ');
          if (changeDetails) {
            changesHtml = `<div style="margin-left:16px; font-size:11px; color:var(--text-secondary); opacity:0.8;">↳ ${changeDetails}</div>`;
          }
        }

        const userRaw = item.user || item.by || 'system';
        const user = resolveEmployeeName(userRaw);
        return `<div style="margin-bottom: 8px; font-size:12px;"><span style="color:var(--accent);font-weight:600;">[${ts}]</span> <span style="font-weight:500;">${user}</span>: ${action}${changesHtml}</div>`;
      }

      const bracketMatch = line.match(/^\[(.*?)\]\s*(.+)$/);
      if (bracketMatch) {
        const ts = formatDateTime(bracketMatch[1].trim());
        let content = bracketMatch[2];
        const userMatch = content.match(/^([^\s]+@[^\s:]+|[a-fA-F0-9]{32}|EMP-?\d+):\s*(.+)$/i);
        if (userMatch) {
          const user = resolveEmployeeName(userMatch[1]);
          return `<div style="margin-bottom: 8px; font-size:12px;"><span style="color:var(--accent);font-weight:600;">[${ts}]</span> <span style="font-weight:500;">${user}</span>: ${userMatch[2]}</div>`;
        }
        return `<div style="margin-bottom: 8px; font-size:12px;"><span style="color:var(--accent);font-weight:600;">[${ts}]</span> ${content}</div>`;
      }

      const dashMatch = line.match(/^([\d/:\sAMPM-]+?)\s*-\s*([^\s@]+@[^\s@]+|[a-fA-F0-9]{32}|EMP-?\d+)\s+(.+)$/i);
      if (dashMatch) {
        const ts = formatDateTime(dashMatch[1].trim());
        const user = resolveEmployeeName(dashMatch[2]);
        const action = dashMatch[3];
        return `<div style="margin-bottom: 8px; font-size:12px;"><span style="color:var(--accent);font-weight:600;">[${ts}]</span> <span style="font-weight:500;">${user}</span>: ${action}</div>`;
      }

      return `<div style="margin-bottom: 8px; font-size:12px;">${line}</div>`;
    }).join('');
  }

  if (typeof val === 'object') {
    return `<pre style="font-size:10px;white-space:pre-wrap;margin:0;">${JSON.stringify(val, null, 2)}</pre>`;
  }
  return String(val);
}
window.handleSchemaTableChange = async function (selectEl, fieldKey) {
  const tableName = selectEl.value;

  // 1. Update the schema_column select if it exists
  const colSelect = document.getElementById('f-column_name');
  if (colSelect) {
    colSelect.innerHTML = '<option value="">— Select Column —</option>';
    if (tableName) {
      const schemaData = await getSelectOptions('_schemaData');
      const cols = schemaData[tableName] || [];
      colSelect.innerHTML += cols.map(c => `<option value="${c.column}">${c.column} (${c.type})</option>`).join('');
    }
  }

  // 2. Update dynamic roles in the 'roles' multiselect if it exists
  const rolesContainer = document.getElementById('container-roles');
  if (rolesContainer) {
    // Remove old dynamic roles
    document.querySelectorAll('.dynamic-role-cb').forEach(e => e.remove());

    if (tableName) {
      const schemaData = await getSelectOptions('_schemaData');
      let cols = schemaData[tableName] || [];
      const selectedArr = JSON.parse(rolesContainer.getAttribute('data-selected') || '[]');

      // Find corresponding module config to filter employee-linked columns
      const modKey = Object.keys(MODULES).find(k => MODULES[k].writeTable === tableName || k === tableName);
      if (modKey && MODULES[modKey].fields) {
        const employeeCols = MODULES[modKey].fields
          .filter(f => f.optionsFrom === 'employee')
          .map(f => f.key);
        cols = cols.filter(c => employeeCols.includes(c.column));
      } else {
        cols = []; // If no config, no dynamic roles
      }

      let htmlToAdd = '';
      cols.forEach(c => {
        const ov = `[${c.column}]`;
        const ol = `<span class="material-symbols-rounded" style="font-size:13px; margin-right:4px;">person</span> Dynamic: ${c.column}`;
        // check if already checked (if editing)
        const isChecked = selectedArr.includes(ov) || document.querySelector(`input[name="multi-roles"][value="${ov}"]`)?.checked;

        htmlToAdd += `
             <label class="dynamic-role-cb form-multiselect-pill ${isChecked ? 'active' : ''}" style="border-color: var(--accent); color: var(--accent); font-weight: 600;">
               <input type="checkbox" name="multi-roles" value="${ov}" ${isChecked ? 'checked' : ''} style="display: none;" onchange="toggleMultiselectPill(this)" />
               <span>${ol}</span>
             </label>
           `;
      });

      rolesContainer.insertAdjacentHTML('afterbegin', htmlToAdd);
    }
  }
};

// ============================================================
// CUSTOM HANDLERS
// ============================================================
// Consolidated handler below

// ============================================================
// MODAL HELPERS
// ============================================================
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function handleFormClose(id) {
  // Close immediately when Cancel or close button is clicked
  closeModal(id);
}

// Close modal on overlay click (safe tracking for mousedown/mouseup to avoid accidental discard prompt on drag)
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  let mousedownTarget = null;
  let mouseupTarget = null;

  overlay.addEventListener('mousedown', (e) => {
    mousedownTarget = e.target;
  });
  overlay.addEventListener('mouseup', (e) => {
    mouseupTarget = e.target;
  });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && mousedownTarget === overlay && mouseupTarget === overlay) {
      if (overlay.id === 'form-modal') {
        // Only trigger discard warning when clicking outside the form
        const okBtn = document.getElementById('discard-ok-btn');
        okBtn.onclick = () => {
          closeModal('discard-modal');
          closeModal('form-modal');
        };
        openModal('discard-modal');
      } else if (overlay.id !== 'alert-modal' && overlay.id !== 'discard-modal') {
        // Normal modals (confirm-modal, etc.) close immediately
        closeModal(overlay.id);
      }
    }
    // Reset targets
    mousedownTarget = null;
    mouseupTarget = null;
  });
});

// ============================================================
// SELECT OPTIONS CACHE
// ============================================================
async function getSelectOptions(moduleKey) {
  if (selectCache[moduleKey] && selectCache[moduleKey].isFullList) return selectCache[moduleKey];

  // Request deduplication: if already fetching this module, return the existing promise
  if (inFlightSelectRequests[moduleKey]) return inFlightSelectRequests[moduleKey];

  // Special case: fetch DB schema from our schema endpoint
  if (moduleKey === '_schemaData') {
    inFlightSelectRequests[moduleKey] = apiGet('/schema/tables').then(data => {
      selectCache[moduleKey] = data;
      delete inFlightSelectRequests[moduleKey];
      return data;
    }).catch(err => {
      delete inFlightSelectRequests[moduleKey];
      return {};
    });
    return inFlightSelectRequests[moduleKey];
  }

  if (moduleKey === 'account_currency') {
    if (selectCache[moduleKey] && selectCache[moduleKey].isFullList) return selectCache[moduleKey];

    if (inFlightSelectRequests[moduleKey]) return inFlightSelectRequests[moduleKey];

    inFlightSelectRequests[moduleKey] = apiGet('/table/account-currencies/all').then(currencies => {
      const data = currencies.map(c => ({ code: c, label: c }));
      data.isFullList = true;
      selectCache[moduleKey] = data;
      delete inFlightSelectRequests[moduleKey];
      return data;
    }).catch(err => {
      delete inFlightSelectRequests[moduleKey];
      return [];
    });
    return inFlightSelectRequests[moduleKey];
  }

  const mod = MODULES[moduleKey];
  if (!mod) return [];

  let endpointUrl = mod.endpoint;
  if (['employee', 'my_company', 'department', 'policy', 'company', 'operation_program', 'account', 'v_finance', 'finance', 'cms_country', 'cms_province', 'cms_city', 'cms_currency', 'asset', 'service', 'my_location'].includes(moduleKey)) {
    endpointUrl += (endpointUrl.includes('?') ? '&' : '?') + 'limit=1000000';
  }

  inFlightSelectRequests[moduleKey] = apiGet(endpointUrl).then(res => {
    const data = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
    data.isFullList = true;
    if (moduleKey === 'finance') {
      data.forEach(r => {
        r.finance_label = [r.finance_account_number, r.finance_account_name, r.finance_type, r.description]
          .map(s => String(s || '').trim())
          .filter(Boolean)
          .join(' • ');
      });
    }
    selectCache[moduleKey] = data;
    if (moduleKey === 'employee') {
      try {
        const map = {};
        data.forEach(e => {
          if (e.employee_id) {
            const empId = String(e.employee_id).toLowerCase().trim();
            if (e.email) map[e.email.toLowerCase().trim()] = empId;
            if (e.username) map[e.username.toLowerCase().trim()] = empId;
          }
        });
        localStorage.setItem('crc_employee_map', JSON.stringify(map));
      } catch (err) {
        console.warn('Failed to update crc_employee_map:', err);
      }
    }
    delete inFlightSelectRequests[moduleKey];
    return data;
  }).catch(err => {
    delete inFlightSelectRequests[moduleKey];
    return [];
  });

  return inFlightSelectRequests[moduleKey];
}

function getFinanceOptionLabel(row) {
  if (!row || typeof row !== 'object') return '';
  return [
    row.finance_account_number || row.account_code,
    row.finance_account_name || row.account_name,
    row.finance_type || row.account_type,
    row.description
  ].map(s => String(s || '').trim()).filter(Boolean).join(' • ');
}

function getFinanceOptionExample(row) {
  if (!row || typeof row !== 'object') return '';
  return String(row.example || '').trim();
}

let financeTooltipTimer = null;

function closeFinanceSelectDropdowns(exceptContainer) {
  document.querySelectorAll('.finance-select-container.is-open').forEach(container => {
    if (container !== exceptContainer) {
      container.classList.remove('is-open');
      const list = container.querySelector('.finance-select-list');
      if (list) list.style.display = 'none';
    }
  });
  hideFinanceOptionTooltip();
}

function hideFinanceOptionTooltip() {
  if (financeTooltipTimer) {
    clearTimeout(financeTooltipTimer);
    financeTooltipTimer = null;
  }
  const tip = document.getElementById('finance-option-tooltip');
  if (tip) tip.remove();
}

function showFinanceOptionTooltip(target, text) {
  hideFinanceOptionTooltip();
  if (!text || !target) return;
  financeTooltipTimer = setTimeout(() => {
    const tip = document.createElement('div');
    tip.id = 'finance-option-tooltip';
    tip.className = 'finance-option-tooltip';
    tip.innerHTML = `<div class="finance-option-tooltip-title">Example</div><div>${escapeHTML(text)}</div>`;
    document.body.appendChild(tip);

    const rect = target.getBoundingClientRect();
    const gap = 10;
    const viewportPadding = 12;
    const hasRightSpace = rect.right + gap + tip.offsetWidth <= window.innerWidth - viewportPadding;
    const left = hasRightSpace
      ? rect.right + window.scrollX + gap
      : Math.max(viewportPadding, rect.left + window.scrollX - tip.offsetWidth - gap);
    const top = Math.min(
      window.scrollY + window.innerHeight - tip.offsetHeight - viewportPadding,
      Math.max(window.scrollY + viewportPadding, rect.top + window.scrollY)
    );
    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;
  }, 200);
}

function selectFinanceOption(fieldKey, value, label) {
  const container = document.getElementById(`finance-select-${fieldKey}`);
  if (!container) return;
  const hidden = document.getElementById(`f-${fieldKey}`);
  const search = container.querySelector('.finance-select-search');
  const list = container.querySelector('.finance-select-list');
  if (hidden) hidden.value = value || '';
  if (search) search.value = label || '';
  if (list) list.style.display = 'none';
  container.classList.remove('is-open');
  hideFinanceOptionTooltip();
  const nativeChange = new Event('change', { bubbles: true });
  if (hidden) hidden.dispatchEvent(nativeChange);
}

function filterFinanceOptions(fieldKey) {
  const container = document.getElementById(`finance-select-${fieldKey}`);
  if (!container) return;
  const search = container.querySelector('.finance-select-search');
  const list = container.querySelector('.finance-select-list');
  if (!search || !list) return;
  const term = search.value.trim().toLowerCase();
  list.querySelectorAll('.finance-select-option').forEach(option => {
    const text = (option.dataset.search || option.textContent || '').toLowerCase();
    option.style.display = !term || text.includes(term) ? 'block' : 'none';
  });
}

function showAllFinanceOptions(fieldKey) {
  const container = document.getElementById(`finance-select-${fieldKey}`);
  if (!container) return;
  const list = container.querySelector('.finance-select-list');
  if (!list) return;
  list.querySelectorAll('.finance-select-option').forEach(option => {
    option.style.display = 'block';
  });
}

document.addEventListener('click', (event) => {
  if (!event.target.closest('.finance-select-container')) {
    closeFinanceSelectDropdowns(null);
  }
});

window.showFinanceOptionTooltip = showFinanceOptionTooltip;
window.hideFinanceOptionTooltip = hideFinanceOptionTooltip;
window.selectFinanceOption = selectFinanceOption;
window.filterFinanceOptions = filterFinanceOptions;
window.showAllFinanceOptions = showAllFinanceOptions;
window.closeFinanceSelectDropdowns = closeFinanceSelectDropdowns;

// ============================================================
// LOOKUP PARSERS
// ============================================================
async function prefetchLookups(moduleKey, dataArr = typeof currentData !== 'undefined' ? currentData : null) {
  const mod = MODULES[moduleKey];
  if (!mod) return;
  const promises = [];

  if (moduleKey === 'target_table' && dataArr && Array.isArray(dataArr)) {
    const tableGroups = {};
    dataArr.forEach(row => {
      const targetTable = row.table_name;
      if (!targetTable) return;
      const ids = Array.isArray(row.record_ids)
        ? row.record_ids
        : (typeof row.record_ids === 'string'
            ? row.record_ids.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean)
            : []);
      if (ids.length === 0) return;
      if (!tableGroups[targetTable]) tableGroups[targetTable] = new Set();
      ids.forEach(id => tableGroups[targetTable].add(id));
    });

    for (const [targetTable, idSet] of Object.entries(tableGroups)) {
      const refMod = MODULES[targetTable];
      if (!refMod) continue;
      const pk = refMod.pk;
      if (!pk) continue;

      if (!selectCache[targetTable]) selectCache[targetTable] = [];
      const existingVals = new Set(selectCache[targetTable].map(x => String(x[pk]).toLowerCase()));
      const missingVals = Array.from(idSet).filter(id => !existingVals.has(String(id).toLowerCase()));

      if (missingVals.length > 0) {
        const endpoint = targetTable === 'policy' ? '/policies' : `/table/${targetTable}`;
        const p = apiGet(`${endpoint}?${pk}=${missingVals.join(',')}&limit=500`).then(res => {
          const records = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
          records.forEach(r => {
            if (!selectCache[targetTable].some(cached => String(cached[pk]) === String(r[pk]))) {
              selectCache[targetTable].push(r);
            }
          });
        }).catch(e => console.error(`Prefetch target table actual records error for ${targetTable}`, e));
        promises.push(p);
      }
    }
  }

  const smallTables = ['employee', 'department', 'my_company', 'policy', 'company', 'operation_program', 'account', 'v_finance', 'finance', 'cms_country', 'cms_province', 'cms_city', 'cms_currency'];

  const allFields = [...(mod.fields || []), ...(mod.columns || [])];
  const uniqueFields = [];
  const seenKeys = new Set();
  for (const f of allFields) {
    if (f.key && !seenKeys.has(f.key)) {
      seenKeys.add(f.key);
      uniqueFields.push(f);
    }
  }

  for (const f of uniqueFields) {
    if (f.optionsFrom) {
      if (smallTables.includes(f.optionsFrom)) {
        if (!selectCache[f.optionsFrom] || !selectCache[f.optionsFrom].isFullList) {
          promises.push(getSelectOptions(f.optionsFrom).catch(e => console.error("Prefetch error", e)));
        }
      } else {
        // Large paginated table (like request). Fetch missing records referenced in dataArr!
        if (dataArr && Array.isArray(dataArr)) {
          if (f.optionsFrom === 'request') {
            // Request displayName needs policy, ensure it's fetched
            if (!selectCache['policy']) promises.push(getSelectOptions('policy').catch(e => console.error("Prefetch policy error", e)));
          }
          if (!selectCache[f.optionsFrom]) selectCache[f.optionsFrom] = [];
          const refMod = MODULES[f.optionsFrom];
          const pk = refMod ? refMod.pk : null;
          if (pk) {
            const missingVals = new Set();
            const existingVals = new Set();
            selectCache[f.optionsFrom].forEach(x => {
              if (x[pk] !== undefined && x[pk] !== null) existingVals.add(String(x[pk]));
            });
            dataArr.forEach(r => {
              const val = r[f.key];
              if (val !== undefined && val !== null && !existingVals.has(String(val))) {
                missingVals.add(val);
              }
            });
            if (missingVals.size > 0) {
              const valArray = Array.from(missingVals);
              // Chunk by 50 to avoid URI too long and large IN clauses
              if (!window._prefetchInflight) window._prefetchInflight = {};
              for (let i = 0; i < valArray.length; i += 50) {
                const chunk = valArray.slice(i, i + 50).sort();
                const cacheKey = `${f.optionsFrom}::${chunk.join(',')}`;
                if (window._prefetchInflight[cacheKey]) {
                  promises.push(window._prefetchInflight[cacheKey]);
                  continue;
                }
                // We use the base table GET endpoint with comma-separated IDs
                const endpointPath = `${refMod.endpoint}?${pk}=${chunk.join(',')}&limit=100`;
                const p = apiGet(endpointPath).then(res => {
                  const data = res.data || (Array.isArray(res) ? res : []);
                  data.forEach(d => selectCache[f.optionsFrom].push(d));
                  delete window._prefetchInflight[cacheKey];
                }).catch(e => { console.error("Prefetch missing bulk error", e); delete window._prefetchInflight[cacheKey]; });
                window._prefetchInflight[cacheKey] = p;
                promises.push(p);
              }
            }
          }
        }
      }
    }
  }
  await Promise.all(promises);
}

function formatEmployeeLabel(emp) {
  if (!emp) return '';
  const subInfo = emp.email || emp.username || '';
  const isInactive = String(emp.status || '').toLowerCase() === 'inactive';
  if (isInactive) {
    return subInfo || emp.full_name || '';
  }
  return subInfo ? `${emp.full_name} (${subInfo})` : emp.full_name;
}

window.formatRequestLabel = function (r) {
  if (!r) return '';
  let pName = r.request_type || '';
  try {
    if (typeof selectCache !== 'undefined' && selectCache['policy']) {
      const p = selectCache['policy'].find(x => x.policy_id === r.request_type);
      if (p) pName = p.policy_name || r.request_type;
    }
  } catch (e) { }
  const reqId = (window.getFormattedRequestCode ? window.getFormattedRequestCode(r) : r.request_id) || '';
  const desc = r.description || '';
  const procStatus = r.process_status || '';
  return [pName, desc, procStatus, reqId].filter(x => x !== null && x !== undefined && x !== '').join(' | ');
};

window.formatCompanyLabel = function (r) {
  if (!r) return '';
  const name = r.company_name || '';
  const shortName = r.company_shortname || '';
  const fullName = r.company_fullname || '';
  return [name, shortName, fullName].filter(Boolean).join(' | ');
};

window.formatProcessLabel = function (r) {
  if (!r) return '';
  const id = r.policy_id || r.ticket_type_id || '';
  let name = r.policy_name || r.ticket_name || '';
  if (name.toUpperCase().startsWith('OPPORTUNITY')) {
    name = 'Opportunity';
  }
  return [id, name].filter(Boolean).join(' | ');
};

window.resolveSelectDisplayVal = function (optionsFrom, val) {
  if (!val) return '';
  if (optionsFrom && selectCache[optionsFrom]) {
    const pk = MODULES[optionsFrom] ? MODULES[optionsFrom].pk : 'id';
    const match = selectCache[optionsFrom].find(x => String(x[pk]) === String(val));
    if (match) {
      if (optionsFrom === 'request') {
        return window.formatRequestLabel(match);
      }
      if (optionsFrom === 'my_company' || optionsFrom === 'company') {
        return window.formatCompanyLabel(match);
      }
      if (optionsFrom === 'policy' || optionsFrom === 'helpdesk_policy') {
        return window.formatProcessLabel(match);
      }
      if (optionsFrom === 'employee') {
        return typeof formatEmployeeLabel === 'function' ? formatEmployeeLabel(match) : val;
      }
      if (MODULES[optionsFrom].displayName) {
        return MODULES[optionsFrom].displayName(match);
      }
    }
  }
  return val;
};

function resolveLookupValue(moduleKey, fieldKey, val) {
  if (val === null || val === undefined || val === '') return val;

  // This is a direct value on My Company / Partner Company, not a reference to another company.
  if ((moduleKey === 'my_company' || moduleKey === 'company') && fieldKey === 'company_shortname') return val;
  if (fieldKey === 'country') return val;
  if (fieldKey === 'finance_splits') return val;

  if (fieldKey === 'counter_party') {
    let parsed = null;
    try {
      let cleanVal = val;
      if (typeof val === 'string') {
        cleanVal = val.replace(/"type":"([^"]+)"\s*"id":/g, '"type":"$1","id":')
          .replace(/"id":"([^"]+)"\s*"type":/g, '"id":"$1","type":');
      }
      parsed = typeof cleanVal === 'string' ? JSON.parse(cleanVal) : cleanVal;
    } catch (e) { }

    if (parsed && parsed.type && parsed.id) {
      const typeVal = parsed.type;
      const idVal = parsed.id;

      if (typeVal === 'employee') {
        if (selectCache['employee']) {
          const match = selectCache['employee'].find(x =>
            (x.employee_id && String(x.employee_id).trim().toLowerCase() === String(idVal).trim().toLowerCase()) ||
            (x.email && String(x.email).trim().toLowerCase() === String(idVal).trim().toLowerCase())
          );
          if (match) {
            return `Employee | ${match.full_name || match.email || idVal}`;
          }
        }
        return `Employee | ${idVal}`;
      } else {
        let match = null;
        if (selectCache['company']) {
          match = selectCache['company'].find(x =>
            (x.company_id && String(x.company_id).trim().toLowerCase() === String(idVal).trim().toLowerCase()) ||
            (x.company_shortname && String(x.company_shortname).trim().toLowerCase() === String(idVal).trim().toLowerCase())
          );
        }
        if (!match && selectCache['my_company']) {
          match = selectCache['my_company'].find(x =>
            (x.my_company_id && String(x.my_company_id).trim().toLowerCase() === String(idVal).trim().toLowerCase()) ||
            (x.company_shortname && String(x.company_shortname).trim().toLowerCase() === String(idVal).trim().toLowerCase())
          );
        }
        if (match) {
          const typeLabel = match.type || 'Company';
          const shortName = match.company_shortname || match.company_fullname || match.company_name || idVal;
          const capitalizedType = typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1);
          return `${capitalizedType} | ${shortName}`;
        }
        return `Company | ${idVal}`;
      }
    }
    return val;
  }

  if (fieldKey === 'finance_mappings') {
    let mappings = [];
    try {
      mappings = typeof val === 'string' ? JSON.parse(val) : val;
    } catch (e) { }
    if (!Array.isArray(mappings)) return '';

    const debits = [];
    const credits = [];
    mappings.forEach(m => {
      let accNum = '';
      if (selectCache['finance']) {
        const acc = selectCache['finance'].find(x => String(x.fcid) === String(m.finance_category_id));
        if (acc) accNum = acc.finance_account_number;
      }
      if (!accNum) accNum = m.finance_category_id || '';

      const label = `${accNum} (${m.value === 'WO VAT' ? 'WO VAT' : m.value === 'VAT' ? 'VAT' : 'Total'})`;
      if (m.nature === 'Debit') {
        debits.push(label);
      } else {
        credits.push(label);
      }
    });

    return `Dr: ${debits.join(', ')} | Cr: ${credits.join(', ')}`;
  }

  if (fieldKey === 'currency' || fieldKey === 'base_currency') {
    if (String(val) === '1') return 'VND';
    if (String(val) === '2') return 'USD';
    if (String(val) === '3') return 'EUR';
    if (String(val) === '4') return 'MMK';
    if (String(val) === '5') return 'SGD';
    if (String(val) === '6') return 'THB';
  }

  // Enforce returning only fullname for any employee match in list/detail views
  if (selectCache['employee']) {
    if (!selectCache['employee_index_by_id'] || selectCache['employee_index_by_id'].size !== selectCache['employee'].length) {
      const m = new Map();
      selectCache['employee'].forEach(x => {
        if (x.employee_id) m.set(String(x.employee_id).toLowerCase(), x);
      });
      selectCache['employee_index_by_id'] = m;
    }
    const valStr = String(val).toLowerCase();
    const empMatch = selectCache['employee_index_by_id'].get(valStr);
    if (empMatch) {
      if (['policy_lead', 'sr_owner', 'tier1_approval', 'tier2_approval', 'tier3_approval', 'requester', 'sr_creater', 'created_by', 'updated_by', 'comment_by', 'employee', 'sr_coordinator', 'transaction_managed_by', 'finance_control', 'current_owner', 'direct_manager', 'head_manager', 'manager_email', 'tag', 'exceptions'].includes(fieldKey)) {
        return empMatch.full_name;
      }
    }
  }

  const topMod = MODULES[moduleKey];
  const topFieldDef = topMod ? ((topMod.fields && topMod.fields.find(f => f.key === fieldKey)) || (topMod.columns && topMod.columns.find(c => c.key === fieldKey))) : null;
  const topOptionsFrom = topFieldDef ? topFieldDef.optionsFrom : null;

  // --- OVERRIDE FOR REQUEST ---
  const isRequestField = ['request', 'request_id', 'payment_request', 'invoice_request', 'mtr_request', 'service_request', 'asset_request'].includes(fieldKey) || (topOptionsFrom === 'request');
  if (isRequestField) {
    if (selectCache['request']) {
      if (!selectCache['request_index_by_id'] || selectCache['request_index_by_id'].size !== selectCache['request'].length) {
        const m = new Map();
        selectCache['request'].forEach(x => {
          if (x.request_id) m.set(String(x.request_id).trim().toLowerCase(), x);
        });
        selectCache['request_index_by_id'] = m;
      }
      const match = selectCache['request_index_by_id'].get(String(val).trim().toLowerCase());
      if (match) {
        return window.formatRequestLabel(match);
      }
    }
  }

  // --- OVERRIDE FOR COMPANY/SUPPLIER & COUNTER PARTY ---
  const isCompanyField = ['company_id', 'my_company', 'company_entity', 'company_shortname', 'vendor', 'customer', 'partner', 'company', 'counter_party'].includes(fieldKey) || (topOptionsFrom === 'my_company' || topOptionsFrom === 'company');
  if (isCompanyField) {
    let lookupVal = val;
    let typeVal = 'company';
    if (typeof val === 'string' && val.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(val);
        if (parsed && parsed.id) {
          lookupVal = parsed.id;
          typeVal = parsed.type || 'company';
        }
      } catch (e) { }
    }

    const cleanLookup = String(lookupVal).trim().toLowerCase();

    if (typeVal === 'employee') {
      if (selectCache['employee']) {
        if (!selectCache['employee_index_by_id'] || selectCache['employee_index_by_id'].size !== selectCache['employee'].length) {
          const m = new Map();
          selectCache['employee'].forEach(x => {
            if (x.employee_id) m.set(String(x.employee_id).toLowerCase(), x);
          });
          selectCache['employee_index_by_id'] = m;
        }
        const match = selectCache['employee_index_by_id'].get(cleanLookup);
        if (match) return match.full_name || match.email;
      }
    } else {
      if (selectCache['my_company']) {
        if (!selectCache['my_company_index_shortname'] || selectCache['my_company_index_shortname'].size !== selectCache['my_company'].length * 2) {
          const m = new Map();
          selectCache['my_company'].forEach(x => {
            if (x.my_company_id) m.set(String(x.my_company_id).trim().toLowerCase(), x);
            if (x.company_shortname) m.set(String(x.company_shortname).trim().toLowerCase(), x);
          });
          selectCache['my_company_index_shortname'] = m;
        }
        const match = selectCache['my_company_index_shortname'].get(cleanLookup);
        if (match) {
          return window.formatCompanyLabel(match);
        }
      }
      if (selectCache['company']) {
        if (!selectCache['company_index_shortname'] || selectCache['company_index_shortname'].size !== selectCache['company'].length * 2) {
          const m = new Map();
          selectCache['company'].forEach(x => {
            if (x.company_id) m.set(String(x.company_id).trim().toLowerCase(), x);
            if (x.company_shortname) m.set(String(x.company_shortname).trim().toLowerCase(), x);
          });
          selectCache['company_index_shortname'] = m;
        }
        const match = selectCache['company_index_shortname'].get(cleanLookup);
        if (match) return window.formatCompanyLabel(match);
      }
    }
  }

  // --- OVERRIDE FOR PROCESS (POLICY) ---
  const isProcessField = ['request_type', 'policy_id'].includes(fieldKey) || (topOptionsFrom === 'policy' || topOptionsFrom === 'helpdesk_policy');
  if (isProcessField) {
    if (selectCache['policy']) {
      if (!selectCache['policy_index_id'] || selectCache['policy_index_id'].size !== selectCache['policy'].length) {
        const m = new Map();
        selectCache['policy'].forEach(x => {
          if (x.policy_id) m.set(String(x.policy_id).trim().toLowerCase(), x);
        });
        selectCache['policy_index_id'] = m;
      }
      const match = selectCache['policy_index_id'].get(String(val).trim().toLowerCase());
      if (match) {
        return window.formatProcessLabel(match);
      }
    }
    if (selectCache['helpdesk_policy']) {
      if (!selectCache['helpdesk_policy_index_id'] || selectCache['helpdesk_policy_index_id'].size !== selectCache['helpdesk_policy'].length) {
        const m = new Map();
        selectCache['helpdesk_policy'].forEach(x => {
          if (x.policy_id) m.set(String(x.policy_id).trim().toLowerCase(), x);
        });
        selectCache['helpdesk_policy_index_id'] = m;
      }
      const match = selectCache['helpdesk_policy_index_id'].get(String(val).trim().toLowerCase());
      if (match) {
        return window.formatProcessLabel(match);
      }
    }
  }

  if (['company_id', 'my_company', 'company_entity'].includes(fieldKey)) {
    if (selectCache['my_company']) {
      if (!selectCache['my_company_index_id'] || selectCache['my_company_index_id'].size !== selectCache['my_company'].length) {
        const idMap = new Map();
        selectCache['my_company'].forEach(x => {
          idMap.set(String(x.my_company_id), x);
          idMap.set(String(x.company_shortname), x);
        });
        selectCache['my_company_index_id'] = idMap;
      }
      const match = selectCache['my_company_index_id'].get(String(val));
      if (match) return match.company_shortname || match.company_fullname || val;
    }
  }

  if (fieldKey === 'department_id') {
    if (selectCache['department']) {
      if (!selectCache['department_index_id'] || selectCache['department_index_id'].size !== selectCache['department'].length * 3) {
        const idMap = new Map();
        selectCache['department'].forEach(x => {
          if (x.department_id) idMap.set(String(x.department_id), x);
          if (x.department_name) idMap.set(String(x.department_name), x);
          if (x.department_label) idMap.set(String(x.department_label), x);
        });
        selectCache['department_index_id'] = idMap;
      }
      const match = selectCache['department_index_id'].get(String(val));
      if (match) return match.department_label || match.department_name || val;
    }
  }

  if (fieldKey === 'tier1_approval' && typeof val === 'string' && val.trim().toLowerCase() === 'direct manager') {
    return 'Direct Manager';
  }

  // Handle arrays or string representations of arrays (e.g., [123, 456])
  if (typeof val === 'string' && val.startsWith('[') && val.endsWith(']')) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) {
        return parsed.map(v => resolveLookupValue(moduleKey, fieldKey, v)).filter(Boolean).join(', ');
      }
    } catch (e) {
      // Fallback if not valid JSON
    }
    val = val.slice(1, -1);
  }

  if (fieldKey === 'roles') {
    if (typeof val === 'string') {
      return val.split(',')
        .map(v => v.trim().replace(/^\[|\]$/g, ''))
        .filter(Boolean)
        .join(', ');
    }
    return val;
  }

  const mod = MODULES[moduleKey];
  if (mod && mod.pk === fieldKey) return val;

  // Handle arrays or comma-separated lists of values (like sr_owner or elements)
  if (Array.isArray(val)) {
    return val.map(v => resolveLookupValue(moduleKey, fieldKey, v)).filter(Boolean).join(', ');
  }
  if (typeof val === 'string' && val.includes(',') && fieldKey !== 'view_name' && fieldKey !== 'changes' && fieldKey !== 'counter_party') {
    return val.split(',').map(v => resolveLookupValue(moduleKey, fieldKey, v.trim().replace(/^\[|\]$/g, ''))).filter(Boolean).join(', ');
  }
  if (typeof val === 'string' && val.startsWith('[') && val.endsWith(']')) {
    val = val.slice(1, -1);
  }


  if (!mod) return val;

  // Search in both fields and columns for the definition
  let fieldDef = (mod.fields && mod.fields.find(f => f.key === fieldKey)) ||
    (mod.columns && mod.columns.find(c => c.key === fieldKey));

  // If no fieldDef is found, or fieldDef has no lookup config, try to define a fallback lookup
  let fallbackOptionsFrom = null;
  let fallbackValueKey = 'id';
  let fallbackLabelKey = 'name';

  if (!fieldDef || (!fieldDef.optionsFrom && !fieldDef.staticOptions)) {
    // 1. Employee Lookups
    if (
      ['direct_manager', 'tier_1_approval', 'tier_2_approval', 'tier_3_approval',
        'sr_owner', 'sr_coordinator', 'policy_lead', 'requester', 'sr_creater', 'created_by',
        'updated_by', 'comment_by', 'employee'].includes(fieldKey) ||
      (typeof val === 'string' && val.includes('@'))
    ) {
      fallbackOptionsFrom = 'employee';
      fallbackValueKey = (typeof val === 'string' && val.includes('@')) ? 'email' : 'employee_id';
      fallbackLabelKey = 'full_name';
    }
    // 2. Company / Customer Lookups
    else if (['company_id', 'vendor', 'customer', 'partner', 'my_company', 'company', 'company_entity', 'counter_party', 'company_shortname'].includes(fieldKey)) {
      if (selectCache['my_company']) {
        if (!selectCache['my_company_index_id'] || selectCache['my_company_index_id'].size !== selectCache['my_company'].length) {
          const idMap = new Map();
          selectCache['my_company'].forEach(x => {
            idMap.set(String(x.my_company_id), x);
            idMap.set(String(x.company_shortname), x);
          });
          selectCache['my_company_index_id'] = idMap;
        }
        const match = selectCache['my_company_index_id'].get(String(val));
        if (match) return window.formatCompanyLabel(match) || val;
      }
      if (selectCache['company']) {
        if (!selectCache['company_index_id'] || selectCache['company_index_id'].size !== selectCache['company'].length) {
          const idMap = new Map();
          selectCache['company'].forEach(x => {
            idMap.set(String(x.company_id), x);
            idMap.set(String(x.company_shortname), x);
          });
          selectCache['company_index_id'] = idMap;
        }
        const match = selectCache['company_index_id'].get(String(val));
        if (match) return match.company_name || match.company_shortname || val;
      }
    }
    // 3. Department Lookups
    else if (fieldKey === 'department_id') {
      fallbackOptionsFrom = 'department';
      fallbackValueKey = 'department_id';
      fallbackLabelKey = 'department_name';
    }
    // 4. Policy/Request Type Lookups
    else if (['request_type', 'policy_id'].includes(fieldKey)) {
      fallbackOptionsFrom = 'policy';
      fallbackValueKey = 'policy_id';
      fallbackLabelKey = 'policy_name';
    }
    // 5. Request Lookup
    else if (['request', 'request_id', 'payment_request', 'invoice_request', 'mtr_request', 'service_request', 'asset_request'].includes(fieldKey)) {
      if (selectCache['request']) {
        const reqMatch = selectCache['request'].find(x => String(x.request_id) === String(val));
        if (reqMatch && MODULES['request'] && MODULES['request'].displayName) {
          return MODULES['request'].displayName(reqMatch);
        }
      }
    }
  }

  // 1. Solve static options
  if (fieldDef && fieldDef.staticOptions && Array.isArray(fieldDef.staticOptions)) {
    const sMatch = fieldDef.staticOptions.find(o =>
      (typeof o === 'object' && String(o.value) === String(val)) || (String(o) === String(val))
    );
    if (sMatch) return (typeof sMatch === 'object') ? (sMatch.label || sMatch.value) : sMatch;
  }

  // 2. Solve dynamic optionsFrom (either via config or fallback)
  const optionsFrom = fieldDef ? fieldDef.optionsFrom : fallbackOptionsFrom;
  if (optionsFrom && selectCache[optionsFrom]) {
    const refModKey = optionsFrom;
    const refMod = MODULES[refModKey];
    const optionArr = selectCache[refModKey];

    const valKey = fieldDef ? (fieldDef.optionValue || 'id') : fallbackValueKey;
    const labelKey = fieldDef ? fieldDef.optionLabel : fallbackLabelKey;

    // Create an O(1) Index Map for hyper-fast lookup if not exists
    if (!selectCache[`${refModKey}_index_${valKey}`] || selectCache[`${refModKey}_index_${valKey}`].size !== optionArr.length) {
      const idxMap = new Map();
      for (let i = 0; i < optionArr.length; i++) {
        idxMap.set(String(optionArr[i][valKey]), optionArr[i]);
      }
      selectCache[`${refModKey}_index_${valKey}`] = idxMap;
    }

    const idxMap = selectCache[`${refModKey}_index_${valKey}`];
    let match = idxMap.get(String(val));

    // Fallback for employee module to search by employee_id, email, or username if direct match fails
    if (!match && refModKey === 'employee') {
      const valStr = String(val).toLowerCase();
      match = optionArr.find(x =>
        (x.employee_id && String(x.employee_id).toLowerCase() === valStr) ||
        (x.email && String(x.email).toLowerCase() === valStr) ||
        (x.username && String(x.username).toLowerCase() === valStr)
      );
    }

    // Mismatched configuration fallback: if match not found, try primary key index fallback
    if (!match && refMod && refMod.pk && valKey !== refMod.pk) {
      if (!selectCache[`${refModKey}_index_${refMod.pk}`] || selectCache[`${refModKey}_index_${refMod.pk}`].size !== optionArr.length) {
        const pkIdxMap = new Map();
        for (let i = 0; i < optionArr.length; i++) {
          pkIdxMap.set(String(optionArr[i][refMod.pk]), optionArr[i]);
        }
        selectCache[`${refModKey}_index_${refMod.pk}`] = pkIdxMap;
      }
      match = selectCache[`${refModKey}_index_${refMod.pk}`].get(String(val));
    }

    if (match) {
      if (refModKey === 'employee') {
        return typeof formatEmployeeLabel === 'function' ? formatEmployeeLabel(match) : (match.full_name || val);
      }
      if (refMod && refMod.labelTemplate) {
        let str = refMod.labelTemplate;
        for (const k in match) {
          const mk = match[k] !== null && match[k] !== undefined ? String(match[k]) : '';
          str = str.replace(new RegExp(`{{${k}}}`, 'gi'), mk);
        }
        return str;
      } else if (refMod && refMod.displayName && (!fieldDef || !fieldDef.optionLabel)) {
        return refMod.displayName(match);
      } else if (labelKey) {
        let ol = match[labelKey];
        if (labelKey === 'policy_name' && typeof ol === 'string' && ol.toUpperCase().startsWith('OPPORTUNITY')) {
          ol = 'Opportunity';
        }
        return ol;
      }
    }
  }
  return val;
}

// ============================================================
// NAV
// ============================================================
// MODULE_META now uses i18n t() for dynamic translation
function getModuleMeta(moduleKey) {
  return {
    title: t(`module.${moduleKey}.title`, t(`nav.${moduleKey}`, moduleKey)),
    subtitle: t(`module.${moduleKey}.subtitle`, '')
  };
}

// ============================================================
// ROUTING & NAVIGATION
// ============================================================
window.appNavHistory = window.appNavHistory || [];

function isRootPath(pathStr) {
  if (!pathStr) return true;
  const cleanPath = pathStr.split('&')[0];
  const parts = cleanPath.split('/');
  return parts.length <= 1 || !parts[1];
}

window.goBack = function (fallbackModule) {
  if (window.appNavHistory && window.appNavHistory.length > 1) {
    window.location.hash = window.appNavHistory[window.appNavHistory.length - 2];
  } else {
    window.location.hash = fallbackModule;
  }
};

window.closeTabPane = function (paneId, event) {
  if (event) event.stopPropagation();
  const pane = document.getElementById(paneId);
  if (!pane) return;
  const isClosingActive = pane.id === 'content';
  pane.remove();

  if (isClosingActive) {
    const remainingPanes = Array.from(document.querySelectorAll('.main > .content, .main > [id^="pane-"]'));
    if (remainingPanes.length > 0) {
      const lastPane = remainingPanes[remainingPanes.length - 1];
      window.location.hash = lastPane.dataset.hash || 'my_request';
    } else {
      window.location.hash = 'my_request';
    }
  } else {
    renderTabsBar();
  }
};

window.closeOtherTabs = function (keepPaneId) {
  const panes = Array.from(document.querySelectorAll('.main > .content, .main > [id^="pane-"]'));
  panes.forEach(p => {
    if (p.id !== keepPaneId) {
      p.remove();
    }
  });
  const remaining = document.getElementById(keepPaneId) || document.getElementById('content');
  if (remaining && remaining.id !== 'content') {
    remaining.id = 'content';
    remaining.style.display = '';
    window.location.hash = remaining.dataset.hash || 'my_request';
  }
  renderTabsBar();
  hideTabContextMenu();
};

window.closeTabsToRight = function (currentPaneId) {
  const panes = Array.from(document.querySelectorAll('.main > .content, .main > [id^="pane-"]'));
  const currentIndex = panes.findIndex(p => p.id === currentPaneId);
  if (currentIndex !== -1) {
    for (let i = currentIndex + 1; i < panes.length; i++) {
      panes[i].remove();
    }
  }
  if (!document.getElementById('content')) {
    const pane = document.getElementById(currentPaneId);
    if (pane) {
      pane.id = 'content';
      pane.style.display = '';
      window.location.hash = pane.dataset.hash || 'my_request';
    }
  }
  renderTabsBar();
  hideTabContextMenu();
};

window.closeAllDetailTabs = function () {
  const panes = Array.from(document.querySelectorAll('.main > .content, .main > [id^="pane-"]'));
  let rootPane = null;
  panes.forEach(p => {
    const hash = p.dataset.hash || p.id.replace('pane-', '').replace(/-/, '/');
    if (!isRootPath(hash)) {
      p.remove();
    } else if (!rootPane) {
      rootPane = p;
    }
  });
  if (!document.getElementById('content') && rootPane) {
    rootPane.id = 'content';
    rootPane.style.display = '';
    window.location.hash = rootPane.dataset.hash || 'my_request';
  } else if (!document.getElementById('content')) {
    window.location.hash = 'my_request';
  }
  renderTabsBar();
  hideTabContextMenu();
};

window.closeAllTabs = function () {
  const panes = Array.from(document.querySelectorAll('.main > [id^="pane-"]'));
  panes.forEach(p => p.remove());
  const content = document.getElementById('content');
  if (content) content.remove();
  window.location.hash = 'my_request';
  hideTabContextMenu();
};

window.reloadCurrentTabPane = function (paneId) {
  const pane = document.getElementById(paneId);
  if (pane) {
    const hash = pane.dataset.hash || '';
    pane.remove();
    const content = document.getElementById('content');
    if (content && content.id === paneId) content.remove();
    window.location.hash = '';
    setTimeout(() => {
      window.location.hash = hash || 'my_request';
    }, 10);
  }
  hideTabContextMenu();
};

window.hideTabContextMenu = function () {
  const menu = document.getElementById('tab-context-menu-dropdown');
  if (menu) menu.remove();
};

document.addEventListener('click', (e) => {
  if (!e.target.closest('#tab-context-menu-dropdown')) {
    hideTabContextMenu();
  }
});
document.addEventListener('contextmenu', (e) => {
  if (!e.target.closest('.topbar-tab-item')) {
    hideTabContextMenu();
  }
});

window.showTabContextMenu = function (event, paneId) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  hideTabContextMenu();

  const pane = document.getElementById(paneId);
  if (!pane) return;

  const hash = pane.dataset.hash || '';
  const isRoot = isRootPath(hash);
  const panes = Array.from(document.querySelectorAll('.main > .content, .main > [id^="pane-"]'));
  const currentIndex = panes.findIndex(p => p.id === paneId);
  const hasRightTabs = currentIndex !== -1 && currentIndex < panes.length - 1;
  const hasOtherTabs = panes.length > 1;
  const hasDetailTabs = panes.some(p => !isRootPath(p.dataset.hash || ''));

  const menu = document.createElement('div');
  menu.id = 'tab-context-menu-dropdown';
  menu.className = 'tab-context-menu';

  let menuHtml = `
    <div class="tab-context-menu-item" onclick="closeTabPane('${paneId}', event); hideTabContextMenu();">
      <span class="material-symbols-rounded" style="font-size:16px; opacity:0.7;">close</span>
      <span>Đóng tab này</span>
    </div>
  `;

  if (hasOtherTabs) {
    menuHtml += `
      <div class="tab-context-menu-item" onclick="closeOtherTabs('${paneId}')">
        <span class="material-symbols-rounded" style="font-size:16px; opacity:0.7;">tab_close</span>
        <span>Đóng các tab khác</span>
      </div>
    `;
  }

  if (hasRightTabs) {
    menuHtml += `
      <div class="tab-context-menu-item" onclick="closeTabsToRight('${paneId}')">
        <span class="material-symbols-rounded" style="font-size:16px; opacity:0.7;">tab_close_right</span>
        <span>Đóng các tab bên phải</span>
      </div>
    `;
  }

  if (hasDetailTabs) {
    menuHtml += `
      <div class="tab-context-menu-item" onclick="closeAllDetailTabs()">
        <span class="material-symbols-rounded" style="font-size:16px; opacity:0.7;">clear_all</span>
        <span>Đóng tất cả tab chi tiết</span>
      </div>
    `;
  }

  menuHtml += `
    <div class="tab-context-menu-divider"></div>
    <div class="tab-context-menu-item" onclick="reloadCurrentTabPane('${paneId}')">
      <span class="material-symbols-rounded" style="font-size:16px; opacity:0.7;">refresh</span>
      <span>Tải lại tab</span>
    </div>
  `;

  if (hasOtherTabs) {
    menuHtml += `
      <div class="tab-context-menu-item danger" onclick="closeAllTabs()">
        <span class="material-symbols-rounded" style="font-size:16px;">delete_sweep</span>
        <span>Đóng tất cả tab</span>
      </div>
    `;
  }

  menu.innerHTML = menuHtml;
  document.body.appendChild(menu);

  // Position calculation
  const clickX = event.clientX || 100;
  const clickY = event.clientY || 100;
  const x = Math.min(clickX, window.innerWidth - 210);
  const y = Math.min(clickY, window.innerHeight - 260);
  menu.style.left = `${Math.max(10, x)}px`;
  menu.style.top = `${Math.max(10, y)}px`;
};

window.showTabQuickMenu = function (event) {
  const activePane = document.getElementById('content') || document.querySelector('.main > [id^="pane-"]');
  if (activePane) {
    showTabContextMenu(event, activePane.id);
  }
};

function renderTabsBar() {
  const tabsBar = document.getElementById('topbar-tabs-container') || document.getElementById('tabs-bar');
  if (!tabsBar) return;
  const panes = Array.from(document.querySelectorAll('.main > .content, .main > [id^="pane-"]'));

  if (panes.length === 0) {
    tabsBar.innerHTML = '';
    return;
  }

  let html = '';
  panes.forEach(p => {
    const isActive = p.id === 'content';
    const hash = p.dataset.hash || p.id.replace('pane-', '').replace(/-/, '/');
    let title = p.dataset.title || 'Tab';
    if (title.length > 20) title = title.substring(0, 20) + '...';

    const isRoot = isRootPath(hash);
    const icon = isRoot ? 'grid_view' : 'description';

    html += `
      <div class="topbar-tab-item ${isActive ? 'active' : ''}" onclick="window.location.hash = '${hash}'" oncontextmenu="showTabContextMenu(event, '${p.id}')" title="${escapeHTML(p.dataset.title || '')} (Chuột phải để mở menu thao tác)">
        <span class="material-symbols-rounded" style="font-size:13px; opacity:${isActive ? '0.8' : '0.6'}; flex-shrink:0;">${icon}</span>
        <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:130px;">${escapeHTML(title)}</span>
        ${panes.length > 1 ? `<span class="material-symbols-rounded topbar-tab-close-btn" style="font-size:13px;" onclick="closeTabPane('${p.id}', event)" title="Đóng tab">close</span>` : ''}
      </div>
    `;
  });

  if (panes.length > 1) {
    html += `
      <div class="topbar-tab-item" style="padding:0 6px; height:26px; border-radius:5px; opacity:0.75;" onclick="showTabQuickMenu(event)" title="Tùy chọn quản lý tab">
        <span class="material-symbols-rounded" style="font-size:16px;">more_horiz</span>
      </div>
    `;
  }

  tabsBar.innerHTML = html;
  tabsBar.style.display = 'flex';
}

function updatePaneMeta(title, hashOverride) {
  const content = document.getElementById('content');
  if (content) {
    if (title) content.dataset.title = title.replace(/<[^>]*>?/gm, ''); // Strip HTML if any
    content.dataset.hash = hashOverride || window.location.hash.substring(1);
    content.dataset.isRoot = isRootPath(content.dataset.hash) ? 'true' : 'false';
    if (content.dataset.statusCardsHTML !== undefined) {
      updateGlobalStatusCards(content.dataset.statusCardsHTML);
    }
  }
  const topbarTitle = document.getElementById('topbar-title');
  if (topbarTitle && content && content.dataset.title) {
    topbarTitle.innerHTML = content.dataset.title;
  }
  renderTabsBar();
}

async function handleHashChange() {
  const hash = window.location.hash.substring(1); // Remove '#'

  if (window.setupCompleted === false && hash !== 'setup') {
    window.location.hash = 'setup';
    return;
  }

  if (!hash) {
    if (window.setupCompleted === false) {
      window.location.hash = 'setup';
    } else {
      window.location.hash = 'home';
    }
    return;
  }

  const [path] = hash.split('&');
  const parts = path.split('/');
  const moduleKey = parts[0];

  // Prevent loading restricted modules if permissions map is loaded
  if (window.userPermissionsMap && window.userPermissionsMap[moduleKey] === false) {
    if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
      redirectToAccessDenied();
      return;
    }

    showToast('Access denied: You do not have permission to view this section.', 'warning');
    const fallback = Object.keys(window.userPermissionsMap).find(k => window.userPermissionsMap[k] !== false) || 'my_request';
    window.location.hash = fallback;
    return;
  }

  let oldHash = null;
  if (window.appNavHistory && window.appNavHistory.length > 0) {
    oldHash = window.appNavHistory[window.appNavHistory.length - 1];
  }

  let isBackNavigation = false;
  // History tracking for smart Back button
  if (window.appNavHistory.length > 1 && window.appNavHistory[window.appNavHistory.length - 2] === hash) {
    window.appNavHistory.pop();
    isBackNavigation = true;
  } else if (window.appNavHistory[window.appNavHistory.length - 1] !== hash) {
    window.appNavHistory.push(hash);
  }

  const [pathForCheck] = hash.split('&');
  const pkValCheck = pathForCheck.split('/')[1];

  let oldPathForCheck = oldHash ? oldHash.split('&')[0] : null;

  const isCurrentTargetRoot = isRootPath(pathForCheck);

  // TAB / PANE MANAGEMENT FOR INSTANT NAVIGATION & ROOT VS DETAIL RULES
  if (oldHash && oldHash !== hash && oldPathForCheck !== pathForCheck) {
    const oldPane = document.getElementById('content');
    if (oldPane) {
      const isOldRoot = isRootPath(oldPathForCheck);

      // If opening a new Root view, remove any previous root panes to keep only 1 list tab
      if (isCurrentTargetRoot && isOldRoot) {
        oldPane.remove();
      } else {
        const scrollEl = oldPane.querySelector('.table-container') || oldPane.querySelector('.detail-scroll') || oldPane;
        oldPane.dataset.scrollTop = scrollEl ? scrollEl.scrollTop : 0;
        oldPane.id = 'pane-' + oldPathForCheck.replace(/[^a-zA-Z0-9_-]/g, '-');
        oldPane.style.display = 'none';
      }
    }

    // Clean up any other old root panes when navigating to a new root view
    if (isCurrentTargetRoot) {
      const allPanes = Array.from(document.querySelectorAll('.main > [id^="pane-"]'));
      allPanes.forEach(p => {
        const pHash = p.dataset.hash || p.id.replace('pane-', '').replace(/-/, '/');
        if (isRootPath(pHash)) {
          p.remove();
        }
      });
    }
  }

  let newPaneId = 'pane-' + pathForCheck.replace(/[^a-zA-Z0-9_-]/g, '-');
  let newPane = null;

  if (oldPathForCheck !== pathForCheck) {
    newPane = document.getElementById(newPaneId);
  }

  if (newPane) {
    newPane.id = 'content';
    newPane.style.display = '';
    setTimeout(() => {
      const scrollEl = newPane.querySelector('.table-container') || newPane.querySelector('.detail-scroll') || newPane;
      if (scrollEl && newPane.dataset.scrollTop) scrollEl.scrollTop = parseInt(newPane.dataset.scrollTop, 10);
    }, 10);

    const [path] = hash.split('&');
    const parts = path.split('/');
    currentModule = parts[0];
    currentView = parts[1] ? 'detail' : (['my_request', 'my_approval', 'my_task', 'my_team'].includes(currentModule) ? 'dashboard' : 'table');

    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.id === `nav-${currentModule}`);
    });

    const mod = MODULES[currentModule];
    const meta = getModuleMeta(currentModule);
    const topbarTitle = document.getElementById('topbar-title');
    if (topbarTitle) topbarTitle.innerHTML = newPane.dataset.title || meta.title || (mod ? mod.label : currentModule) || currentModule;
    const topbarSubtitle = document.getElementById('topbar-subtitle');
    if (topbarSubtitle) topbarSubtitle.textContent = meta.subtitle || '';

    updatePaneMeta();
    if (newPane.dataset.dirty === 'true') {
      delete newPane.dataset.dirty;
      if (currentView === 'table') {
        loadModule(currentModule, false);
      } else if (currentView === 'detail') {
        openDetailInternal(currentModule, parts[1], true, true);
      } else if (currentView === 'dashboard') {
        loadDashboardView(currentModule);
      }
    }
    return; // SKIP re-rendering, use cached DOM pane!
  } else {
    let existingContent = document.getElementById('content');
    if (!existingContent) {
      const mainContent = document.querySelector('.main');
      if (mainContent) {
        newPane = document.createElement('div');
        newPane.className = 'content fade-in';
        newPane.id = 'content';
        mainContent.appendChild(newPane);
      }
    }
  }

  const queryParts = hash.split('&').slice(1);
  const queryString = queryParts.join('&');
  const pkVal = parts[1];

  let urlPage = null;
  if (queryString) {
    const params = new URLSearchParams(queryString);
    if (params.has('page')) urlPage = parseInt(params.get('page'));
  }

  const DASHBOARD_VIEWS = ['my_request', 'my_approval', 'my_task', 'my_team'];

  if (moduleKey === 'automation') {
    if (pkVal) {
      loadAutomationDetail(pkVal);
    } else {
      loadAutomationView();
    }
  } else if (moduleKey === 'setup') {
    loadSetupView();
  } else if (moduleKey === 'home') {
    // Dashboard Home View
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.id === 'nav-home');
    });
    currentModule = 'home';
    currentView = 'dashboard';
    const topbarTitle = document.getElementById('topbar-title');
    if (topbarTitle) topbarTitle.innerHTML = 'Dashboard';
    const topbarSubtitle = document.getElementById('topbar-subtitle');
    if (topbarSubtitle) topbarSubtitle.textContent = 'Tổng quan & Thông báo';
    if (typeof loadHomeDashboard === 'function') {
      loadHomeDashboard();
    }
  } else if (DASHBOARD_VIEWS.includes(moduleKey)) {
    // Dashboard View
    if (!window.userPermissionsMap) {
      try {
        window.userPermissionsMap = await apiGet('/permissions/my-slices');
      } catch (err) {
        console.error('Error loading page permissions:', err);
      }
    }
    if (window.userPermissionsMap && window.userPermissionsMap[moduleKey] === false) {
      redirectToAccessDenied();
      return;
    }

    if (pkVal) {
      // Record ID -> open detail in request module
      openDetailInternal('request', pkVal);
    } else {
      document.querySelectorAll('.nav-item').forEach(el => {
        el.classList.toggle('active', el.id === `nav-${moduleKey}`);
      });
      loadDashboardView(moduleKey);
    }
  } else if (MODULES[moduleKey]) {
    if (pkVal) {
      // Record ID provided -> Open Detail View
      openDetailInternal(moduleKey, pkVal);
    } else if (moduleKey === 'cms_tenant_info') {
      // Fetch the single record from the backend, then navigate to detail
      apiGet(MODULES.cms_tenant_info?.endpoint || '/table/cms_tenant_info')
        .then(res => {
          const data = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
          if (data.length > 0) {
            const pkField = MODULES.cms_tenant_info.pk || 'id';
            window.location.hash = `cms_tenant_info/${data[0][pkField]}`;
          } else {
            loadModule(moduleKey, false);
          }
        })
        .catch(err => {
          console.error('Failed to auto-redirect to subscription detail:', err);
          loadModule(moduleKey, false);
        });
    } else {
      if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
      if (urlPage) moduleStates[moduleKey].page = urlPage;

      // Only Module -> Load Table View
      if (currentModule !== moduleKey || currentView !== 'table') {
        const shouldForceReportReload = !!(window.reportReloadNeeded && window.reportReloadNeeded[moduleKey]);
        if (shouldForceReportReload) delete window.reportReloadNeeded[moduleKey];
        const isReturningToSameModuleList = !shouldForceReportReload && (currentModule === moduleKey && currentView === 'detail' && currentData.length > 0 && (!urlPage || urlPage === currentTablePage));
        loadModule(moduleKey, isReturningToSameModuleList);
      } else if (urlPage && urlPage !== currentTablePage) {
        renderTableView(moduleKey, urlPage, false);
      }
    }
  } else {
    window.location.hash = 'home';
  }
}

function formatAutomationDate(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('en-GB', { hour12: false });
}

function automationBadge(text, tone = 'neutral') {
  const styles = {
    active: 'background:#ECFDF5;color:#047857;border-color:#A7F3D0;',
    inactive: 'background:#FEF2F2;color:#B91C1C;border-color:#FECACA;',
    app: 'background:#EFF6FF;color:#1D4ED8;border-color:#BFDBFE;',
    database: 'background:#F5F3FF;color:#6D28D9;border-color:#DDD6FE;',
    neutral: 'background:#F8FAFC;color:#475569;border-color:#E2E8F0;'
  };
  return `<span style="display:inline-flex;align-items:center;height:24px;padding:0 8px;border:1px solid;border-radius:6px;font-size:11px;font-weight:600;font-family:'Inter',sans-serif;${styles[tone] || styles.neutral}">${escapeHTML(text)}</span>`;
}

async function loadAutomationView() {
  currentModule = 'automation';
  currentView = 'table';
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.id === 'nav-automation');
  });

  const content = document.getElementById('content');
  const topbarTitle = document.getElementById('topbar-title');
  const topbarSubtitle = document.getElementById('topbar-subtitle');
  const topbarActions = document.getElementById('topbar-actions-custom');
  if (topbarTitle) topbarTitle.innerHTML = 'Automation';
  if (topbarSubtitle) topbarSubtitle.textContent = 'Manage hard-code and database automations';
  if (topbarActions) topbarActions.innerHTML = '';
  updatePaneMeta('Automation');

  content.innerHTML = `<div class="loading"><div class="spinner"></div> Loading automations...</div>`;
  try {
    const automations = await apiGet('/automations');
    const appCount = automations.filter(a => a.source === 'app').length;
    const dbCount = automations.filter(a => a.source === 'database').length;
    const activeCount = automations.filter(a => a.active).length;
    const totalRuns = automations.reduce((sum, a) => sum + Number(a.run_count || 0), 0);

    content.innerHTML = `
      <div class="view active" id="view-automation" style="display:flex;flex-direction:column;height:100%;overflow:hidden;background:#FFFFFF;font-family:'Inter',sans-serif;">
        <div style="display:grid;grid-template-columns:repeat(4,minmax(160px,1fr));gap:12px;padding:16px 24px;border-bottom:1px solid #E5E7EB;background:#F8FAFC;">
          ${renderAutomationStat('Total', automations.length, 'rule_settings')}
          ${renderAutomationStat('App', appCount, 'code')}
          ${renderAutomationStat('Database', dbCount, 'storage')}
          ${renderAutomationStat('Runs', totalRuns, 'history')}
        </div>
        <div class="dv-search-header" style="padding:12px 24px;display:flex;gap:12px;align-items:center;border-bottom:1px solid #E5E7EB;background:#FFFFFF;height:72px;flex-shrink:0;">
          <div style="position:relative;flex:1;min-width:220px;height:48px;">
            <span class="material-symbols-rounded" style="position:absolute;left:16px;top:50%;transform:translateY(-50%);font-size:18px;color:#6B7280;">search</span>
            <input id="automation-search" type="text" class="search-input form-input" placeholder="Search automation..." oninput="filterAutomationRows()" style="padding:12px 16px 12px 44px;width:100%;border-radius:8px;border:1px solid #E5E7EB;height:48px;font-size:13px;font-family:'Inter',sans-serif;color:#111827;background:#FFFFFF;">
          </div>
          <select id="automation-source-filter" onchange="filterAutomationRows()" style="height:40px;border:1px solid #E5E7EB;border-radius:6px;padding:0 10px;font-size:12px;font-family:'Inter',sans-serif;color:#374151;background:#FFFFFF;">
            <option value="">All sources</option>
            <option value="app">App</option>
            <option value="database">Database</option>
          </select>
          <select id="automation-active-filter" onchange="filterAutomationRows()" style="height:40px;border:1px solid #E5E7EB;border-radius:6px;padding:0 10px;font-size:12px;font-family:'Inter',sans-serif;color:#374151;background:#FFFFFF;">
            <option value="">All status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div class="table-wrapper" style="flex:1;overflow:auto;">
          <table class="data-table">
            <thead>
              <tr class="header-row">
                <th>Automation</th>
                <th>Source</th>
                <th>Tables</th>
                <th>Trigger</th>
                <th>Status</th>
                <th>Runs</th>
                <th>Last Run</th>
              </tr>
            </thead>
            <tbody id="automation-tbody">
              ${automations.map(renderAutomationRow).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    window.automationRows = automations;
  } catch (err) {
    content.innerHTML = `<div style="padding:24px;color:#B91C1C;font-size:13px;">Failed to load automations: ${escapeHTML(err.message)}</div>`;
  }
}

function renderAutomationStat(label, value, icon) {
  return `
    <div style="background:#FFFFFF;border:1px solid #E5E7EB;border-radius:8px;padding:14px 16px;display:flex;align-items:center;gap:12px;">
      <span class="material-symbols-rounded" style="font-size:22px;color:#EA580C;">${icon}</span>
      <div>
        <div style="font-size:11px;color:#64748B;font-weight:600;text-transform:uppercase;">${label}</div>
        <div style="font-size:22px;color:#111827;font-weight:700;line-height:1.2;">${value}</div>
      </div>
    </div>
  `;
}

function renderAutomationRow(item) {
  const tableText = (item.tables || []).slice(0, 4).join(', ') + ((item.tables || []).length > 4 ? ` +${item.tables.length - 4}` : '');
  return `
    <tr class="automation-row" data-source="${escapeHTML(item.source)}" data-active="${item.active ? 'active' : 'inactive'}" data-search="${escapeHTML(`${item.name} ${item.description} ${item.trigger} ${(item.tables || []).join(' ')}`.toLowerCase())}" onclick="window.location.hash='automation/${encodeURIComponent(item.id)}'" style="cursor:pointer;">
      <td>
        <div style="font-size:13px;font-weight:700;color:#111827;">${escapeHTML(item.name)}</div>
        <div style="font-size:11px;color:#64748B;margin-top:3px;">${escapeHTML(item.id)}</div>
      </td>
      <td>${automationBadge(item.source === 'database' ? 'Database' : 'App', item.source)}</td>
      <td style="font-size:12px;color:#374151;">${escapeHTML(tableText || '-')}</td>
      <td style="font-size:12px;color:#374151;max-width:360px;">${escapeHTML(item.trigger || '-')}</td>
      <td>${automationBadge(item.active ? 'Active' : 'Inactive', item.active ? 'active' : 'inactive')}</td>
      <td style="font-size:12px;font-weight:700;color:#111827;">${Number(item.run_count || 0)}</td>
      <td style="font-size:12px;color:#64748B;">${formatAutomationDate(item.last_run_at)}</td>
    </tr>
  `;
}

function filterAutomationRows() {
  const q = (document.getElementById('automation-search')?.value || '').toLowerCase();
  const source = document.getElementById('automation-source-filter')?.value || '';
  const active = document.getElementById('automation-active-filter')?.value || '';
  document.querySelectorAll('.automation-row').forEach(row => {
    const matchText = !q || row.dataset.search.includes(q);
    const matchSource = !source || row.dataset.source === source;
    const matchActive = !active || row.dataset.active === active;
    row.style.display = (matchText && matchSource && matchActive) ? '' : 'none';
  });
}

async function loadAutomationDetail(automationId) {
  currentModule = 'automation';
  currentView = 'detail';
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.id === 'nav-automation');
  });
  const content = document.getElementById('content');
  const topbarTitle = document.getElementById('topbar-title');
  const topbarSubtitle = document.getElementById('topbar-subtitle');
  const topbarActions = document.getElementById('topbar-actions-custom');
  if (topbarTitle) topbarTitle.innerHTML = 'Automation Detail';
  if (topbarSubtitle) topbarSubtitle.textContent = automationId;
  if (topbarActions) topbarActions.innerHTML = '';
  updatePaneMeta('Automation Detail');

  content.innerHTML = `<div class="loading"><div class="spinner"></div> Loading automation detail...</div>`;
  try {
    const item = await apiGet(`/automations/${encodeURIComponent(automationId)}`);
    if (topbarTitle) topbarTitle.innerHTML = escapeHTML(item.name);
    if (topbarSubtitle) topbarSubtitle.textContent = item.description || '';
    content.innerHTML = renderAutomationDetail(item);
  } catch (err) {
    content.innerHTML = `<div style="padding:24px;color:#B91C1C;font-size:13px;">Failed to load automation: ${escapeHTML(err.message)}</div>`;
  }
}

function renderAutomationDetail(item) {
  const logs = item.logs || [];
  return `
    <div class="view active automation-detail detail-view-2" style="display:flex;flex-direction:column;height:100%;overflow:hidden;background:#F8FAFC;font-family:'Inter',sans-serif;">
      <div class="detail-layout" style="display:flex;gap:24px;padding:24px;flex:1;min-height:0;overflow:hidden;background:#F8FAFC;">
        <div class="detail-left" style="flex:0 0 42%;max-width:42%;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:8px;padding:24px;display:flex;flex-direction:column;gap:18px;box-shadow:0 1px 3px rgba(0,0,0,0.04);overflow:auto;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;">
            <div>
              <button class="btn btn-outline btn-sm" onclick="window.location.hash='automation'" style="margin-bottom:14px;"><span class="material-symbols-rounded" style="font-size:16px;">arrow_back</span> Back</button>
              <div style="font-size:20px;font-weight:800;color:#111827;line-height:1.25;">${escapeHTML(item.name)}</div>
              <div style="font-size:12px;color:#64748B;margin-top:6px;">${escapeHTML(item.id)}</div>
            </div>
            <button class="btn btn-sm" onclick="toggleAutomationActive('${escapeHTML(item.id)}', ${item.active ? 'false' : 'true'})" style="background:${item.active ? '#FEF2F2' : '#ECFDF5'};color:${item.active ? '#B91C1C' : '#047857'};border:1px solid ${item.active ? '#FECACA' : '#A7F3D0'};">
              <span class="material-symbols-rounded" style="font-size:16px;">${item.active ? 'pause_circle' : 'play_circle'}</span>
              ${item.active ? 'Set Inactive' : 'Set Active'}
            </button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${automationBadge(item.source === 'database' ? 'Database' : 'App', item.source)}
            ${automationBadge(item.active ? 'Active' : 'Inactive', item.active ? 'active' : 'inactive')}
            ${automationBadge(item.type || 'automation')}
          </div>
          ${automationInfoBlock('Tables', (item.tables || []).join(', ') || '-')}
          ${automationInfoBlock('Trigger', item.trigger || '-')}
          ${automationInfoBlock('Condition', item.condition || '-')}
          ${automationInfoBlock('Schedule', item.schedule || '-')}
          ${automationInfoBlock('Output', item.output || '-')}
          ${automationInfoBlock('Description', item.description || '-')}
          ${automationInfoBlock('Code Location', item.code_location || '-')}
        </div>
        <div class="detail-right" style="flex:1;display:flex;flex-direction:column;min-width:0;overflow:hidden;">
          <div class="detail-right-card" style="background:#FFFFFF;border:1px solid #E5E7EB;border-radius:8px;padding:20px;display:flex;flex-direction:column;box-shadow:0 1px 3px rgba(0,0,0,0.04);flex:1;min-height:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
              <div>
                <div style="font-size:14px;font-weight:800;color:#111827;">Automation Run Logs</div>
                <div style="font-size:11px;color:#64748B;margin-top:3px;">${Number(item.run_count || 0)} total runs, showing latest ${logs.length}</div>
              </div>
              <button class="btn btn-outline btn-sm" onclick="loadAutomationDetail('${escapeHTML(item.id)}')"><span class="material-symbols-rounded" style="font-size:16px;">refresh</span> Refresh</button>
            </div>
            <div class="table-wrapper" style="flex:1;overflow:auto;border:1px solid #E5E7EB;border-radius:8px;">
              <table class="data-table">
                <thead>
                  <tr class="header-row">
                    <th>Run At</th>
                    <th>Status</th>
                    <th>Table</th>
                    <th>Record</th>
                    <th>Changed Columns</th>
                    <th>Output</th>
                  </tr>
                </thead>
                <tbody>
                  ${logs.length ? logs.map(renderAutomationLogRow).join('') : `<tr><td colspan="6" style="text-align:center;color:#64748B;font-size:12px;padding:24px;">No run logs yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function automationInfoBlock(label, value) {
  return `
    <div>
      <div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;margin-bottom:6px;">${escapeHTML(label)}</div>
      <div style="font-size:13px;color:#111827;line-height:1.5;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:8px;padding:10px 12px;">${escapeHTML(value)}</div>
    </div>
  `;
}

function renderAutomationLogRow(log) {
  const output = log.output_snapshot ? JSON.stringify(log.output_snapshot) : '-';
  const columns = Array.isArray(log.changed_columns) ? log.changed_columns.join(', ') : '-';
  return `
    <tr>
      <td style="font-size:12px;color:#374151;">${formatAutomationDate(log.run_at)}</td>
      <td>${automationBadge(log.status || 'success', log.status === 'failed' ? 'inactive' : 'active')}</td>
      <td style="font-size:12px;color:#374151;">${escapeHTML(log.table_name || '-')}</td>
      <td style="font-size:12px;color:#374151;">${escapeHTML(log.record_id || '-')}</td>
      <td style="font-size:12px;color:#374151;">${escapeHTML(columns)}</td>
      <td style="font-size:11px;color:#64748B;max-width:280px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHTML(output)}">${escapeHTML(output)}</td>
    </tr>
  `;
}

async function toggleAutomationActive(automationId, active) {
  try {
    await apiPut(`/automations/${encodeURIComponent(automationId)}/active`, { active });
    await loadAutomationDetail(automationId);
  } catch (err) {
    alert(`Failed to update automation status: ${err.message}`);
  }
}

async function loadModule(moduleKey, skipFetch = false) {
  currentModule = moduleKey;
  currentView = 'table';
  if (!skipFetch) currentSearch = '';
  // selectCache = {}; // REMOVED: Keep cache for performance
  if (!skipFetch) selectedIds.clear();

  loadPersistedFilters(moduleKey);

  if (moduleStates[moduleKey] && moduleStates[moduleKey].search !== undefined) {
    currentSearch = moduleStates[moduleKey].search;
  } else if (!skipFetch) {
    currentSearch = '';
  }

  // Update nav UI directly here instead of re-rendering whole sidebar
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.id === `nav-${moduleKey}`);
  });

  // Update topbar
  const mod = MODULES[moduleKey];
  const meta = getModuleMeta(moduleKey);
  const titleText = meta.title || (mod ? mod.label : '') || moduleKey;
  const topbarTitle = document.getElementById('topbar-title'); if (topbarTitle) topbarTitle.innerHTML = titleText;
  const _tbSub = document.getElementById('topbar-subtitle'); if (_tbSub) _tbSub.textContent = meta.subtitle || '';
  const _tbAct = document.getElementById('topbar-actions-custom'); if (_tbAct) _tbAct.innerHTML = ''; // Clear old actions
  updatePaneMeta(titleText);

  if (moduleKey === 'home') {
    if (typeof loadHomeDashboard === 'function') {
      await loadHomeDashboard();
    }
  } else if (moduleKey === 'assigned_task') {
    await renderAssignedTaskKanbanView(moduleKey, skipFetch);
  } else {
    const savedPage = moduleStates[moduleKey] ? moduleStates[moduleKey].page : 1;
    await renderTableView(moduleKey, savedPage, skipFetch);
  }
}

// ============================================================
// TABLE VIEW FILTERS & METRIC CARDS
// ============================================================
let activeDropdownFilters = {};

// ============================================================
// PERSISTENT FILTER LOGIC (LOCALSTORAGE PER USER & MODULE)
// ============================================================
function resolveCurrentEmployeeId() {
  try {
    const userStr = localStorage.getItem('crc_user');
    if (!userStr) return 'guest';
    const userObj = JSON.parse(userStr);

    if (userObj.employee_id) return String(userObj.employee_id).toLowerCase().trim();
    if (userObj.employeeId) return String(userObj.employeeId).toLowerCase().trim();

    const email = (userObj.email || '').toLowerCase().trim();
    const username = (userObj.username || '').toLowerCase().trim();

    const mapStr = localStorage.getItem('crc_employee_map');
    if (mapStr) {
      const map = JSON.parse(mapStr);
      if (email && map[email]) return map[email];
      if (username && map[username]) return map[username];
    }

    if (selectCache['employee'] && Array.isArray(selectCache['employee'])) {
      const found = selectCache['employee'].find(e =>
        (email && e.email && e.email.toLowerCase().trim() === email) ||
        (username && e.username && e.username.toLowerCase().trim() === username)
      );
      if (found && found.employee_id) {
        const empId = String(found.employee_id).toLowerCase().trim();
        try {
          const map = mapStr ? JSON.parse(mapStr) : {};
          if (email) map[email] = empId;
          if (username) map[username] = empId;
          localStorage.setItem('crc_employee_map', JSON.stringify(map));
        } catch (e) { }
        return empId;
      }
    }

    if (email) return email;
    if (username) return username;
  } catch (e) { }
  return 'guest';
}

function getFilterStorageKey(moduleKey) {
  const empId = resolveCurrentEmployeeId().replace(/[^a-z0-9_-]/g, '_');
  return `crc_filter_${empId}_${moduleKey}`;
}

function isFilterValueChecked(filterSet, val) {
  if (!(filterSet instanceof Set) || filterSet.size === 0) return false;
  const valStr = String(val).trim();
  if (filterSet.has(valStr)) return true;
  const valLower = valStr.toLowerCase();
  for (const fv of filterSet) {
    if (String(fv).trim().toLowerCase() === valLower) return true;
  }
  return false;
}

window.savePersistedFilters = function (moduleKey) {
  if (!moduleKey) return;
  try {
    const key = getFilterStorageKey(moduleKey);
    const dropdownFiltersObj = {};

    const isDashboard = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey);
    const filterSource = isDashboard ? dashboardFilters : (activeDropdownFilters[moduleKey] || {});

    for (const [fKey, fSet] of Object.entries(filterSource)) {
      if (fSet && fSet instanceof Set && fSet.size > 0) {
        dropdownFiltersObj[fKey] = Array.from(fSet);
      }
    }
    const search = moduleStates[moduleKey]?.search || '';
    const serverSearch = moduleStates[moduleKey]?.serverSearch || '';

    const payload = {
      dropdownFilters: dropdownFiltersObj,
      search: search,
      serverSearch: serverSearch
    };
    console.log('[FilterCache Debug] Saving filters under key:', key, 'payload:', payload);
    localStorage.setItem(key, JSON.stringify(payload));
  } catch (e) {
    console.warn('[FilterCache] Failed to save filter state:', e);
  }
};

window.loadPersistedFilters = function (moduleKey) {
  if (!moduleKey) return;
  const isDashboard = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey);

  if (isDashboard) {
    dashboardFilters = {};
  } else {
    activeDropdownFilters[moduleKey] = {};
  }

  try {
    const key = getFilterStorageKey(moduleKey);
    const saved = localStorage.getItem(key);
    console.log('[FilterCache Debug] Loading filters under key:', key, 'saved value:', saved);
    if (!saved) return;
    const payload = JSON.parse(saved);

    if (payload.dropdownFilters && typeof payload.dropdownFilters === 'object') {
      if (isDashboard) {
        for (const [fKey, valArray] of Object.entries(payload.dropdownFilters)) {
          if (Array.isArray(valArray) && valArray.length > 0) {
            dashboardFilters[fKey] = new Set(valArray);
          }
        }
      } else {
        activeDropdownFilters[moduleKey] = {};
        for (const [fKey, valArray] of Object.entries(payload.dropdownFilters)) {
          if (Array.isArray(valArray) && valArray.length > 0) {
            activeDropdownFilters[moduleKey][fKey] = new Set(valArray);
          }
        }
      }
    }

    if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
    if (payload.search && !moduleStates[moduleKey].search) {
      moduleStates[moduleKey].search = payload.search;
    }
    if (payload.serverSearch && !moduleStates[moduleKey].serverSearch) {
      moduleStates[moduleKey].serverSearch = payload.serverSearch;
    }
  } catch (e) {
    console.warn('[FilterCache] Failed to load filter state:', e);
  }
};

function getFiscalYear(dateVal) {
  if (!dateVal) return 'N/A';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return 'N/A';
  return String(d.getFullYear());
}

function formatNumber(val) {
  if (val === null || val === undefined || val === '') return '';
  const num = Number(val);
  if (!isNaN(num)) return num.toLocaleString('en-US');
  return val;
}

window.formatExchangeRate = function (val) {
  if (val === null || val === undefined || val === '') return '';
  const num = Number(val);
  if (!isNaN(num)) {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return val;
};

function isNumericFieldKey(key, type) {
  if (!key) return false;
  const k = String(key).toLowerCase();
  if (k === 'counter_party') return false;
  if (k === 'vat' || k.includes('vat') || k.includes('value_before_vat')) {
    return true;
  }
  if (
    k.includes('code') ||
    k.includes('type') ||
    k.includes('phone') ||
    k.includes('account') ||
    k.includes('identity') ||
    k.includes('number') ||
    k.includes('id') ||
    k.includes('username') ||
    k.includes('password') ||
    k.includes('email') ||
    k.includes('date') ||
    k.includes('time')
  ) {
    return false;
  }
  if (type === 'number') return true;
  return (
    k.includes('amount') ||
    k.includes('price') ||
    k.includes('cost') ||
    k.includes('total') ||
    k.includes('budget') ||
    k.includes('tax') ||
    k.includes('value') ||
    k.includes('balance') ||
    k.includes('rate') ||
    k === 'qty' ||
    k.includes('quantity') ||
    k.includes('limit') ||
    k.includes('count') ||
    k.includes('debit') ||
    k.includes('credit') ||
    k === 'vat' ||
    k.includes('vat')
  );
}

function resolveCompanyForRecord(rowData) {
  if (!rowData) return 'N/A';

  if (rowData.company_shortname) return rowData.company_shortname;

  const idToResolve = rowData.company_entity || rowData.company_id || rowData.my_company;

  if (idToResolve && selectCache['my_company']) {
    if (!selectCache['my_company_index_by_id']) {
      const m = new Map();
      selectCache['my_company'].forEach(c => m.set(String(c.my_company_id), c));
      selectCache['my_company_index_by_id'] = m;
    }
    const comp = selectCache['my_company_index_by_id'].get(String(idToResolve));
    if (comp) return comp.company_shortname || comp.company_fullname || 'N/A';
  }

  if (rowData.company_id && typeof rowData.company_id === 'string') {
    return rowData.company_id;
  }


  if (!rowData.request) return 'N/A';

  if (selectCache['request']) {
    if (!selectCache['request_index_by_id'] || selectCache['request_index_by_id'].size !== selectCache['request'].length) {
      const m = new Map();
      selectCache['request'].forEach(x => m.set(String(x.request_id), x));
      selectCache['request_index_by_id'] = m;
    }
    const req = selectCache['request_index_by_id'].get(String(rowData.request));

    if (req && req.requester) {
      if (selectCache['employee']) {
        if (!selectCache['employee_index_by_email_or_id'] || selectCache['employee_index_by_email_or_id'].size === 0) {
          const m = new Map();
          selectCache['employee'].forEach(x => {
            if (x.email) m.set(x.email.toLowerCase(), x);
            if (x.employee_id) m.set(x.employee_id.toLowerCase(), x);
          });
          selectCache['employee_index_by_email_or_id'] = m;
        }
        const emp = selectCache['employee_index_by_email_or_id'].get(req.requester.toLowerCase());

        if (emp) {
          if (emp.company_shortname) return emp.company_shortname;
          if (emp.company_id && selectCache['my_company']) {
            if (!selectCache['my_company_index_by_id']) {
              const m = new Map();
              selectCache['my_company'].forEach(c => m.set(String(c.my_company_id), c));
              selectCache['my_company_index_by_id'] = m;
            }
            const comp = selectCache['my_company_index_by_id'].get(String(emp.company_id));
            if (comp) return comp.company_shortname || comp.company_fullname || 'N/A';
          }
        }
      }
    }
  }
  return 'N/A';
}

function getTableDropdownValue(moduleKey, row, key) {
  if (!row) return 'N/A';
  if (moduleKey === 'employee' || moduleKey === 'employee_active') {
    if (key === 'my_company') return row.company_shortname || 'N/A';
    if (key === 'department_name') return row.department_name || 'N/A';
    if (key === 'status') return row.status || 'Inactive';
  }
  if (moduleKey === 'payment') {
    if (key === 'my_company') return resolveCompanyForRecord(row);
    if (key === 'payment_type') return row.payment_type || 'N/A';
    if (key === 'payment_status') return row.payment_status || 'N/A';
    if (key === 'payment_method') return row.payment_method || 'N/A';
    if (key === 'fy') return getFiscalYear(row.created_date);
  }

  if (['my_request', 'my_approval', 'my_task', 'my_team', 'request'].includes(moduleKey)) {
    if (key === 'policy_name') return row.policy_name || resolveLookupValue(moduleKey, 'request_type', row.request_type) || 'N/A';
    if (key === 'status') return moduleKey === 'my_task' ? (row.process_status || 'N/A') : (row.sr_status || 'N/A');
    if (key === 'sr_status') return row.sr_status || 'N/A';
    if (key === 'process_status') return row.process_status || 'Not started yet';
    if (key === 'approval_status') return row.approval_status || getApprovalStatusForUser(row) || 'N/A';
    if (key === 'request_type') return resolveLookupValue(moduleKey, 'request_type', row.request_type) || row.request_type || 'N/A';
  }
  if (key === 'my_company') return resolveCompanyForRecord(row);
  if (key === 'fy') return row.fy || getFiscalYear(row.contract_signed_date || row.sr_submitted_date || row.sr_created_date || row.created_date || row.log_time);
  if (key === 'month' && row.log_time) return String(new Date(row.log_time).getMonth() + 1).padStart(2, '0');
  if (key === 'year' && row.log_time) return String(new Date(row.log_time).getFullYear());
  return resolveLookupValue(moduleKey, key, row[key]) || row[key] || 'N/A';
}

function rowMatchesTableFilters(moduleKey, row, { search = '', colFilters = {}, dropdownFilters = {}, excludeFilterKey = null } = {}) {
  if (search) {
    let rowText = '';
    for (const k in row) {
      rowText += ' ' + String(row[k] || '');
      const resolved = resolveLookupValue(moduleKey, k, row[k]);
      if (resolved && resolved !== row[k]) rowText += ' ' + String(resolved);
    }
    if (!rowText.toLowerCase().includes(search)) return false;
  }

  for (const [key, filterVal] of Object.entries(colFilters || {})) {
    if (!filterVal) continue;
    const val = resolveLookupValue(moduleKey, key, row[key]);
    if (!String(val || '').toLowerCase().includes(filterVal)) return false;
  }

  for (const [key, filterValues] of Object.entries(dropdownFilters || {})) {
    if (key === excludeFilterKey || !(filterValues instanceof Set) || filterValues.size === 0) continue;
    const rowVal = getTableDropdownValue(moduleKey, row, key);
    let hasMatch = filterValues.has(String(rowVal));
    if (!hasMatch && (key === 'my_company' || key === 'company_id' || key === 'company_entity')) {
      const rawId = String(row.my_company || row.company_id || row.company_entity || '');
      if (rawId && filterValues.has(rawId)) hasMatch = true;
    }
    if (!hasMatch) return false;
  }

  return true;
}
// ============================================================
// CHILD TABLE CLIENT-SIDE PAGINATION (DOM post-processing)
// Runs after child table HTML is injected.
// ============================================================
function applyChildTablePagination(container, childKey, tabPane = null) {
  if (!container) return;
  const PAGE_SIZE = 50;

  const table = container.querySelector('table');
  if (!table) return;
  const tbody = table.querySelector('tbody');
  if (!tbody) return;
  const allRows = Array.from(tbody.querySelectorAll('tr'));
  const total = allRows.length;
  if (total === 0) return;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  let currentPage = 1;

  container.querySelectorAll(':scope > .ct-pager-footer').forEach(el => el.remove());

  // Keep each child table footer scoped to its own tab pane.
  const footerParent = container;

  function renderPage(page) {
    currentPage = Math.max(1, Math.min(page, totalPages));
    allRows.forEach((row, i) => {
      row.style.display = (i >= (currentPage - 1) * PAGE_SIZE && i < currentPage * PAGE_SIZE) ? '' : 'none';
    });
    const info = footerParent.querySelector('.ct-page-info');
    const prev = footerParent.querySelector('.ct-prev-btn');
    const next = footerParent.querySelector('.ct-next-btn');
    const pageButtons = footerParent.querySelector('.ct-page-buttons');
    const startRecord = (currentPage - 1) * PAGE_SIZE + 1;
    const endRecord = Math.min(currentPage * PAGE_SIZE, total);
    if (info) {
      info.innerHTML = `Showing <strong style="color:#111827;">${startRecord}-${endRecord}</strong> of <strong style="color:#111827;">${total}</strong> records`;
    }
    if (prev) prev.disabled = currentPage <= 1;
    if (next) next.disabled = currentPage >= totalPages;
    if (pageButtons) {
      pageButtons.innerHTML = buildChildPageButtonsHTML();
      pageButtons.querySelectorAll('.ct-page-btn').forEach(btn => {
        btn.addEventListener('click', () => renderPage(parseInt(btn.dataset.page, 10)));
      });
    }
  }

  function buildChildPageButtonsHTML() {
    if (totalPages <= 1) return '';
    return Array.from({ length: totalPages }).map((_, i) => {
      const pageNum = i + 1;
      const isActive = pageNum === currentPage;
      if (totalPages > 5 && pageNum !== 1 && pageNum !== totalPages && Math.abs(pageNum - currentPage) > 1) {
        if (pageNum === 2 || pageNum === totalPages - 1) {
          return `<span style="color:#9CA3AF;padding:0 4px;">...</span>`;
        }
        return '';
      }
      return `<button class="btn pagination-page-btn ct-page-btn${isActive ? ' is-active' : ''}" data-page="${pageNum}" style="height:28px !important;width:28px !important;min-width:28px !important;padding:0 !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;font-size:12px !important;border:1px solid ${isActive ? '#F97316' : '#E5E7EB'} !important;border-radius:6px !important;background:${isActive ? '#FFF7ED' : '#FFFFFF'} !important;color:${isActive ? '#EA580C' : '#374151'} !important;font-weight:${isActive ? '600' : '500'} !important;cursor:pointer;transition:all 0.2s ease;">${pageNum}</button>`;
    }).join('');
  }

  // ── Restore container scroll (undo any previous override) ────────────
  container.style.display = 'flex';
  container.style.flexDirection = 'column';
  container.style.minHeight = '0';
  container.style.overflow = 'hidden';
  const wrapper = table.closest('.table-responsive');
  if (wrapper) {
    wrapper.style.flex = '1 1 auto';
    wrapper.style.minHeight = '0';
    wrapper.style.overflowY = 'auto';
    wrapper.style.overflowX = 'auto';
  }

  // ── Detect style context ───────────────────────────────────────────────
  const isLight = container.closest('[style*="background: transparent"]') !== null ||
    container.closest('[style*="background:transparent"]') !== null;
  const footerBrd = isLight ? '#E2E8F0' : 'var(--border)';

  const footer = document.createElement('div');
  footer.className = 'ct-pager-footer pagination-container';
  footer.style.cssText =
    `display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto;padding:8px 12px;flex-shrink:0;width:100%;z-index:10;` +
    `background:#FFFFFF;border-top:1px solid ${footerBrd};` +
    `font-family:Inter,sans-serif;`;

  const btnStyle =
    `height:28px !important;display:inline-flex;align-items:center;gap:4px;padding:4px 10px !important;` +
    `border:1px solid #E5E7EB !important;border-radius:6px;background:#FFFFFF !important;color:#374151 !important;` +
    `font-size:12px;font-weight:500;cursor:pointer;font-family:inherit;line-height:1.5;`;

  footer.innerHTML =
    `<div class="ct-page-info" style="font-size:12px;font-weight:500;color:#6B7280;font-family:'Inter',sans-serif;">` +
    `Showing <strong style="color:#111827;">1-${Math.min(PAGE_SIZE, total)}</strong> of <strong style="color:#111827;">${total}</strong> records</div>` +
    (totalPages > 1
      ? `<div class="pagination-controls" style="display:flex;gap:6px;align-items:center;height:32px;">` +
      `<button class="btn ct-prev-btn" style="${btnStyle}">${t('table.prev', 'Prev')}</button>` +
      `<span class="ct-page-buttons" style="display:flex;gap:6px;align-items:center;">${buildChildPageButtonsHTML()}</span>` +
      `<button class="btn ct-next-btn" style="${btnStyle}">${t('table.next', 'Next')}</button>` +
      `</div>`
      : '');

  if (totalPages > 1) {
    footer.querySelector('.ct-prev-btn').addEventListener('click', () => renderPage(currentPage - 1));
    footer.querySelector('.ct-next-btn').addEventListener('click', () => renderPage(currentPage + 1));
  }

  container.appendChild(footer);

  renderPage(1);
}

window.updateGlobalStatusCards = function (html) {
  const globalContainer = document.getElementById('global-status-cards-container');
  if (!globalContainer) return;
  const content = document.getElementById('content');
  if (content && html !== undefined) {
    content.dataset.statusCardsHTML = html;
  }
  if (html && html.trim()) {
    globalContainer.innerHTML = `<div class="dv-status-cards-outer" style="flex-shrink:0; padding:10px 16px; width:100%; box-sizing:border-box;">${html}</div>`;
    globalContainer.style.display = 'block';
  } else {
    globalContainer.innerHTML = '';
    globalContainer.style.display = 'none';
  }
};

function buildTableStatusCards(moduleKey, data) {
  if (moduleKey === 'contract') {
    let totalContracts = typeof currentTableTotal !== 'undefined' ? currentTableTotal : data.length;

    let typeSums = {};
    data.forEach(r => {
      const typeKey = r.type_key || (Number(r.type) === 69 ? 'selling' : (Number(r.type) === 70 ? 'buying' : (Number(r.type) === 71 ? 'internal' : String(r.type || 'unknown').toLowerCase())));
      const type = typeKey.charAt(0).toUpperCase() + typeKey.slice(1).toLowerCase();
      const val = parseFloat(r.value_before_vat) || 0;
      const vat = parseFloat(r.vat_value) || 0;
      const curr = (r.currency || 'VND').trim().toUpperCase();
      const totalVal = val + vat;

      if (!typeSums[type]) {
        typeSums[type] = {};
      }
      typeSums[type][curr] = (typeSums[type][curr] || 0) + totalVal;
    });

    const typeCounts = {};
    if (currentFacetedSummary && currentFacetedSummary.type) {
      Object.entries(currentFacetedSummary.type).forEach(([k, v]) => {
        const typeKey = String(k).trim().toLowerCase();
        const type = typeKey.charAt(0).toUpperCase() + typeKey.slice(1).toLowerCase();
        typeCounts[type] = (typeCounts[type] || 0) + v;
      });
    } else {
      data.forEach(r => {
        const typeKey = r.type_key || (Number(r.type) === 69 ? 'selling' : (Number(r.type) === 70 ? 'buying' : (Number(r.type) === 71 ? 'internal' : String(r.type || 'unknown').toLowerCase())));
        const type = typeKey.charAt(0).toUpperCase() + typeKey.slice(1).toLowerCase();
        typeCounts[type] = (typeCounts[type] || 0) + 1;
      });
    }

    const formatSums = (sums) => {
      return Object.entries(sums)
        .map(([curr, sum]) => `${curr} ${formatNumber(Math.round(sum))}`)
        .join(' / ');
    };

    const cardConfigMap = {
      'selling': { label: 'Selling Contracts', color: '#10b981', bg: '#ecfdf5', icon: 'sell' },
      'buying': { label: 'Buying Contracts', color: '#3b82f6', bg: '#eff6ff', icon: 'shopping_cart' },
      'internal': { label: 'Internal Contracts', color: '#7c3aed', bg: '#f5f3ff', icon: 'sync_alt' }
    };

    const palette = [
      { color: '#10b981', bg: '#ecfdf5', icon: 'sell' },
      { color: '#3b82f6', bg: '#eff6ff', icon: 'shopping_cart' },
      { color: '#7c3aed', bg: '#f5f3ff', icon: 'sync_alt' },
      { color: '#f97316', bg: '#fff1e8', icon: 'description' },
      { color: '#0284c7', bg: '#e0f2fe', icon: 'contract' },
      { color: '#64748b', bg: '#f3f4f6', icon: 'folder' }
    ];

    const cards = [
      { label: 'Total Contracts', count: totalContracts, detail: '', color: '#f97316', bg: '#fff1e8', icon: 'description' }
    ];

    let idx = 0;
    Object.keys(typeCounts).sort().forEach(type => {
      const typeLc = type.toLowerCase();
      const count = typeCounts[type] || 0;
      const sums = typeSums[type] || {};
      const detail = formatSums(sums) || 'VND 0';

      const config = cardConfigMap[typeLc] || {
        label: `${type} Contracts`,
        color: palette[(idx + 3) % palette.length].color,
        bg: palette[(idx + 3) % palette.length].bg,
        icon: 'description'
      };

      cards.push({
        label: config.label,
        count: count,
        detail: detail,
        color: config.color,
        bg: config.bg,
        icon: config.icon
      });
      idx++;
    });

    return `<div class="dv-status-cards contract-status-cards" style="display:flex; gap:12px; width:100%; overflow-x:auto; padding-bottom:2px;">${cards.map(card => `
      <div class="dv-status-card" style="flex:1; min-width:180px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow:0 1px 2px rgba(16,24,40,0.04); border-bottom:3px solid ${card.color};">
        <div style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${card.bg}; color:${card.color}; flex-shrink:0;"><span class="material-symbols-rounded" style="font-size:14px;">${card.icon}</span></div>
        <div style="display:flex; flex-direction:column; gap:2px; min-width:0;">
          <div style="display:flex; align-items:baseline; gap:6px;">
            <span style="font-size:16px; font-weight:700; color:#111827; line-height:1; font-family:Inter,sans-serif;">${formatNumber(card.count)}</span>
            ${card.detail ? `<span style="font-size:10px; color:#6B7280; font-weight:600; font-family:Inter,sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${card.detail}">${card.detail}</span>` : ''}
          </div>
          <div style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter,sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(card.label)}">${escapeHTML(card.label)}</div>
        </div>
      </div>`).join('')}</div>`;
  }

  if (moduleKey === 'company') {
    const selectedTypes = activeDropdownFilters.company?.type;
    const currentTypeFilter = selectedTypes instanceof Set && selectedTypes.size === 1 ? [...selectedTypes][0] : '';
    const iconByType = { customer: 'person', partner: 'handshake', supplier: 'local_shipping' };
    const orderedTypes = ['Customer', 'Partner', 'Supplier'];

    const activeCounts = {};
    orderedTypes.forEach(t => { activeCounts[t] = 0; });

    data.forEach(r => {
      const typeVal = r.type || 'Unassigned';
      activeCounts[typeVal] = (activeCounts[typeVal] || 0) + 1;
    });

    const cardConfig = {
      '': { label: 'Total Companies', color: '#f97316', bg: '#fff1e8', icon: 'domain' },
      'customer': { label: 'Customers', color: '#3b82f6', bg: '#eff6ff', icon: 'person' },
      'partner': { label: 'Partners', color: '#7c3aed', bg: '#f5f3ff', icon: 'handshake' },
      'supplier': { label: 'Suppliers', color: '#10b981', bg: '#ecfdf5', icon: 'local_shipping' }
    };

    const cards = [
      { key: '', count: Object.values(activeCounts).reduce((total, count) => total + Number(count || 0), 0) },
      ...orderedTypes.map(type => ({ key: type, count: Number(activeCounts[type] || 0) }))
    ];

    return `<div class="dv-status-cards company-type-cards" style="display:flex; gap:12px; width:100%; overflow-x:auto; padding-bottom:2px;">${cards.map(card => {
      const config = cardConfig[card.key.toLowerCase()] || { label: card.key, color: '#64748b', bg: '#f3f4f6', icon: iconByType[card.key.toLowerCase()] || 'business' };

      return `
        <div class="dv-status-card"
             style="flex:1; min-width:150px; height:64px; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow:0 1px 2px rgba(16,24,40,0.04); border:1px solid #E5E7EB; border-bottom:3px solid ${config.color}; background:#ffffff;">
          <div style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${config.bg}; color:${config.color}; flex-shrink:0;">
            <span class="material-symbols-rounded" style="font-size:14px;">${config.icon}</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:2px; min-width:0;">
            <div style="font-size:16px; font-weight:700; color:#111827; line-height:1; font-family:Inter,sans-serif;">${formatNumber(card.count)}</div>
            <div style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter,sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(config.label)}">${escapeHTML(config.label)}</div>
          </div>
        </div>
      `;
    }).join('')}</div>`;
  }

  // Employee dashboard: show headcount by company. The signed-in user's
  // company is displayed first so a company manager sees their own headcount
  // immediately, followed by the remaining companies.
  if (moduleKey === 'employee' || moduleKey === 'employee_active') {
    const companyCounts = {
      ...(currentFacetedSummary?.company_shortname || originalFacetedSummary[moduleKey]?.company_shortname || {})
    };
    if (Object.keys(companyCounts).length === 0) {
      data.forEach(row => {
        const company = row.company_shortname || 'Unassigned';
        companyCounts[company] = (companyCounts[company] || 0) + 1;
      });
    }

    const ownCompany = (selectCache.my_company || []).find(company =>
      String(company.my_company_id) === String(authUser.company_id)
    );
    const ownCompanyName = ownCompany && (ownCompany.company_shortname || ownCompany.company_fullname);
    const companies = Object.entries(companyCounts).sort(([nameA], [nameB]) => {
      if (nameA === ownCompanyName) return -1;
      if (nameB === ownCompanyName) return 1;
      return nameA.localeCompare(nameB);
    });
    const palette = [
      { color: '#f97316', bg: '#fff1e8' },
      { color: '#3b82f6', bg: '#eff6ff' },
      { color: '#10b981', bg: '#ecfdf5' },
      { color: '#7c3aed', bg: '#f5f3ff' },
      { color: '#64748b', bg: '#f3f4f6' }
    ];
    const cards = [
      { label: 'Total Employees', count: currentTableTotal || data.length, icon: 'person', ...palette[0] },
      ...companies.map(([company, count], index) => ({
        label: company === ownCompanyName ? `${company} Employees` : company,
        count,
        icon: 'person',
        ...palette[(index + 1) % palette.length]
      }))
    ];
    return `<div class="dv-status-cards employee-company-cards" style="display:flex; gap:12px; width:100%; overflow-x:auto; padding-bottom:2px;">${cards.map(card => `
      <div class="dv-status-card" style="flex:1; min-width:150px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow:0 1px 2px rgba(16,24,40,0.04); border-bottom:3px solid ${card.color};">
        <div style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${card.bg}; color:${card.color}; flex-shrink:0;"><span class="material-symbols-rounded" style="font-size:14px;">${card.icon}</span></div>
        <div style="display:flex; flex-direction:column; gap:2px; min-width:0;"><div style="font-size:16px; font-weight:700; color:#111827; line-height:1; font-family:Inter,sans-serif;">${formatNumber(card.count)}</div><div style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter,sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(String(card.label))}">${escapeHTML(String(card.label))}</div></div>
      </div>`).join('')}</div>`;
  }
  // My Company uses the same top KPI card pattern as My Requests, but with
  // organization-specific indicators instead of request statuses.
  if (moduleKey === 'my_company') {
    const totalDepts = data.reduce((sum, r) => sum + (parseInt(r.department) || 0), 0);
    const totalAccounts = data.reduce((sum, r) => sum + (parseInt(r.account) || 0), 0);
    const cards = [
      { label: 'Total Companies', count: currentTableTotal || data.length, icon: 'domain', color: '#f97316', bg: '#fff1e8' },
      { label: 'Total Department', count: totalDepts, icon: 'corporate_fare', color: '#7c3aed', bg: '#f5f3ff' },
      { label: 'Total Accounts', count: totalAccounts, icon: 'account_balance', color: '#10b981', bg: '#ecfdf5' }
    ];
    return `<div class="dv-status-cards" style="display:flex; gap:12px; width:100%; overflow-x:auto; padding-bottom:2px;">${cards.map(card => `
      <div class="dv-status-card" style="flex:1; min-width:140px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow:0 1px 2px rgba(16,24,40,0.04); border-bottom:3px solid ${card.color};">
        <div style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${card.bg}; color:${card.color}; flex-shrink:0;"><span class="material-symbols-rounded" style="font-size:14px;">${card.icon}</span></div>
        <div style="display:flex; flex-direction:column; gap:2px; min-width:0;"><div style="font-size:16px; font-weight:700; color:#111827; line-height:1; font-family:Inter,sans-serif;">${formatNumber(card.count)}</div><div style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter,sans-serif; white-space:nowrap;">${card.label}</div></div>
      </div>`).join('')}</div>`;
  }
  if (moduleKey === 'account') {
    const currencySums = {};
    (data || []).forEach(r => {
      const curr = (r.currency || 'VND').trim().toUpperCase();
      const bal = parseFloat(r.balance) || 0;
      currencySums[curr] = (currencySums[curr] || 0) + bal;
    });

    const palette = [
      { color: '#10b981', bg: '#ecfdf5', icon: 'account_balance_wallet' },
      { color: '#3b82f6', bg: '#eff6ff', icon: 'payments' },
      { color: '#7c3aed', bg: '#f5f3ff', icon: 'currency_exchange' },
      { color: '#f97316', bg: '#fff1e8', icon: 'account_balance' },
      { color: '#64748b', bg: '#f3f4f6', icon: 'savings' }
    ];

    const entries = Object.entries(currencySums);
    if (entries.length === 0) {
      entries.push(['VND', 0]);
    }

    const cards = entries.map(([curr, sum], index) => {
      const style = palette[index % palette.length];
      return {
        label: `Total Balance (${curr})`,
        countStr: `${curr} ${formatNumber(sum)}`,
        ...style
      };
    });

    return `<div class="dv-status-cards" style="display:flex; gap:12px; width:100%; overflow-x:auto; padding-bottom:2px;">${cards.map(card => `
      <div class="dv-status-card" style="flex:1; min-width:160px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow:0 1px 2px rgba(16,24,40,0.04); border-bottom:3px solid ${card.color};">
        <div style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${card.bg}; color:${card.color}; flex-shrink:0;"><span class="material-symbols-rounded" style="font-size:14px;">${card.icon}</span></div>
        <div style="display:flex; flex-direction:column; gap:2px; min-width:0;"><div style="font-size:15px; font-weight:700; color:#111827; line-height:1; font-family:Inter,sans-serif;">${card.countStr}</div><div style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter,sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(String(card.label))}">${escapeHTML(String(card.label))}</div></div>
      </div>`).join('')}</div>`;
  }
  if (moduleKey === 'invoice') {
    const currencyOrder = ['VND', 'MMK', 'USD', 'THB', 'SGD', 'EUR'];
    const sourceCounts = currentFacetedSummary?.currency || originalFacetedSummary[moduleKey]?.currency || {};
    const currencyCounts = Object.fromEntries(currencyOrder.map(curr => [curr, 0]));

    if (Object.keys(sourceCounts).length > 0) {
      Object.entries(sourceCounts).forEach(([currency, count]) => {
        const curr = (currency || 'VND').trim().toUpperCase();
        currencyCounts[curr] = count || 0;
      });
    } else {
      (data || []).forEach(r => {
        const curr = (r.currency || 'VND').trim().toUpperCase();
        currencyCounts[curr] = (currencyCounts[curr] || 0) + 1;
      });
    }

    Object.keys(currencyCounts).forEach(curr => {
      if (!currencyOrder.includes(curr)) currencyOrder.push(curr);
    });

    const palette = [
      { color: '#10b981', bg: '#ecfdf5', icon: 'payments' },
      { color: '#3b82f6', bg: '#eff6ff', icon: 'payments' },
      { color: '#7c3aed', bg: '#f5f3ff', icon: 'currency_exchange' },
      { color: '#f97316', bg: '#fff1e8', icon: 'account_balance' },
      { color: '#64748b', bg: '#f3f4f6', icon: 'savings' },
      { color: '#10b981', bg: '#ecfdf5', icon: 'payments' }
    ];

    const cards = currencyOrder.map((curr, index) => ({
      label: `Invoices (${curr})`,
      countStr: `${curr} ${formatNumber(currencyCounts[curr] || 0)}`,
      ...palette[index % palette.length]
    }));

    return `<div class="dv-status-cards" style="display:flex; gap:12px; width:100%; overflow-x:auto; padding-bottom:2px;">${cards.map(card => `
      <div class="dv-status-card" style="flex:1; min-width:160px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow:0 1px 2px rgba(16,24,40,0.04); border-bottom:3px solid ${card.color};">
        <div style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${card.bg}; color:${card.color}; flex-shrink:0;"><span class="material-symbols-rounded" style="font-size:14px;">${card.icon}</span></div>
        <div style="display:flex; flex-direction:column; gap:2px; min-width:0;"><div style="font-size:15px; font-weight:700; color:#111827; line-height:1; font-family:Inter,sans-serif;">${card.countStr}</div><div style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter,sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(String(card.label))}">${escapeHTML(String(card.label))}</div></div>
      </div>`).join('')}</div>`;
  }
  if (moduleKey === 'policy') {
    const typeCounts = {};
    (data || []).forEach(r => {
      const type = r.policy_type || 'Unassigned';
      typeCounts[type] = (typeCounts[type] || 0) + 1;
    });

    const palette = [
      { color: '#3b82f6', bg: '#eff6ff', icon: 'business' },
      { color: '#10b981', bg: '#ecfdf5', icon: 'apartment' },
      { color: '#7c3aed', bg: '#f5f3ff', icon: 'corporate_fare' },
      { color: '#f97316', bg: '#fff1e8', icon: 'domain' },
      { color: '#0284c7', bg: '#e0f2fe', icon: 'account_tree' },
      { color: '#64748b', bg: '#f3f4f6', icon: 'folder' }
    ];

    const cards = Object.entries(typeCounts).map(([type, count], index) => {
      const style = palette[index % palette.length];
      return {
        label: type,
        count,
        ...style
      };
    });

    return `<div class="dv-status-cards" style="display:flex; gap:12px; width:100%; overflow-x:auto; padding-bottom:2px;">${cards.map(card => `
      <div class="dv-status-card" style="flex:1; min-width:140px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow:0 1px 2px rgba(16,24,40,0.04); border-bottom:3px solid ${card.color};">
        <div style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${card.bg}; color:${card.color}; flex-shrink:0;"><span class="material-symbols-rounded" style="font-size:14px;">${card.icon}</span></div>
        <div style="display:flex; flex-direction:column; gap:2px; min-width:0;"><div style="font-size:16px; font-weight:700; color:#111827; line-height:1; font-family:Inter,sans-serif;">${formatNumber(card.count)}</div><div style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter,sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(String(card.label))}">${escapeHTML(String(card.label))}</div></div>
      </div>`).join('')}</div>`;
  }
  if (!['employee', 'employee_active', 'payment', 'request', 'service', 'asset', 'mtr'].includes(moduleKey)) {
    return '';
  }
  let counts = {};
  let colorMap = {};
  let totalCount = currentTableTotal || data.length;

  if (currentTableSummary) {
    counts = { ...currentTableSummary };
    if (originalFacetedSummary[moduleKey]) {
      let facetKey = '';
      if (moduleKey === 'employee' || moduleKey === 'employee_active') facetKey = 'status';
      else if (moduleKey === 'payment') facetKey = 'payment_status';

      else if (moduleKey === 'invoice') facetKey = 'invoice_status';
      else if (moduleKey === 'request') facetKey = 'sr_status';
      else if (moduleKey === 'service') facetKey = 'status';
      else if (moduleKey === 'asset') facetKey = 'status';
      else if (moduleKey === 'mtr') facetKey = 'transaction_type';
      else if (moduleKey === 'account') facetKey = 'account_status';

      if (facetKey && originalFacetedSummary[moduleKey][facetKey]) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey][facetKey])) {
          if (!(k in counts)) counts[k] = 0;
        }
      }
    }
  } else {
    if (moduleKey === 'employee' || moduleKey === 'employee_active') {
      data.forEach(r => {
        const s = r.status || 'Inactive';
        counts[s] = (counts[s] || 0) + 1;
      });
    } else if (moduleKey === 'payment') {
      data.forEach(r => {
        const s = r.payment_status || 'Pending';
        counts[s] = (counts[s] || 0) + 1;
      });

    } else if (moduleKey === 'invoice') {
      data.forEach(r => {
        const s = r.invoice_status || 'Draft';
        counts[s] = (counts[s] || 0) + 1;
      });
    } else if (moduleKey === 'request') {
      data.forEach(r => {
        const s = r.sr_status || 'Draft';
        counts[s] = (counts[s] || 0) + 1;
      });
    } else if (moduleKey === 'service') {
      data.forEach(r => {
        const s = r.status || 'Not started yet';
        counts[s] = (counts[s] || 0) + 1;
      });
    } else if (moduleKey === 'asset') {
      data.forEach(r => {
        const s = r.status || 'Active';
        counts[s] = (counts[s] || 0) + 1;
      });
    } else if (moduleKey === 'mtr') {
      data.forEach(r => {
        const s = r.transaction_type || 'Internal';
        counts[s] = (counts[s] || 0) + 1;
      });
    } else if (moduleKey === 'account') {
      data.forEach(r => {
        const s = r.account_status || 'Open';
        counts[s] = (counts[s] || 0) + 1;
      });
    }
    totalCount = data.length;
  }

  if (moduleKey === 'employee' || moduleKey === 'employee_active') {
    colorMap = { 'Active': '#10b981', 'Inactive': '#ef4444' };
  } else if (moduleKey === 'payment') {
    colorMap = {
      'Draft': '#64748b',
      'Paid': '#10b981',
      'Not Due Yet': '#0284c7',
      'Overdue': '#ef4444',
      'Submitted For Payment': '#f59e0b',
      'Submitted for Payment': '#f59e0b',
      'Pending': '#3b82f6',
      'Processing': '#8b5cf6',
      'Failed': '#dc2626',
      'Cancelled': '#64748b',
      'Rejected': '#f43f5e'
    };

  } else if (moduleKey === 'invoice') {
    counts = {
      'Draft': 0,
      'Issued': 0,
      'Paid': 0,
      'Void': 0,
      ...counts
    };
    colorMap = { 'Draft': '#64748b', 'Issued': '#3b82f6', 'Paid': '#10b981', 'Void': '#ef4444' };
  } else if (moduleKey === 'request') {
    colorMap = { 'Draft': '#64748b', 'Submitted': '#3b82f6', 'Pending Approval': '#3b82f6', 'Approved': '#10b981', 'Rejected': '#ef4444', 'Closed': '#64748b', 'Open': '#64748b' };
  } else if (moduleKey === 'service') {
    colorMap = { 'Not started yet': '#64748b', 'Active': '#10b981', 'Inactive': '#ef4444', 'Hết hiệu lực': '#ea580c' };
  } else if (moduleKey === 'asset') {
    colorMap = { 'Active': '#10b981', 'Inactive': '#64748b', 'Failured': '#ef4444', 'Không được sử dụng': '#ea580c' };
  } else if (moduleKey === 'mtr') {
    colorMap = {
      'Incoming payment': '#10b981',
      'Outgoing payment': '#3b82f6',
      'Internal payment': '#7c3aed',
      'Incoming Payment': '#10b981',
      'Outgoing Payment': '#3b82f6',
      'Internal Payment': '#7c3aed',
      'Unknown': '#64748b'
    };
  } else if (moduleKey === 'account') {
    colorMap = { 'Open': '#10b981', 'Closed': '#ef4444' };
  }

  const icons = {
    'Draft': 'edit_note',
    'Paid': 'task_alt',
    'Not Due Yet': 'schedule',
    'Overdue': 'warning',
    'Submitted For Payment': 'send',
    'Submitted for Payment': 'send',
    'Pending': 'hourglass_top',
    'Processing': 'sync',
    'Failed': 'cancel',
    'Cancelled': 'block',
    'Rejected': 'highlight_off',
    'Active': 'check_circle',
    'Inactive': 'cancel',
    'CAPEX': 'account_balance',
    'OPEX': 'trending_up',
    'Not started yet': 'hourglass_empty',
    'Hết hiệu lực': 'gavel',
    'Failured': 'report_problem',
    'Không được sử dụng': 'block',
    'Completed': 'done_all',
    'Inbound': 'arrow_downward',
    'Outbound': 'arrow_upward',
    'Internal': 'sync_alt',
    'Incoming payment': 'arrow_downward',
    'Outgoing payment': 'arrow_upward',
    'Internal payment': 'sync_alt',
    'Incoming Payment': 'arrow_downward',
    'Outgoing Payment': 'arrow_upward',
    'Internal Payment': 'sync_alt',
    'Open': 'lock_open',
    'Closed': 'lock',
    'Unknown': 'help_outline'
  };

  const getBgLight = (hex) => {
    const h = hex.toLowerCase();
    if (['#10b981', '#22c55e', '#16a34a'].includes(h)) return '#ecfdf5';
    if (['#ef4444', '#dc2626', '#f43f5e'].includes(h)) return '#fef2f2';
    if (['#f59e0b', '#d97706', '#eab308'].includes(h)) return '#fffbeb';
    if (['#3b82f6', '#2563eb', '#0284c7', '#06b6d4'].includes(h)) return '#eff6ff';
    if (['#7c3aed', '#8b5cf6'].includes(h)) return '#f5f3ff';
    if (['#ea580c', '#f97316', '#ff6a00'].includes(h)) return '#fff1e8';
    if (['#64748b', '#94a3b8'].includes(h)) return '#f8fafc';
    return '#f3f4f6';
  };

  let html = '<div class="dv-status-cards" style="display:flex; gap:12px; width: 100%; overflow-x: auto; padding-bottom: 2px;">';
  for (const [status, count] of Object.entries(counts)) {
    const color = colorMap[status] || '#64748b';
    const icon = icons[status] || 'info';
    const bgLight = getBgLight(color);

    // Capitalize status to Title Case or translate if possible
    const label = typeof t_val === 'function' ? t_val(status) : status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

    html += `
      <div class="dv-status-card" style="flex:1; min-width:120px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow: 0 1px 2px rgba(16,24,40,0.04); border-bottom: 3px solid ${color}; transition: all 0.2s ease;">
        <div class="dv-card-icon" style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${bgLight}; color:${color}; flex-shrink:0;">
          <span class="material-symbols-rounded" style="font-size:14px;">${icon}</span>
        </div>
        <div class="dv-card-info" style="display:flex; flex-direction:column; gap:2px; min-width:0;">
          <div class="dv-card-count" style="font-size:16px; font-weight:700; color:#111827; line-height:1; font-family:Inter, sans-serif;">${formatNumber(count)}</div>
          <div class="dv-card-label" style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter, sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.3; text-transform:none !important; letter-spacing:normal !important;">${label}</div>
        </div>
      </div>
    `;
  }
  html += '</div>';
  return html;
}

window.expandedFilterGroups = window.expandedFilterGroups || new Set();

window.toggleMoreFilterOptions = function (btn, groupUniqueKey) {
  const container = btn.previousElementSibling;
  if (container && container.classList.contains('dv-filter-more-options')) {
    const isHidden = container.style.display === 'none';
    container.style.display = isHidden ? 'block' : 'none';
    if (isHidden) {
      window.expandedFilterGroups.add(groupUniqueKey);
      btn.textContent = 'less';
    } else {
      window.expandedFilterGroups.delete(groupUniqueKey);
      btn.textContent = 'more ...';
    }
  }
};

function resolveFilterDisplayVal(groupKey, val) {
  if (val === null || val === undefined || val === '') return 'N/A';
  let displayVal = val;
  const statusKeys = [
    'status', 'sr_status', 'process_status', 'payment_status', 'invoice_status', 
    'account_status', 'service_status', 'asset_status', 'payment_type', 'invoice_type',
    'service_type', 'asset_type', 'type', 'contract_type', 'policy_type',
    'billing_status', 'subscription_status', 'approval_status', 'rating_status', 'role', 'gen', 'gender'
  ];
  if (statusKeys.includes(groupKey) || (!isNaN(Number(val)) && typeof val !== 'boolean')) {
    if (typeof t_val === 'function') {
      const res = t_val(val);
      if (res !== undefined && res !== null) return res;
    }
  }
  if (groupKey === 'month') {
    const monthNames = {
      en: { '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec' },
      vi: { '01': 'Tháng 1', '02': 'Tháng 2', '03': 'Tháng 3', '04': 'Tháng 4', '05': 'Tháng 5', '06': 'Tháng 6', '07': 'Tháng 7', '08': 'Tháng 8', '09': 'Tháng 9', '10': 'Tháng 10', '11': 'Tháng 11', '12': 'Tháng 12' }
    };
    displayVal = monthNames[currentLang === 'vi' ? 'vi' : 'en'][val] || val;
  } else if (groupKey === 'table_name') {
    displayVal = val ? (val.charAt(0).toUpperCase() + val.slice(1).replace(/_/g, ' ')) : '';
  } else if (groupKey === 'contract_owner' || groupKey === 'requester' || groupKey === 'sr_creater' || groupKey === 'policy_lead' || groupKey === 'direct_manager') {
    displayVal = resolveEmployeeName(val) || val;
  } else if (groupKey === 'operation_program_id') {
    const opIdToName = {};
    if (selectCache['operation_program']) {
      selectCache['operation_program'].forEach(op => {
        if (op.oper_id) opIdToName[String(op.oper_id)] = op.payment_name;
      });
    }
    displayVal = (val === 'Unknown' || val === null || val === undefined || val === 'N/A') ? 'N/A' : (opIdToName[String(val)] || val);
  } else if (groupKey === 'my_company' || groupKey === 'company_id' || groupKey === 'company_entity') {
    if (selectCache['my_company']) {
      if (!selectCache['my_company_index_by_id']) {
        const m = new Map();
        selectCache['my_company'].forEach(c => m.set(String(c.my_company_id), c));
        selectCache['my_company_index_by_id'] = m;
      }
      const comp = selectCache['my_company_index_by_id'].get(String(val));
      if (comp) {
        displayVal = comp.company_shortname || comp.company_fullname || val;
      }
    }
  } else if (groupKey === 'department_name' || groupKey === 'department_id') {
    if (selectCache['department']) {
      if (!selectCache['department_index_by_name'] || selectCache['department_index_by_name'].size !== selectCache['department'].length * 2) {
        const m = new Map();
        selectCache['department'].forEach(d => {
          if (d.department_name) m.set(String(d.department_name).trim().toLowerCase(), d);
          if (d.department_id) m.set(String(d.department_id).trim().toLowerCase(), d);
        });
        selectCache['department_index_by_name'] = m;
      }
      const cleanVal = String(val).trim().toLowerCase();
      const dept = selectCache['department_index_by_name'].get(cleanVal);
      if (dept) {
        displayVal = dept.department_label || dept.department_name || val;
      }
    }
  } else {
    if (typeof t_val === 'function') {
      const translated = t_val(val);
      if (translated && translated !== val) {
        displayVal = translated;
      } else if (typeof displayVal === 'string' && displayVal.length > 0) {
        displayVal = displayVal.replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      }
    }
  }
  return displayVal;
}

function buildDropdownFiltersHTML(moduleKey) {
  const mod = MODULES[moduleKey];
  const allowedModules = ['employee', 'employee_active', 'payment', 'invoice', 'my_request', 'my_approval', 'my_task', 'request', 'service', 'asset', 'mtr', 'account', 'my_company', 'request_activity_log', 'finance', 'operation_program', 'contract'];
  if (!allowedModules.includes(moduleKey) && !(mod && mod.groupBy)) {
    return '';
  }

  let prefixHtml = '';
  // Finance module uses date-range filter, in addition to checkbox dropdowns
  if (moduleKey === 'finance') {
    const state = moduleStates[moduleKey] || {};
    const fromVal = state.from_date || '';
    const toVal = state.to_date || '';
    const labelFrom = typeof t === 'function' ? t('filter.from_date', 'From Date') : 'From Date';
    const labelTo = typeof t === 'function' ? t('filter.to_date', 'To Date') : 'To Date';
    prefixHtml = `
      <div class="dv-filter-group" style="padding:8px 0;">
        <div style="font-size:11px; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">${labelFrom}</div>
        <input type="date" value="${fromVal}" style="width:100%; padding:6px 8px; border:1px solid var(--border-light); border-radius:6px; font-size:12px; color:var(--text-primary); background:var(--bg-card); cursor:pointer;"
          onchange="window.setFinanceDateFilter('${moduleKey}', 'from_date', this.value)" />
      </div>
      <div class="dv-filter-group" style="padding:8px 0; border-top:1px solid var(--border-light); margin-bottom:12px;">
        <div style="font-size:11px; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">${labelTo}</div>
        <input type="date" value="${toVal}" style="width:100%; padding:6px 8px; border:1px solid var(--border-light); border-radius:6px; font-size:12px; color:var(--text-primary); background:var(--bg-card); cursor:pointer;"
          onchange="window.setFinanceDateFilter('${moduleKey}', 'to_date', this.value)" />
      </div>
    `;
  }

  // For client-side filtered modules, use original unfiltered data so sidebar counts don't disappear when a filter is active
  const serverFilteredModulesForBuild = ['employee', 'employee_active', 'payment', 'invoice', 'request', 'service', 'asset', 'mtr', 'account', 'request_activity_log', 'finance', 'contract', 'action_rules'];
  const isClientSideModule = !serverFilteredModulesForBuild.includes(moduleKey);
  const data = (isClientSideModule && originalClientData[moduleKey]) ? originalClientData[moduleKey] : (currentData || []);

  console.log('buildDropdownFiltersHTML:', moduleKey, {
    currentFacetedSummary,
    originalFacetedSummary: originalFacetedSummary[moduleKey],
    dataLength: data.length
  });

  const filters = activeDropdownFilters[moduleKey] || {};
  let filterGroups = [];

  if (moduleKey === 'employee' || moduleKey === 'employee_active') {
    const companyCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].company_shortname) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].company_shortname)) companyCounts[k] = originalFacetedSummary[moduleKey].company_shortname[k] || 0;
    }
    if (currentFacetedSummary && currentFacetedSummary.company_shortname) {
      for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.company_shortname)) companyCounts[k] = v;
    } else {
      data.forEach(r => { const val = r.company_shortname || 'N/A'; companyCounts[val] = (companyCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'my_company', label: 'Company', values: companyCounts });

    const deptCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].department_name) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].department_name)) deptCounts[k] = originalFacetedSummary[moduleKey].department_name[k] || 0;
    }
    if (currentFacetedSummary && currentFacetedSummary.department_name) {
      for (const k of Object.keys(deptCounts)) deptCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.department_name)) deptCounts[k] = (deptCounts[k] || 0) + v;
    } else {
      data.forEach(r => { const val = r.department_name || 'N/A'; deptCounts[val] = (deptCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'department_name', label: 'Department', values: deptCounts });

    if (moduleKey === 'employee') {
      const statusCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].status) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].status)) statusCounts[k] = originalFacetedSummary[moduleKey].status[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.status) {
        for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.status)) statusCounts[k] = v;
      } else {
        for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
        data.forEach(r => { const val = r.status || 'Inactive'; statusCounts[val] = (statusCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'status', label: 'Status', values: statusCounts });

      const seatCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].app_user_enabled) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].app_user_enabled)) {
          const name = k === 'true' ? 'Enabled' : 'Disabled';
          seatCounts[name] = originalFacetedSummary[moduleKey].app_user_enabled[k] || 0;
        }
      }
      if (currentFacetedSummary && currentFacetedSummary.app_user_enabled) {
        for (const k of Object.keys(seatCounts)) seatCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.app_user_enabled)) {
          const name = k === 'true' ? 'Enabled' : 'Disabled';
          seatCounts[name] = v;
        }
      } else {
        data.forEach(r => {
          const val = r.app_user_enabled === true || r.app_user_enabled === 'true' ? 'Enabled' : 'Disabled';
          seatCounts[val] = (seatCounts[val] || 0) + 1;
        });
      }
      filterGroups.push({ key: 'app_user_enabled', label: 'App User Access', values: seatCounts });
    }

  } else if (moduleKey === 'payment') {
    // 1. FY
    const fyCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].fy) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].fy)) fyCounts[k] = originalFacetedSummary[moduleKey].fy[k] || 0;
    }
    if (currentFacetedSummary && currentFacetedSummary.fy) {
      for (const k of Object.keys(fyCounts)) fyCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.fy)) fyCounts[k] = v;
    } else {
      for (const k of Object.keys(fyCounts)) fyCounts[k] = 0;
      data.forEach(r => { const val = getFiscalYear(r.created_date); fyCounts[val] = (fyCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'fy', label: 'Fiscal Year', values: fyCounts });

    // 2. My Company
    const companyCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].company_id) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].company_id)) {
        const name = k === 'Unknown' ? 'N/A' : k;
        companyCounts[name] = originalFacetedSummary[moduleKey].company_id[k] || 0;
      }
    }
    if (currentFacetedSummary && currentFacetedSummary.company_id) {
      for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.company_id)) {
        const name = k === 'Unknown' ? 'N/A' : k;
        companyCounts[name] = v;
      }
    } else {
      for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
      data.forEach(r => { const val = resolveCompanyForRecord(r); companyCounts[val] = (companyCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'my_company', label: 'Company', values: companyCounts });

    // 3. Payment type
    const typeCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].payment_type) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].payment_type)) typeCounts[k] = originalFacetedSummary[moduleKey].payment_type[k] || 0;
    }
    if (currentFacetedSummary && currentFacetedSummary.payment_type) {
      for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.payment_type)) typeCounts[k] = v;
    } else {
      for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
      data.forEach(r => { const val = r.payment_type || 'N/A'; typeCounts[val] = (typeCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'payment_type', label: 'Payment Type', values: typeCounts });

    // 4. Payment status
    const statusCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].payment_status) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].payment_status)) statusCounts[k] = originalFacetedSummary[moduleKey].payment_status[k] || 0;
    }
    if (currentFacetedSummary && currentFacetedSummary.payment_status) {
      for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.payment_status)) statusCounts[k] = v;
    } else {
      for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
      data.forEach(r => { const val = r.payment_status || 'N/A'; statusCounts[val] = (statusCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'payment_status', label: 'Payment Status', values: statusCounts });

    // 5. Payment method
    const methodCounts = {
      'Bank Transfer': 0,
      'Bank TT': 0,
      'Cash': 0
    };
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].payment_method) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].payment_method)) {
        methodCounts[k] = originalFacetedSummary[moduleKey].payment_method[k] || 0;
      }
    }
    if (currentFacetedSummary && currentFacetedSummary.payment_method) {
      for (const k of Object.keys(methodCounts)) {
        methodCounts[k] = currentFacetedSummary.payment_method[k] || 0;
      }
    } else {
      for (const k of Object.keys(methodCounts)) methodCounts[k] = 0;
      data.forEach(r => { const val = r.payment_method || 'N/A'; methodCounts[val] = (methodCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'payment_method', label: 'Payment Method', values: methodCounts });

    // 6. Overdue
    const overdueCounts = {
      '0 - 30 days': 0,
      '30 - 60 days': 0,
      '60 - 90 days': 0,
      'Over 90 days': 0
    };
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].overdue) {
      for (const k of Object.keys(overdueCounts)) {
        overdueCounts[k] = originalFacetedSummary[moduleKey].overdue[k] || 0;
      }
    }
    if (currentFacetedSummary && currentFacetedSummary.overdue) {
      for (const k of Object.keys(overdueCounts)) {
        overdueCounts[k] = currentFacetedSummary.overdue[k] || 0;
      }
    } else {
      for (const k of Object.keys(overdueCounts)) overdueCounts[k] = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      data.forEach(r => {
        const isPaid = Number(r.payment_status) === 32;
        if (!isPaid && r.due_date) {
          const dueDate = new Date(r.due_date);
          dueDate.setHours(0, 0, 0, 0);
          if (dueDate < today) {
            const diffTime = Math.abs(today - dueDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays <= 30) overdueCounts['0 - 30 days']++;
            else if (diffDays <= 60) overdueCounts['30 - 60 days']++;
            else if (diffDays <= 90) overdueCounts['60 - 90 days']++;
            else overdueCounts['Over 90 days']++;
          }
        }
      });
    }
    filterGroups.push({ key: 'overdue', label: 'Overdue', values: overdueCounts });



  } else if (moduleKey === 'invoice') {
    const buildInvoiceFacet = (facetKey, rowKey, fallbackValue) => {
      const counts = {};
      const originalFacet = originalFacetedSummary[moduleKey]?.[facetKey];
      const currentFacet = currentFacetedSummary?.[facetKey];

      if (originalFacet) {
        for (const k of Object.keys(originalFacet)) counts[k] = originalFacet[k] || 0;
      }

      if (currentFacet) {
        for (const k of Object.keys(counts)) counts[k] = 0;
        for (const [k, v] of Object.entries(currentFacet)) counts[k] = v;
      } else {
        for (const k of Object.keys(counts)) counts[k] = 0;
        data.forEach(r => {
          const val = r[rowKey] || fallbackValue;
          counts[val] = (counts[val] || 0) + 1;
        });
      }

      return counts;
    };

    const statusCounts = buildInvoiceFacet('invoice_status', 'invoice_status', 'draft');
    const typeCounts = buildInvoiceFacet('invoice_type', 'invoice_type', 'N/A');
    const currencyCounts = buildInvoiceFacet('currency', 'currency', 'N/A');

    filterGroups.push({ key: 'invoice_status', label: 'Invoice Status', values: statusCounts });
    filterGroups.push({ key: 'invoice_type', label: 'Invoice Type', values: typeCounts });
    filterGroups.push({ key: 'currency', label: 'Currency', values: currencyCounts });

  } else if (['my_request', 'my_approval', 'my_task', 'my_team', 'request'].includes(moduleKey)) {
    const statusCounts = {};

    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].sr_status) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].sr_status)) statusCounts[k] = originalFacetedSummary[moduleKey].sr_status[k] || 0;
    }
    if (currentFacetedSummary && currentFacetedSummary.sr_status) {
      for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.sr_status)) statusCounts[k] = v;
    } else {
      for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
      data.forEach(r => {
        let val;
        if (moduleKey === 'my_task') val = r.process_status || 'N/A';
        else val = r.sr_status || 'N/A';
        statusCounts[val] = (statusCounts[val] || 0) + 1;
      });
    }
    filterGroups.push({ key: 'status', label: 'Status', values: statusCounts });

    const policyCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].policy_name) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].policy_name)) {
        const name = k.toUpperCase().startsWith('OPPORTUNITY') ? 'Opportunity' : k;
        policyCounts[name] = originalFacetedSummary[moduleKey].policy_name[k] || 0;
      }
    }
    if (currentFacetedSummary && currentFacetedSummary.policy_name) {
      for (const k of Object.keys(policyCounts)) policyCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.policy_name)) {
        const name = k.toUpperCase().startsWith('OPPORTUNITY') ? 'Opportunity' : k;
        policyCounts[name] = v;
      }
    } else {
      for (const k of Object.keys(policyCounts)) policyCounts[k] = 0;
      data.forEach(r => { const val = r.policy_name || resolveLookupValue(moduleKey, 'request_type', r.request_type) || 'N/A'; policyCounts[val] = (policyCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'policy_name', label: 'Process Name / Process Type', values: policyCounts });
  } else if (moduleKey === 'service' || moduleKey === 'asset' || moduleKey === 'mtr' || moduleKey === 'account' || moduleKey === 'my_company' || moduleKey === 'request_activity_log' || moduleKey === 'finance') {
    if (moduleKey === 'service') {
      // 1. Fiscal Year
      const fyCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].fy) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].fy)) fyCounts[k] = originalFacetedSummary[moduleKey].fy[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.fy) {
        for (const k of Object.keys(fyCounts)) fyCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.fy)) fyCounts[k] = v;
      } else {
        for (const k of Object.keys(fyCounts)) fyCounts[k] = 0;
        data.forEach(r => { const val = r.fy || 'N/A'; fyCounts[val] = (fyCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'fy', label: 'Fiscal Year', values: fyCounts });

      // 2. Company
      const companyCounts = {};
      const companyIdToName = {};
      if (selectCache['my_company']) {
        selectCache['my_company'].forEach(c => {
          if (c.my_company_id) companyIdToName[String(c.my_company_id)] = c.company_shortname || c.company_fullname;
        });
      }
      const resolveCompanyKey = (k) => {
        if (k === 'Unknown' || k === null || k === undefined) return 'N/A';
        return companyIdToName[String(k)] || k;
      };
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].company_id) {
        for (const [k, v] of Object.entries(originalFacetedSummary[moduleKey].company_id)) {
          const name = resolveCompanyKey(k);
          companyCounts[name] = (companyCounts[name] || 0) + (v || 0);
        }
      }
      if (currentFacetedSummary && currentFacetedSummary.company_id) {
        for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.company_id)) {
          const name = resolveCompanyKey(k);
          companyCounts[name] = (companyCounts[name] || 0) + v;
        }
      } else {
        for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
        data.forEach(r => { const val = resolveCompanyForRecord(r); companyCounts[val] = (companyCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'my_company', label: 'Company', values: companyCounts });

      // 3. Service Status
      const statusCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].status) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].status)) statusCounts[k] = originalFacetedSummary[moduleKey].status[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.status) {
        for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.status)) statusCounts[k] = v;
      } else {
        for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
        data.forEach(r => { const val = r.status || 'N/A'; statusCounts[val] = (statusCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'status', label: 'Service Status', values: statusCounts });

      // 4. Service Type
      const typeCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].service_type) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].service_type)) typeCounts[k] = originalFacetedSummary[moduleKey].service_type[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.service_type) {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.service_type)) typeCounts[k] = v;
      } else {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        data.forEach(r => { const val = r.service_type || 'N/A'; typeCounts[val] = (typeCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'service_type', label: 'Service Type', values: typeCounts });
    } else if (moduleKey === 'asset') {
      const companyCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].company_id) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].company_id)) {
          const name = k === 'Unknown' ? 'N/A' : k;
          companyCounts[name] = originalFacetedSummary[moduleKey].company_id[k] || 0;
        }
      }
      if (currentFacetedSummary && currentFacetedSummary.company_id) {
        for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.company_id)) {
          const name = k === 'Unknown' ? 'N/A' : k;
          companyCounts[name] = v;
        }
      } else {
        for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
        data.forEach(r => { const val = resolveCompanyForRecord(r); companyCounts[val] = (companyCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'my_company', label: 'Company', values: companyCounts });

      const statusCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].status) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].status)) statusCounts[k] = originalFacetedSummary[moduleKey].status[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.status) {
        for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.status)) statusCounts[k] = v;
      } else {
        for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
        data.forEach(r => { const val = r.status || 'N/A'; statusCounts[val] = (statusCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'status', label: 'Asset Status', values: statusCounts });

      const typeCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].type) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].type)) typeCounts[k] = originalFacetedSummary[moduleKey].type[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.type) {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.type)) typeCounts[k] = v;
      } else {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        data.forEach(r => { const val = r.type || 'N/A'; typeCounts[val] = (typeCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'type', label: 'Asset Type', values: typeCounts });

    } else if (moduleKey === 'finance') {
      // 1. Standard
      const stdCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].finance_account_standard) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].finance_account_standard)) stdCounts[k] = originalFacetedSummary[moduleKey].finance_account_standard[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.finance_account_standard) {
        for (const k of Object.keys(stdCounts)) stdCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.finance_account_standard)) stdCounts[k] = v;
      } else {
        for (const k of Object.keys(stdCounts)) stdCounts[k] = 0;
        data.forEach(r => { const val = r.finance_account_standard || 'N/A'; stdCounts[val] = (stdCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'finance_account_standard', label: 'Standard', values: stdCounts });

      // 2. Operation Type
      const operCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].operation_type) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].operation_type)) operCounts[k] = originalFacetedSummary[moduleKey].operation_type[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.operation_type) {
        for (const k of Object.keys(operCounts)) operCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.operation_type)) operCounts[k] = v;
      } else {
        for (const k of Object.keys(operCounts)) operCounts[k] = 0;
        data.forEach(r => { const val = r.operation_type || 'N/A'; operCounts[val] = (operCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'operation_type', label: 'Operation Type', values: operCounts });

      // 3. Finance Type
      const typeCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].finance_type) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].finance_type)) typeCounts[k] = originalFacetedSummary[moduleKey].finance_type[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.finance_type) {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.finance_type)) typeCounts[k] = v;
      } else {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        data.forEach(r => { const val = r.finance_type || 'N/A'; typeCounts[val] = (typeCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'finance_type', label: 'Finance Type', values: typeCounts });

    } else if (moduleKey === 'mtr') {
      // 1. My Company
      const companyCounts = {};
      const companyIdToName = {};
      if (selectCache['my_company']) {
        selectCache['my_company'].forEach(c => {
          if (c.my_company_id) companyIdToName[String(c.my_company_id)] = c.company_shortname || c.company_fullname;
        });
      }
      const resolveCompanyKey = (k) => {
        if (k === 'Unknown' || k === null || k === undefined) return 'N/A';
        return companyIdToName[String(k)] || k;
      };
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].company_id) {
        for (const [k, v] of Object.entries(originalFacetedSummary[moduleKey].company_id)) {
          const name = resolveCompanyKey(k);
          companyCounts[name] = (companyCounts[name] || 0) + (v || 0);
        }
      }
      if (currentFacetedSummary && currentFacetedSummary.company_id) {
        for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.company_id)) {
          const name = resolveCompanyKey(k);
          companyCounts[name] = (companyCounts[name] || 0) + v;
        }
      } else {
        for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
        data.forEach(r => { const val = resolveCompanyKey(r.company_id); companyCounts[val] = (companyCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'my_company', label: 'My Company', values: companyCounts });

      // 2. Account Status
      const accStatusCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].account_status) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].account_status)) accStatusCounts[k] = originalFacetedSummary[moduleKey].account_status[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.account_status) {
        for (const k of Object.keys(accStatusCounts)) accStatusCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.account_status)) accStatusCounts[k] = v;
      } else {
        for (const k of Object.keys(accStatusCounts)) accStatusCounts[k] = 0;
        data.forEach(r => { const val = r.account_status || 'N/A'; accStatusCounts[val] = (accStatusCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'account_status', label: 'Account Status', values: accStatusCounts });

      // 3. Type
      const typeCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].transaction_type) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].transaction_type)) typeCounts[k] = originalFacetedSummary[moduleKey].transaction_type[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.transaction_type) {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.transaction_type)) typeCounts[k] = v;
      } else {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        data.forEach(r => { const val = r.transaction_type || 'N/A'; typeCounts[val] = (typeCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'transaction_type', label: 'Type', values: typeCounts });

      // 4. Currency
      const currencyCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].currency) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].currency)) currencyCounts[k] = originalFacetedSummary[moduleKey].currency[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.currency) {
        for (const k of Object.keys(currencyCounts)) currencyCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.currency)) currencyCounts[k] = v;
      } else {
        for (const k of Object.keys(currencyCounts)) currencyCounts[k] = 0;
        data.forEach(r => { const val = r.currency || 'N/A'; currencyCounts[val] = (currencyCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'currency', label: 'Currency', values: currencyCounts });
    } else if (moduleKey === 'account') {
      // 1. My Company
      const companyCounts = {};
      const companyIdToName = {};
      if (selectCache['my_company']) {
        selectCache['my_company'].forEach(c => {
          if (c.my_company_id) companyIdToName[String(c.my_company_id)] = c.company_shortname || c.company_fullname;
        });
      }
      const resolveCompanyKey = (k) => {
        if (k === 'Unknown' || k === null || k === undefined) return 'N/A';
        return companyIdToName[String(k)] || k;
      };

      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].company_id) {
        for (const [k, v] of Object.entries(originalFacetedSummary[moduleKey].company_id)) {
          const name = resolveCompanyKey(k);
          companyCounts[name] = (companyCounts[name] || 0) + (v || 0);
        }
      }
      if (currentFacetedSummary && currentFacetedSummary.company_id) {
        for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.company_id)) {
          const name = resolveCompanyKey(k);
          companyCounts[name] = (companyCounts[name] || 0) + v;
        }
      } else {
        for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
        data.forEach(r => { const val = resolveCompanyKey(r.company_entity); companyCounts[val] = (companyCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'my_company', label: 'My Company', values: companyCounts });

      // 2. Account status
      const statusCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].account_status) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].account_status)) statusCounts[k] = originalFacetedSummary[moduleKey].account_status[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.account_status) {
        for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.account_status)) statusCounts[k] = v;
      } else {
        for (const k of Object.keys(statusCounts)) statusCounts[k] = 0;
        data.forEach(r => { const val = r.account_status || 'N/A'; statusCounts[val] = (statusCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'account_status', label: 'Account status', values: statusCounts });

      // 3. Type
      const typeCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].type) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].type)) typeCounts[k] = originalFacetedSummary[moduleKey].type[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.type) {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.type)) typeCounts[k] = v;
      } else {
        for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
        data.forEach(r => { const val = r.type || 'N/A'; typeCounts[val] = (typeCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'type', label: 'Type', values: typeCounts });

      // 4. Currency
      const currencyCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].currency) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].currency)) currencyCounts[k] = originalFacetedSummary[moduleKey].currency[k] || 0;
      }
      if (currentFacetedSummary && currentFacetedSummary.currency) {
        for (const k of Object.keys(currencyCounts)) currencyCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.currency)) currencyCounts[k] = v;
      } else {
        for (const k of Object.keys(currencyCounts)) currencyCounts[k] = 0;
        data.forEach(r => { const val = r.currency || 'N/A'; currencyCounts[val] = (currencyCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'currency', label: 'Currency', values: currencyCounts });
    } else if (moduleKey === 'my_company') {
      // Country filter
      const countryCounts = {};
      data.forEach(r => { const val = r.country || 'N/A'; countryCounts[val] = (countryCounts[val] || 0) + 1; });
      filterGroups.push({ key: 'country', label: 'Country', values: countryCounts });

      // Province/State filter
      const provinceCounts = {};
      data.forEach(r => { const val = r.province || 'N/A'; provinceCounts[val] = (provinceCounts[val] || 0) + 1; });
      filterGroups.push({ key: 'province', label: 'Province/State', values: provinceCounts });

      // City filter
      const cityCounts = {};
      data.forEach(r => { const val = r.city || 'N/A'; cityCounts[val] = (cityCounts[val] || 0) + 1; });
      filterGroups.push({ key: 'city', label: 'City', values: cityCounts });
    } else if (moduleKey === 'request_activity_log') {
      // 1. Table filter
      const tableCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].table_name) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].table_name)) {
          tableCounts[k] = originalFacetedSummary[moduleKey].table_name[k] || 0;
        }
      }
      if (currentFacetedSummary && currentFacetedSummary.table_name) {
        for (const k of Object.keys(tableCounts)) tableCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.table_name)) tableCounts[k] = v;
      } else {
        data.forEach(r => { const val = r.table_name || 'N/A'; tableCounts[val] = (tableCounts[val] || 0) + 1; });
      }
      filterGroups.push({ key: 'table_name', label: 'Table', values: tableCounts });

      // 2. Month filter
      const monthCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].month) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].month)) {
          monthCounts[k] = originalFacetedSummary[moduleKey].month[k] || 0;
        }
      }
      if (currentFacetedSummary && currentFacetedSummary.month) {
        for (const k of Object.keys(monthCounts)) monthCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.month)) monthCounts[k] = v;
      } else {
        data.forEach(r => {
          if (r.log_time) {
            const m = String(new Date(r.log_time).getMonth() + 1).padStart(2, '0');
            monthCounts[m] = (monthCounts[m] || 0) + 1;
          }
        });
      }
      filterGroups.push({ key: 'month', label: 'Month', values: monthCounts });

      // 3. Year filter
      const yearCounts = {};
      if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].year) {
        for (const k of Object.keys(originalFacetedSummary[moduleKey].year)) {
          yearCounts[k] = originalFacetedSummary[moduleKey].year[k] || 0;
        }
      }
      if (currentFacetedSummary && currentFacetedSummary.year) {
        for (const k of Object.keys(yearCounts)) yearCounts[k] = 0;
        for (const [k, v] of Object.entries(currentFacetedSummary.year)) yearCounts[k] = v;
      } else {
        data.forEach(r => {
          if (r.log_time) {
            const y = String(new Date(r.log_time).getFullYear());
            yearCounts[y] = (yearCounts[y] || 0) + 1;
          }
        });
      }
      filterGroups.push({ key: 'year', label: 'Year', values: yearCounts });
    }
  } else if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
    // Compact report filters for the request workspaces.
    const makeCounts = (key, fallback = 'N/A') => {
      const counts = {};
      data.forEach(row => {
        const value = resolveLookupValue(moduleKey, key, row[key]) || row[key] || fallback;
        counts[value] = (counts[value] || 0) + 1;
      });
      return counts;
    };
    filterGroups.push({ key: 'sr_status', label: 'Request Status', values: makeCounts('sr_status') });
    filterGroups.push({ key: 'process_status', label: 'Process Status', values: makeCounts('process_status') });
    filterGroups.push({ key: 'approval_status', label: 'Approval Status', values: makeCounts('approval_status') });
    filterGroups.push({ key: 'request_type', label: 'Request Type', values: makeCounts('request_type') });
  } else if (moduleKey === 'contract') {
    // 1. FY (Fiscal Year from Signed Date)
    const fyCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].fy) {
      // Sort keys descending (newer year to older year)
      const sortedYears = Object.keys(originalFacetedSummary[moduleKey].fy).sort((a, b) => b - a);
      for (const k of sortedYears) fyCounts[k] = originalFacetedSummary[moduleKey].fy[k] || 0;
    }
    if (currentFacetedSummary && currentFacetedSummary.fy) {
      for (const k of Object.keys(fyCounts)) fyCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.fy)) fyCounts[k] = v;
    } else {
      for (const k of Object.keys(fyCounts)) fyCounts[k] = 0;
      data.forEach(r => {
        const val = r.contract_signed_date ? new Date(r.contract_signed_date).getFullYear() : 'N/A';
        fyCounts[val] = (fyCounts[val] || 0) + 1;
      });
    }
    filterGroups.push({ key: 'fy', label: 'FY', values: fyCounts });

    // 2. My Company
    const companyCounts = {};
    const resolveCompanyShortname = (k) => {
      if (!k || k === 'N/A') return k;
      if (selectCache['my_company']) {
        const match = selectCache['my_company'].find(c =>
          String(c.my_company_id) === String(k) ||
          String(c.company_shortname).toLowerCase() === String(k).toLowerCase()
        );
        if (match) return match.company_shortname || k;
      }
      return k;
    };
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].my_company) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].my_company)) {
        const name = resolveCompanyShortname(k) || k;
        companyCounts[name] = (companyCounts[name] || 0) + (originalFacetedSummary[moduleKey].my_company[k] || 0);
      }
    }
    if (currentFacetedSummary && currentFacetedSummary.my_company) {
      for (const k of Object.keys(companyCounts)) companyCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.my_company)) {
        const name = resolveCompanyShortname(k) || k;
        companyCounts[name] = (companyCounts[name] || 0) + v;
      }
    } else {
      data.forEach(r => {
        const val = resolveCompanyShortname(r.my_company) || 'N/A';
        companyCounts[val] = (companyCounts[val] || 0) + 1;
      });
    }
    filterGroups.push({ key: 'my_company', label: 'My Company', values: companyCounts });

    // 3. Contract Type
    const typeCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].type) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].type)) typeCounts[k] = originalFacetedSummary[moduleKey].type[k] || 0;
    }
    if (currentFacetedSummary && currentFacetedSummary.type) {
      for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.type)) typeCounts[k] = v;
    } else {
      for (const k of Object.keys(typeCounts)) typeCounts[k] = 0;
      data.forEach(r => { const val = r.type || 'N/A'; typeCounts[val] = (typeCounts[val] || 0) + 1; });
    }
    filterGroups.push({ key: 'type', label: 'Contract Type', values: typeCounts });

    // 4. Accounting Rule (operation_program_id)
    const opCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].operation_program_id) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].operation_program_id)) {
        opCounts[k] = originalFacetedSummary[moduleKey].operation_program_id[k] || 0;
      }
    }
    if (currentFacetedSummary && currentFacetedSummary.operation_program_id) {
      for (const k of Object.keys(opCounts)) opCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.operation_program_id)) {
        opCounts[k] = v;
      }
    } else {
      for (const k of Object.keys(opCounts)) opCounts[k] = 0;
      data.forEach(r => {
        const val = r.operation_program_id || 'N/A';
        opCounts[val] = (opCounts[val] || 0) + 1;
      });
    }
    filterGroups.push({ key: 'operation_program_id', label: 'Accounting Rule', values: opCounts });

    // 5. Contract Owner
    const ownerCounts = {};
    if (originalFacetedSummary[moduleKey] && originalFacetedSummary[moduleKey].contract_owner) {
      for (const k of Object.keys(originalFacetedSummary[moduleKey].contract_owner)) {
        const name = resolveLookupValue('contract', 'contract_owner', k) || k;
        ownerCounts[name] = (ownerCounts[name] || 0) + (originalFacetedSummary[moduleKey].contract_owner[k] || 0);
      }
    }
    if (currentFacetedSummary && currentFacetedSummary.contract_owner) {
      for (const k of Object.keys(ownerCounts)) ownerCounts[k] = 0;
      for (const [k, v] of Object.entries(currentFacetedSummary.contract_owner)) {
        const name = resolveLookupValue('contract', 'contract_owner', k) || k;
        ownerCounts[name] = (ownerCounts[name] || 0) + v;
      }
    } else {
      data.forEach(r => {
        const val = resolveLookupValue('contract', 'contract_owner', r.contract_owner) || 'N/A';
        ownerCounts[val] = (ownerCounts[val] || 0) + 1;
      });
    }
    filterGroups.push({ key: 'contract_owner', label: 'Contract Owner', values: ownerCounts });
  } else if (moduleKey === 'operation_program') {
    // 1. My Company
    const companyCounts = {};
    const companyIdToName = {};
    if (selectCache['my_company']) {
      selectCache['my_company'].forEach(c => {
        if (c.my_company_id) companyIdToName[String(c.my_company_id)] = c.company_shortname || c.company_fullname;
      });
    }
    const resolveCompanyKey = (k) => {
      if (k === 'Unknown' || k === null || k === undefined) return 'N/A';
      return companyIdToName[String(k)] || k;
    };
    data.forEach(r => {
      const val = resolveCompanyKey(r.company_id);
      companyCounts[val] = (companyCounts[val] || 0) + 1;
    });
    filterGroups.push({ key: 'my_company', label: 'Company', values: companyCounts });

    // 2. Payment Type
    const typeCounts = {};
    data.forEach(r => {
      let types = [];
      if (typeof r.payment_type === 'string') {
        types = r.payment_type.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
      } else if (r.payment_type !== undefined && r.payment_type !== null) {
        types = [String(r.payment_type)];
      }
      if (types.length === 0) types = ['N/A'];
      types.forEach(tVal => {
        typeCounts[tVal] = (typeCounts[tVal] || 0) + 1;
      });
    });
    filterGroups.push({ key: 'payment_type', label: 'Payment Type', values: typeCounts });
  } else {
    const mod = MODULES[moduleKey];
    if (mod && mod.groupBy) {
      const groupKeys = Array.isArray(mod.groupBy) ? mod.groupBy : [mod.groupBy];
      for (const gKey of groupKeys) {
        const valCounts = {};

        // If server-side faceted summary is available, use it!
        const serverCounts = currentFacetedSummary?.[gKey] || originalFacetedSummary[moduleKey]?.[gKey];
        if (serverCounts && !isClientSideModule) {
          if (originalFacetedSummary[moduleKey]?.[gKey]) {
            for (const k of Object.keys(originalFacetedSummary[moduleKey][gKey])) {
              valCounts[k] = originalFacetedSummary[moduleKey][gKey][k] || 0;
            }
          }
          if (currentFacetedSummary?.[gKey]) {
            for (const k of Object.keys(valCounts)) valCounts[k] = 0;
            for (const [k, v] of Object.entries(currentFacetedSummary[gKey])) {
              valCounts[k] = v;
            }
          }
        } else {
          // Client-side fallback
          data.forEach(r => {
            let val = r[gKey];
            val = resolveLookupValue(moduleKey, gKey, val) || 'N/A';
            valCounts[val] = (valCounts[val] || 0) + 1;
          });
        }

        const col = mod.columns.find(c => c.key === gKey) || (mod.fields && mod.fields.find(f => f.key === gKey));
        const label = col ? col.label : (gKey.charAt(0).toUpperCase() + gKey.slice(1).replace(/_/g, ' '));
        filterGroups.push({ key: gKey, label: label, values: valCounts });
      }
    }
  }

  let html = '';
  for (const group of filterGroups) {
    if (filters[group.key] instanceof Set) {
      filters[group.key].forEach(val => {
        if (group.values[val] === undefined) {
          group.values[val] = 0;
        }
      });
    }

    const sortedEntries = sortFilterEntries(moduleKey, group.key, Object.entries(group.values));
    const groupUniqueKey = `${moduleKey}_${group.key}`;

    const hasCheckedInRemaining = sortedEntries.slice(5).some(([val]) => isFilterValueChecked(filters[group.key], val));
    if (hasCheckedInRemaining) {
      if (!window.expandedFilterGroups) window.expandedFilterGroups = new Set();
      window.expandedFilterGroups.add(groupUniqueKey);
    }

    const isExpanded = window.expandedFilterGroups && window.expandedFilterGroups.has(groupUniqueKey);
    const showMore = sortedEntries.length > 5;
    const first5 = showMore ? sortedEntries.slice(0, 5) : sortedEntries;
    const remaining = showMore ? sortedEntries.slice(5) : [];

    html += `
      <div class="dv-filter-group">
        <div class="dv-filter-group-title">${typeof t === 'function' ? (t('filter.' + group.key) !== ('filter.' + group.key) ? t('filter.' + group.key) : group.label) : group.label}</div>
        ${first5.map(([val, count]) => {
      const isChecked = isFilterValueChecked(filters[group.key], val) ? 'checked' : '';
      let displayVal = resolveFilterDisplayVal(group.key, val);
      return `
            <label class="dv-filter-option" title="${escapeHTML(displayVal)}">
              <input type="checkbox" data-module="${moduleKey}" data-filter-key="${group.key}" data-filter-value="${escapeHTML(val)}" ${isChecked}
                onchange="toggleTableFilter('${moduleKey}', '${group.key}', '${val.replace(/'/g, "\\'")}', this.checked)" />
              <span class="dv-filter-checkbox"></span>
              <span class="dv-filter-text" title="${escapeHTML(displayVal)}">${escapeHTML(displayVal)}</span>
              <span class="dv-filter-count">${formatNumber(count)}</span>
            </label>
          `;
    }).join('')}
        
        ${showMore ? `
          <div class="dv-filter-more-options" style="display: ${isExpanded ? 'block' : 'none'};">
            ${remaining.map(([val, count]) => {
      const isChecked = filters[group.key] instanceof Set && filters[group.key].has(val) ? 'checked' : '';
      let displayVal = resolveFilterDisplayVal(group.key, val);
      return `
                <label class="dv-filter-option" title="${escapeHTML(displayVal)}">
                  <input type="checkbox" data-module="${moduleKey}" data-filter-key="${group.key}" data-filter-value="${escapeHTML(val)}" ${isChecked}
                    onchange="toggleTableFilter('${moduleKey}', '${group.key}', '${val.replace(/'/g, "\\'")}', this.checked)" />
                  <span class="dv-filter-checkbox"></span>
                  <span class="dv-filter-text" title="${escapeHTML(displayVal)}">${escapeHTML(displayVal)}</span>
                  <span class="dv-filter-count">${formatNumber(count)}</span>
                </label>
              `;
    }).join('')}
          </div>
          <div class="dv-filter-more-btn" onclick="toggleMoreFilterOptions(this, '${groupUniqueKey}')" style="color:#FF6A00; font-size:11px; font-weight:600; cursor:pointer; padding:4px 0px; display:inline-block;">${isExpanded ? 'less' : 'more ...'}</div>
        ` : ''}
      </div>
    `;
  }
  console.log('buildDropdownFiltersHTML generated HTML:', html);
  return prefixHtml + html;
}

window.toggleTableFilter = function (moduleKey, filterKey, filterValue, checked) {
  if (!activeDropdownFilters[moduleKey]) activeDropdownFilters[moduleKey] = {};
  if (!activeDropdownFilters[moduleKey][filterKey]) {
    activeDropdownFilters[moduleKey][filterKey] = new Set();
  }

  if (checked) {
    activeDropdownFilters[moduleKey][filterKey].add(filterValue);
  } else {
    activeDropdownFilters[moduleKey][filterKey].delete(filterValue);
    if (activeDropdownFilters[moduleKey][filterKey].size === 0) {
      delete activeDropdownFilters[moduleKey][filterKey];
    }
  }

  savePersistedFilters(moduleKey);

  // Reset pagination to page 1 when filtering
  if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
  moduleStates[moduleKey].page = 1;
  moduleStates[moduleKey].scrollTop = 0;

  const serverFilteredModules = ['employee', 'employee_active', 'payment', 'invoice', 'request', 'service', 'asset', 'mtr', 'account', 'request_activity_log', 'finance', 'contract', 'action_rules'];
  if (serverFilteredModules.includes(moduleKey)) {
    renderTableView(moduleKey, 1, false);
  } else {
    applyAllFilters(moduleKey);
  }
};

window.clearTableFilters = function (moduleKey) {
  activeDropdownFilters[moduleKey] = {};
  savePersistedFilters(moduleKey);

  if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
  moduleStates[moduleKey].page = 1;
  moduleStates[moduleKey].scrollTop = 0;

  // For finance: also reset the date range filters stored in moduleStates
  if (moduleKey === 'finance') {
    delete moduleStates[moduleKey].from_date;
    delete moduleStates[moduleKey].to_date;
    drawFilterSidebar(moduleKey); // redraw sidebar to clear date inputs visually
  }

  // Manually uncheck to avoid full DOM redraw which resets faceted counts
  document.querySelectorAll(`#view-${moduleKey} .dv-filter-option input[type="checkbox"]`).forEach(cb => cb.checked = false);

  const serverFilteredModules = ['employee', 'employee_active', 'payment', 'invoice', 'request', 'service', 'asset', 'mtr', 'account', 'request_activity_log', 'finance', 'contract', 'action_rules'];
  if (serverFilteredModules.includes(moduleKey)) {
    renderTableView(moduleKey, 1, false);
  } else {
    applyAllFilters(moduleKey);
  }
};

// The report filter panel stays out of the way until the user explicitly
// opens it. Filtering behaviour and selected values are unchanged.
window.tableFilterPanelOpen = window.tableFilterPanelOpen || {};
window.tableFilterSidebarHidden = window.tableFilterSidebarHidden || {};
window.toggleTableFilterPanel = function (moduleKey) {
  const panel = document.getElementById(`table-filter-panel-${moduleKey}`);
  if (!panel) return;
  const isOpen = !panel.classList.contains('is-open');
  panel.classList.toggle('is-open', isOpen);
  window.tableFilterPanelOpen[moduleKey] = isOpen;
  const button = document.getElementById(`table-filter-toggle-${moduleKey}`);
  if (button) {
    button.setAttribute('aria-expanded', String(isOpen));
    const label = button.querySelector('.filter-toggle-label');
    if (label) label.textContent = isOpen ? t('table.hide_filter', 'Ẩn filter') : t('table.show_filter', 'Hiện filter');
  }
};

window.toggleTableFilterSidebar = function (moduleKey) {
  const sidebar = document.getElementById(`table-filter-sidebar-${moduleKey}`);
  if (!sidebar) return;
  const isHidden = !sidebar.classList.contains('is-hidden');
  sidebar.classList.toggle('is-hidden', isHidden);
  window.tableFilterSidebarHidden[moduleKey] = isHidden;

  const button = document.getElementById(`table-filter-sidebar-toggle-${moduleKey}`);
  if (button) {
    button.setAttribute('aria-expanded', String(!isHidden));
    const label = button.querySelector('.table-filter-sidebar-toggle-label');
    if (label) label.textContent = isHidden ? t('table.show_filter', 'Hiện filter') : t('table.hide_filter', 'Ẩn filter');
  }
};

window.initSidebarResizer = function (moduleOrViewKey, isDashboard = false) {
  const sidebarId = isDashboard ? `dashboard-filter-sidebar-${moduleOrViewKey}` : `table-filter-sidebar-${moduleOrViewKey}`;
  const sidebar = document.getElementById(sidebarId);
  if (!sidebar) return;

  const savedWidth = localStorage.getItem('crc-filter-sidebar-width');
  if (savedWidth) {
    sidebar.style.setProperty('width', savedWidth, 'important');
    sidebar.style.setProperty('min-width', savedWidth, 'important');
    sidebar.style.setProperty('max-width', savedWidth, 'important');
  }

  // Insert resizer element after sidebar if not already present
  let resizer = sidebar.nextElementSibling;
  if (!resizer || !resizer.classList.contains('dv-sidebar-resizer')) {
    resizer = document.createElement('div');
    resizer.className = 'dv-sidebar-resizer';
    sidebar.parentNode.insertBefore(resizer, sidebar.nextSibling);
  }

  let startX, startWidth;

  function onMouseDown(e) {
    e.preventDefault();
    startX = e.clientX;
    startWidth = sidebar.getBoundingClientRect().width;
    resizer.classList.add('is-dragging');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  function onMouseMove(e) {
    const deltaX = e.clientX - startX;
    let newWidth = startWidth + deltaX;
    // Constrain width
    if (newWidth < 180) newWidth = 180;
    if (newWidth > 600) newWidth = 600;
    
    sidebar.style.setProperty('width', newWidth + 'px', 'important');
    sidebar.style.setProperty('min-width', newWidth + 'px', 'important');
    sidebar.style.setProperty('max-width', newWidth + 'px', 'important');
    // Save to localStorage
    localStorage.setItem('crc-filter-sidebar-width', newWidth + 'px');
  }

  function onMouseUp() {
    resizer.classList.remove('is-dragging');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
  }

  if (resizer._listenerAttached) {
    resizer.removeEventListener('mousedown', resizer._listenerAttached);
  }
  resizer.addEventListener('mousedown', onMouseDown);
  resizer._listenerAttached = onMouseDown;
};

window.drawFilterSidebar = function (moduleKey) {
  const sidebar = document.querySelector(`#view-${moduleKey} .dv-filter-sidebar`);
  if (!sidebar) return;

  const scrollPos = sidebar.scrollTop;
  const isCollapsed = sidebar.classList.contains('collapsed');
  const dropdownFiltersHTML = buildDropdownFiltersHTML(moduleKey);

  sidebar.innerHTML = `
    <div class="dv-filter-header" onclick="toggleMobileFilterSidebarCollapse('${moduleKey}', this)">
      <span class="material-symbols-rounded" style="font-size:14px; color:var(--accent);">filter_list</span>
      <span>Filters</span>
      <span id="dv-filter-collapse-btn" class="material-symbols-rounded" style="font-size:16px; color:var(--text-muted); transition: transform 0.2s; margin-left:4px;">${isCollapsed ? 'expand_more' : 'expand_less'}</span>
      <button class="dv-filter-clear" onclick="event.stopPropagation(); clearTableFilters('${moduleKey}')" style="margin-left:auto; background:none; border:none; color:var(--accent); font-size:10px; font-weight:600; cursor:pointer; padding:2px 6px; border-radius:4px; transition:var(--transition);">Clear all</button>
    </div>
    <div class="dv-filter-groups-container" style="${isCollapsed ? 'display:none;' : ''}">
      ${dropdownFiltersHTML}
    </div>
  `;
  sidebar.scrollTop = scrollPos;
};

window.toggleMobileFilterSidebarCollapse = function (moduleKey, btnEl) {
  const header = btnEl ? btnEl.closest('.dv-filter-header') : null;
  const sidebar = header ? header.closest('.dv-filter-sidebar') : document.querySelector(`#view-${moduleKey} .dv-filter-sidebar`);
  if (!sidebar) return;

  sidebar.classList.toggle('collapsed');
  const isCollapsed = sidebar.classList.contains('collapsed');

  const container = sidebar.querySelector('.dv-filter-groups-container');
  if (container) {
    if (isCollapsed) {
      container.style.setProperty('display', 'none', 'important');
    } else {
      container.style.removeProperty('display');
    }
  }

  const btn = sidebar.querySelector('#dv-filter-collapse-btn');
  if (btn) {
    btn.textContent = isCollapsed ? 'expand_more' : 'expand_less';
  }
};

async function buildActionButtons(moduleKey) {
  if (moduleKey === 'request_activity_log') {
    return `
      <button class="btn btn-custom-action" onclick="triggerDbBackup()" style="background: #10B981; color: white; border-color: #10B981; display: inline-flex; align-items: center; gap: 4px; padding: 6px 12px; border-radius: 6px; font-weight:600; font-size:12px;">
        <span class="material-symbols-rounded" style="font-size:16px;">backup</span>
        <span>Backup Database</span>
      </button>
      <button class="btn btn-outline btn-sm" onclick="showBackupManagementModal()" style="display: inline-flex; align-items: center; gap: 4px; padding: 6px 12px; border-radius: 6px; font-weight:600; font-size:12px; border:1px solid #E5E7EB; color:#374151; background:#FFFFFF;">
        <span class="material-symbols-rounded" style="font-size:16px;">settings_backup_restore</span>
        <span>Manage Snapshots</span>
      </button>
    `;
  }
  return '';
}

window.triggerDbBackup = async function () {
  try {
    showToast('Creating database snapshot...', 'info');
    const res = await apiPost('/backup/snapshot');
    showToast(res.message || 'Backup created successfully.', 'success');
  } catch (err) {
    showToast(`Backup failed: ${err.message}`, 'error');
  }
};

window.showBackupManagementModal = async function () {
  try {
    showToast('Loading snapshots...', 'info');
    const res = await apiGet('/backup/snapshots');
    const snapshots = res.snapshots || [];

    const existingModal = document.getElementById('backup-management-modal');
    if (existingModal) existingModal.remove();

    const modalHTML = `
      <div id="backup-management-modal" class="modal-overlay" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 9999; opacity: 0; transition: opacity 0.2s ease;">
        <div class="modal-container" style="background: #ffffff; border-radius: 12px; width: 100%; max-width: 600px; max-height: 85vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);">
          <div class="modal-header" style="padding: 16px 24px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; background: #f8fafc;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="material-symbols-rounded" style="color: var(--accent); font-size: 22px;">settings_backup_restore</span>
              <h3 style="margin: 0; font-size: 16px; font-weight: 600; color: #0f172a;">Database Snapshots</h3>
            </div>
            <button onclick="closeModal('backup-management-modal')" style="background: none; border: none; font-size: 20px; color: #94a3b8; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: color 0.15s ease;">&times;</button>
          </div>
          <div class="modal-body" style="padding: 24px; overflow-y: auto; flex: 1;">
            <div style="margin-bottom: 16px; font-size: 13px; color: #475569; line-height: 1.5;">
              Select a previous snapshot database version to restore. 
              <span style="color: #ef4444; font-weight: 600;">Warning: Restoring will overwrite the current database and discard any subsequent modifications.</span>
            </div>
            
            ${snapshots.length === 0 ? `
              <div style="text-align: center; padding: 32px; color: #94a3b8;">
                <span class="material-symbols-rounded" style="font-size: 48px; margin-bottom: 8px;">cloud_off</span>
                <div style="font-size: 14px; font-weight: 500;">No snapshots found</div>
                <div style="font-size: 12px; margin-top: 4px;">Click "Backup Database" to create one.</div>
              </div>
            ` : `
              <div style="display: flex; flex-direction: column; gap: 10px;">
                ${snapshots.map(s => {
      const sizeMB = (s.sizeBytes / (1024 * 1024)).toFixed(2);
      const dateStr = new Date(s.createdAt).toLocaleString(currentLang === 'vi' ? 'vi-VN' : 'en-GB');
      return `
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border: 1px solid #e2e8f0; border-radius: 8px; background: #f8fafc; transition: all 0.15s ease;">
                      <div style="text-align:left;">
                        <div style="font-size: 13px; font-weight: 600; color: #0f172a; word-break: break-all;">${s.filename}</div>
                        <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
                          Created: <strong>${dateStr}</strong> | Size: <strong>${sizeMB} MB</strong>
                        </div>
                      </div>
                      <button class="btn btn-sm" onclick="triggerSnapshotRestore('${s.filename}')" style="background: #ef4444; color: white; border: none; font-size: 11px; padding: 6px 12px; border-radius: 4px; font-weight: 600; cursor: pointer; transition: background 0.15s;">
                        Restore
                      </button>
                    </div>
                  `;
    }).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
    setTimeout(() => {
      const el = document.getElementById('backup-management-modal');
      if (el) {
        el.style.opacity = '1';
        openModal('backup-management-modal');
      }
    }, 10);

  } catch (err) {
    showToast(`Failed to load snapshots: ${err.message}`, 'error');
  }
};

window.triggerSnapshotRestore = async function (filename) {
  const confirmMsg = currentLang === 'vi'
    ? `CẢNH BÁO CỰC KỲ QUAN TRỌNG: Bạn có chắc chắn muốn khôi phục cơ sở dữ liệu về phiên bản "${filename}" không? Hành động này sẽ ghi đè và làm mất toàn bộ dữ liệu mới phát sinh sau thời điểm backup!`
    : `CRITICAL WARNING: Are you sure you want to restore the database to snapshot "${filename}"? This will overwrite the current database and delete all modifications made after this snapshot!`;

  if (!confirm(confirmMsg)) return;

  try {
    closeModal('backup-management-modal');
    showToast('Restoring database from snapshot...', 'info');
    const res = await apiPost(`/backup/snapshot/${filename}/restore`);
    showToast(res.message || 'Database restored successfully.', 'success');
    setTimeout(() => window.location.reload(), 1500); // Reload application to fetch new database state
  } catch (err) {
    showToast(`Restore failed: ${err.message}`, 'error');
  }
};

window.triggerRowRevert = async function (tableName, recordId, logId) {
  const confirmMsg = currentLang === 'vi'
    ? `Bạn có chắc chắn muốn khôi phục dòng dữ liệu này (Bảng: ${tableName}, ID: ${recordId}) về trạng thái tại Log ID: ${logId} không?`
    : `Are you sure you want to revert this record (Table: ${tableName}, ID: ${recordId}) to the state at Log ID: ${logId}?`;

  if (!confirm(confirmMsg)) return;

  try {
    showToast('Reverting record...', 'info');
    const res = await apiPost('/backup/revert', { tableName, recordId, targetLogId: logId });
    showToast(res.message || 'Record reverted successfully.', 'success');
    loadModule(currentModule, false); // Reload table view
  } catch (err) {
    showToast(`Revert failed: ${err.message}`, 'error');
  }
};

async function renderTableView(moduleKey, page = 1, skipFetch = false) {
  loadPersistedFilters(moduleKey);
  const mod = MODULES[moduleKey];
  const meta = getModuleMeta(moduleKey);
  const content = document.getElementById('content');

  let seatWidgetHTML = '';

  if (moduleKey === 'finance_logs') {
    getSelectOptions('contract').catch(() => { });
    getSelectOptions('payment').catch(() => { });
    getSelectOptions('invoice').catch(() => { });
  }

  try {
    if (!skipFetch) {
      const existingTbody = document.getElementById(`tbody-${moduleKey}`);
      if (existingTbody) {
        existingTbody.style.opacity = '0.5';
        existingTbody.style.pointerEvents = 'none';
      }
      // Pass moduleKey as 'slice' parameter for backend permission checking
      const sep = mod.endpoint.includes('?') ? '&' : '?';

      const dropdownFilters = activeDropdownFilters[moduleKey] || {};
      let limit = 50;

      let filterParams = '';
      for (const [key, valSet] of Object.entries(dropdownFilters)) {
        if (valSet && valSet.size > 0) {
          filterParams += `&${key}=${Array.from(valSet).map(encodeURIComponent).join(',')}`;
        }
      }

      if (moduleKey === 'finance') {
        const finState = moduleStates[moduleKey] || {};
        if (finState.from_date) filterParams += `&from_date=${encodeURIComponent(finState.from_date)}`;
        if (finState.to_date) filterParams += `&to_date=${encodeURIComponent(finState.to_date)}`;
      }
      let endpointUrl = `${mod.endpoint}${sep}slice=${moduleKey}&page=${page}&limit=${limit}${filterParams}`;

      const serverSearch = moduleStates[moduleKey]?.serverSearch;
      if (serverSearch) {
        endpointUrl += `&search=${encodeURIComponent(serverSearch)}`;
      }

      const sortBy = moduleStates[moduleKey]?.sort_by;
      const sortDir = moduleStates[moduleKey]?.sort_dir;
      if (sortBy) {
        endpointUrl += `&sort_by=${encodeURIComponent(sortBy)}&sort_dir=${encodeURIComponent(sortDir || 'DESC')}`;
      }

      // FETCH DATA FIRST
      const res = await apiGet(endpointUrl);

      const data = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
      currentData = data;
      if (moduleKey === 'company') {
        companyTypeCounts = res.meta?.type_counts || {};
      }

      // FIRE AND FORGET PREFETCH: Do not block the initial render!
      const fireAndForgetPromises = [prefetchLookups(moduleKey)];

      if (moduleKey === 'employee' || moduleKey === 'employee_active') {
        fireAndForgetPromises.push(getSelectOptions('my_company').catch(() => []));
        fireAndForgetPromises.push(getSelectOptions('department').catch(() => []));
        fireAndForgetPromises.push(getSelectOptions('employee').catch(() => []));
      } else if (moduleKey === 'payment') {
        fireAndForgetPromises.push(getSelectOptions('my_company').catch(() => []));
        fireAndForgetPromises.push(getSelectOptions('employee').catch(() => []));
      } else if (moduleKey === 'contract') {
        fireAndForgetPromises.push(getSelectOptions('operation_program').catch(() => []));
        fireAndForgetPromises.push(getSelectOptions('employee').catch(() => []));
        fireAndForgetPromises.push(getSelectOptions('company').catch(() => []));
      } else if (['account', 'mtr', 'asset', 'service'].includes(moduleKey)) {
        fireAndForgetPromises.push(getSelectOptions('my_company').catch(() => []));
      }

      Promise.all(fireAndForgetPromises).then(() => {
        const tbody = document.getElementById(`tbody-${moduleKey}`);
        if (tbody && currentView === 'table' && currentModule === moduleKey) {
          applyAllFilters(moduleKey);
          if (['employee', 'employee_active', 'payment', 'request', 'account', 'mtr', 'asset', 'service', 'my_company', 'department', 'request_activity_log', 'policy', 'finance', 'contract', 'company'].includes(moduleKey)) {
            drawFilterSidebar(moduleKey);
          }
        }
      });

      currentTableTotal = res.meta ? res.meta.total : (res.total || data.length);
      currentTableLimit = res.meta ? res.meta.limit : (res.limit || limit);
      currentTablePage = res.meta ? res.meta.page : (res.page || page);
      if (moduleKey === 'my_company') {
        const companyBadge = document.getElementById('nav-badge-my_company');
        if (companyBadge) {
          companyBadge.style.display = 'none';
        }
      }
      if (page === 1) {
        currentTableSummary = res.meta ? res.meta.summary : null;
        currentFacetedSummary = res.meta ? res.meta.faceted_summary : null;
        if (currentFacetedSummary) {
          if (!originalFacetedSummary[moduleKey] || filterParams === '') {
            originalFacetedSummary[moduleKey] = JSON.parse(JSON.stringify(currentFacetedSummary));
          }
        }
        // Cache original unfiltered data for client-side filtered modules (preserves filter sidebar counts)
        const serverFilteredModules = ['employee', 'employee_active', 'payment', 'invoice', 'request', 'service', 'asset', 'mtr', 'account', 'request_activity_log', 'contract', 'action_rules'];
        if (!serverFilteredModules.includes(moduleKey) && filterParams === '') {
          originalClientData[moduleKey] = [...data];
        }
      }

      if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
      moduleStates[moduleKey].page = currentTablePage;
    }

    currentView = 'table';
    const data = currentData;

    // Build Table UI
    const total = currentTableTotal;
    const limit = currentTableLimit;
    const totalPages = Math.ceil(total / limit) || 1;

    let pageButtonsHTML = '';
    if (totalPages > 1) {
      pageButtonsHTML = Array.from({ length: totalPages }).map((_, i) => {
        const pageNum = i + 1;
        const isActive = pageNum === currentTablePage;
        if (totalPages > 5 && pageNum !== 1 && pageNum !== totalPages && Math.abs(pageNum - currentTablePage) > 1) {
          if (pageNum === 2 || pageNum === totalPages - 1) {
            return `<span style="color: #9CA3AF; padding: 0 4px;">...</span>`;
          }
          return '';
        }
        return `
          <button class="btn pagination-page-btn ${isActive ? 'is-active' : ''}" onclick="changePage('${moduleKey}', ${pageNum})" style="height: 28px !important; width: 28px !important; padding: 0 !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; font-size: 12px !important; border: 1px solid ${isActive ? '#FF6A00' : '#E5E7EB'} !important; border-radius: 6px !important; background: ${isActive ? '#FFF1E8' : '#FFFFFF'} !important; color: ${isActive ? '#FF6A00' : '#374151'} !important; font-weight: ${isActive ? '600' : '500'} !important; cursor: pointer; transition: all 0.2s ease;">${pageNum}</button>
        `;
      }).join('');
    }

    const startRecord = (currentTablePage - 1) * limit + 1;
    const endRecord = Math.min(currentTablePage * limit, total);

    const paginationHTML = currentTableTotal ? `
      <div class="pagination-container" id="pagination-${moduleKey}" style="display: flex; justify-content: space-between; align-items: center; padding: 8px 16px; border-top: 1px solid #E5E7EB; background: #FFFFFF; flex-shrink: 0; min-height: 44px;">
        <div style="font-size:12px; font-weight: 500; color: #6B7280; font-family: 'Inter', sans-serif;">
          Showing <strong style="color: #111827;">${startRecord}-${endRecord}</strong> of <strong style="color: #111827;">${total}</strong> records
        </div>
        <div class="pagination-controls" style="display: flex; gap: 6px; align-items: center; height: 32px;">
          <button class="btn" onclick="changePage('${moduleKey}', ${currentTablePage - 1})" ${currentTablePage <= 1 ? 'disabled' : ''} style="height: 28px !important; padding: 4px 10px !important; font-size: 12px !important; border: 1px solid #E5E7EB !important; border-radius: 6px !important; background: #FFFFFF !important; color: #374151 !important; font-weight: 500 !important; cursor: pointer; transition: all 0.2s ease;">${t('table.prev', 'Prev')}</button>
          ${pageButtonsHTML}
          <button class="btn" onclick="changePage('${moduleKey}', ${currentTablePage + 1})" ${currentTablePage >= totalPages ? 'disabled' : ''} style="height: 28px !important; padding: 4px 10px !important; font-size: 12px !important; border: 1px solid #E5E7EB !important; border-radius: 6px !important; background: #FFFFFF !important; color: #374151 !important; font-weight: 500 !important; cursor: pointer; transition: all 0.2s ease;">${t('table.next', 'Next')}</button>
        </div>
      </div>
    ` : '';

    // Keep topbar clean
    const _tbAct = document.getElementById('topbar-actions-custom'); if (_tbAct) _tbAct.innerHTML = '';

    const dropdownFiltersHTML = buildDropdownFiltersHTML(moduleKey);
    const isSidebarModule = (moduleKey === 'employee' || moduleKey === 'employee_active' || moduleKey === 'payment' || moduleKey === 'invoice' || moduleKey === 'request' || moduleKey === 'service' || moduleKey === 'asset' || moduleKey === 'mtr' || moduleKey === 'account' || moduleKey === 'my_company' || moduleKey === 'request_activity_log' || moduleKey === 'finance' || moduleKey === 'operation_program' || moduleKey === 'contract' || !!(mod && mod.groupBy));
    const noAddButtonModules = new Set(['employee', 'employee_active', 'payment', 'invoice', 'account', 'service', 'asset', 'my_approval', 'my_task', 'my_team', 'policy']);

    const actionsHTML = `
      ${await buildActionButtons(moduleKey)}
      ${['permissions', 'exception_rules', 'action_rules'].includes(moduleKey) ? `
        <button class="btn btn-outline btn-sm" id="bulk-edit-btn" onclick="openBulkEditModal('${moduleKey}')" style="display: none; background: #ea580c; color: white; border-color: #ea580c;"></button>
      ` : ''}
      ${isSidebarModule ? `<button class="btn table-filter-sidebar-toggle" id="table-filter-sidebar-toggle-${moduleKey}" type="button" aria-expanded="${!window.tableFilterSidebarHidden[moduleKey]}" onclick="toggleTableFilterSidebar('${moduleKey}')"><span class="material-symbols-rounded">filter_list</span><span class="table-filter-sidebar-toggle-label">${window.tableFilterSidebarHidden[moduleKey] ? t('table.show_filter', 'Hiện filter') : t('table.hide_filter', 'Ẩn filter')}</span></button>` : ''}
      ${moduleKey === 'my_request' && dropdownFiltersHTML ? `<button class="btn btn-outline btn-sm table-filter-toggle" id="table-filter-toggle-${moduleKey}" type="button" aria-expanded="${window.tableFilterPanelOpen[moduleKey] ? 'true' : 'false'}" onclick="toggleTableFilterPanel('${moduleKey}')"><span class="material-symbols-rounded" style="font-size:16px;">filter_list</span><span class="filter-toggle-label">${window.tableFilterPanelOpen[moduleKey] ? t('table.hide_filter', 'Ẩn filter') : t('table.show_filter', 'Hiện filter')}</span></button>` : ''}
      ${!noAddButtonModules.has(moduleKey) && isActionAllowed(moduleKey, 'add') ? `<button class="btn btn-custom-action" onclick="openAddModal('${moduleKey}')"><span class="material-symbols-rounded">add</span><span>${t('table.add', 'Add')}</span></button>` : ''}
      <button class="btn btn-outline btn-sm" onclick="exportToCSV('${moduleKey}')"><span class="material-symbols-rounded" style="font-size:14px;">upload</span> ${t('table.export', 'Export')}</button>
    `;

    const statusCardsHTML = buildTableStatusCards(moduleKey, data);
    updateGlobalStatusCards(statusCardsHTML);

    const existingView = document.getElementById(`view-${moduleKey}`);
    if (existingView && currentView === 'table' && currentModule === moduleKey) {
      applyAllFilters(moduleKey);

      const pagEl = document.getElementById(`pagination-${moduleKey}`);
      if (pagEl) {
        pagEl.outerHTML = paginationHTML;
      } else {
        const tableArea = document.getElementById(`tbody-${moduleKey}`)?.closest('.table-wrapper')?.parentElement;
        if (tableArea && paginationHTML) {
          tableArea.insertAdjacentHTML('beforeend', paginationHTML);
        }
      }

      const actionsWrapper = document.getElementById(`table-actions-${moduleKey}`);
      if (actionsWrapper) {
        actionsWrapper.innerHTML = actionsHTML;
      }

      if (isSidebarModule) {
        drawFilterSidebar(moduleKey);
      }

      const tbody = document.getElementById(`tbody-${moduleKey}`);
      if (tbody) {
        tbody.style.opacity = '1';
        tbody.style.pointerEvents = 'auto';
      }

      return;
    }

    if (isSidebarModule) {
      content.innerHTML = `
  <div class="view active" id="view-${moduleKey}" style="display:flex; flex-direction:column; height:100%; overflow:hidden; background:#FFFFFF; font-family:'Inter',sans-serif;">

    
    <!-- Search Header (full width, below KPI cards) -->
    <div class="dv-search-header" style="padding:12px 24px; display:flex; gap:12px; align-items:center; border-bottom:1px solid #E5E7EB; background:#ffffff; flex-shrink:0; height:72px;">
      <div style="position:relative; flex:1; min-width:200px; height:48px;">
        <span class="material-symbols-rounded" style="position:absolute; left:16px; top:50%; transform:translateY(-50%); font-size:18px; color:#6B7280;">search</span>
        <input type="text" class="search-input form-input" placeholder="${t('table.search_placeholder', 'Search')} ${meta.title}..." value="${escapeHTML(currentSearch)}" oninput="filterTable('${moduleKey}', this.value)" style="padding:12px 16px 12px 44px; width:100%; border-radius:8px; border:1px solid #E5E7EB; height:48px; font-size:13px; font-family:'Inter',sans-serif; color:#111827; background:#FFFFFF;" />
      </div>
      <div class="table-actions-wrapper" id="table-actions-${moduleKey}" style="display:flex; gap:8px; align-items:center;"></div>
    </div>

    <!-- Split Layout: Filter Sidebar (left 260px) + Table Area (right) -->
    <div class="dv-main-layout" style="flex:1; display:flex; min-height:0; overflow:hidden; background:#ffffff; gap:0;">
      <!-- Left Filter Sidebar -->
      <div class="dv-filter-sidebar ${window.tableFilterSidebarHidden[moduleKey] ? 'is-hidden' : ''}" id="table-filter-sidebar-${moduleKey}">
      </div>

      <!-- Right: Table Area -->
      <div style="flex:1; display:flex; flex-direction:column; overflow:hidden; background:#ffffff;">
        <div class="table-wrapper" style="flex:1; overflow-y:auto;">
          <table class="data-table">
            <thead>
              <tr class="header-row">
                ${['permissions', 'exception_rules', 'action_rules', 'contract', 'request', 'payment', 'invoice', 'my_request', 'my_approval', 'my_task', 'my_team', 'finance_logs'].includes(moduleKey) ? `
                  <th style="width: 40px; text-align: center;">
                    <input type="checkbox" id="bulk-select-all" onclick="toggleSelectAllRows('${moduleKey}', this)">
                  </th>
                ` : ''}
                ${['my_request', 'my_approval', 'my_task', 'my_team', 'contract', 'invoice', 'payment'].includes(moduleKey) ? `<th style="width:36px; text-align:center;"></th>` : ''}
                ${mod.hasRowActions ? `<th style="width:70px; min-width:70px; max-width:70px; text-align:center; ${moduleKey === 'finance' ? 'position: sticky; left: 0; background: #f8fafc; z-index: 12; border-right: 1px solid #E2E8F0;' : ''}"></th>` : ''}
                ${mod.columns.filter(c => !c.hidden && isColumnAllowed(moduleKey, c.key)).map(c => {
        const extraStyle = getStickyTableColumnStyle(moduleKey, c.key, true, mod);
        return `<th onclick="toggleTableSort('${moduleKey}', '${c.key}')" style="cursor:pointer; user-select:none; ${extraStyle}">${t(c.labelKey || ('col.' + c.key), c.label)}${getSortIcon(moduleKey, c.key)}</th>`;
      }).join('')}
              </tr>
            </thead>
            <tbody id="tbody-${moduleKey}">
              <!-- We will render table rows dynamically using applyAllFilters -->
            </tbody>
          </table>
          ${data.length === 0 ? `<div class="empty-state"><div class="empty-icon material-symbols-rounded">inbox</div><div class="empty-title">${t('table.no_records', 'No records found')}</div><div class="empty-desc">${t('table.no_records_desc', 'Click "Add" to create the first entry.')}</div></div>` : ''}
        </div>
        ${paginationHTML}
      </div>
    </div>

  </div>
  <style>
    .filter-input::placeholder { color: var(--text-muted); opacity: 0.5; }
    .filter-input:focus { outline: none; border-color: var(--primary) !important; box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2); }
    .hidden-by-group { display: none !important; }
  </style>
  `;
      drawFilterSidebar(moduleKey);
      initSidebarResizer(moduleKey, false);
    } else {

      content.innerHTML = `
  <div class="view active" id="view-${moduleKey}" style="display:flex; flex-direction:column; gap:8px;">
    <div class="table-container" style="flex:1;">
      <div class="table-toolbar" style="display:flex; flex-direction:column; gap:12px; padding:10px 16px;">
         <div class="search-box" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; width:100%;">
           <div style="display:flex; align-items:center; gap:12px; flex:1; max-width:550px; min-width:200px;">
             <div class="search-input-group" style="flex:1; max-width:400px; min-width:200px;">
               <span class="search-icon material-symbols-rounded" style="font-size:16px;">search</span>
               <input type="text" class="search-input" placeholder="${t('table.search_placeholder', 'Search')} ${meta.title}..." value="${escapeHTML(currentSearch)}" oninput="filterTable('${moduleKey}', this.value)">
             </div>
             <span id="count-${moduleKey}" class="search-count" style="font-size:10px; color:var(--text-muted); padding:4px 8px; background:rgba(0,0,0,0.1); border-radius:4px; white-space:nowrap;">${formatNumber(data.length)} ${t('table.records', 'records')}</span>
           </div>
           <!-- Table Actions Inline -->
           <div class="table-actions-wrapper" id="table-actions-${moduleKey}" style="display:flex; gap:8px; align-items:center; flex-shrink:0;"></div>
         </div>
         ${dropdownFiltersHTML ? `<div class="table-filter-panel ${window.tableFilterPanelOpen[moduleKey] ? 'is-open' : ''}" id="table-filter-panel-${moduleKey}">${dropdownFiltersHTML}</div>` : ''}
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr class="header-row">
              ${['permissions', 'exception_rules', 'action_rules', 'contract', 'request', 'payment', 'invoice', 'my_request', 'my_approval', 'my_task', 'my_team', 'finance_logs'].includes(moduleKey) ? `
                <th style="width: 40px; text-align: center;">
                  <input type="checkbox" id="bulk-select-all" onclick="toggleSelectAllRows('${moduleKey}', this)">
                </th>
              ` : ''}
              ${['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey) ? `<th style="width:36px; text-align:center;"></th>` : ''}
              ${mod.hasRowActions ? `<th style="width:70px; min-width:70px; max-width:70px; text-align:center; ${moduleKey === 'finance' ? 'position: sticky; left: 0; background: #f8fafc; z-index: 12; border-right: 1px solid #E2E8F0;' : ''}"></th>` : ''}
              ${mod.columns.filter(c => !c.hidden && isColumnAllowed(moduleKey, c.key)).map(c => {
        const extraStyle = getStickyTableColumnStyle(moduleKey, c.key, true, mod);
        return `<th onclick="toggleTableSort('${moduleKey}', '${c.key}')" style="cursor:pointer; user-select:none; ${extraStyle}">${t(c.labelKey || ('col.' + c.key), c.label)}${getSortIcon(moduleKey, c.key)}</th>`;
      }).join('')}
            </tr>
          </thead>
          <tbody id="tbody-${moduleKey}">
            <!-- We will render table rows dynamically using applyAllFilters -->
          </tbody>
        </table>
        ${data.length === 0 ? `<div class="empty-state"><div class="empty-icon material-symbols-rounded">inbox</div><div class="empty-title">${t('table.no_records', 'No records found')}</div><div class="empty-desc">${t('table.no_records_desc', 'Click "Add" to create the first entry.')}</div></div>` : ''}
      </div>
      ${paginationHTML}
    </div>
  </div>
  <style>
    .filter-input::placeholder { color: var(--text-muted); opacity: 0.5; }
    .filter-input:focus { outline: none; border-color: var(--primary) !important; box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2); }
    .hidden-by-group { display: none !important; }
  </style>
  `;
    }

    // Inject action buttons into the view toolbar
    const actionsWrapper = document.getElementById(`table-actions-${moduleKey}`);
    if (actionsWrapper) {
      actionsWrapper.innerHTML = actionsHTML;
    }


    // Trigger the client-side rendering with pagination via applyAllFilters
    applyAllFilters(moduleKey);

    // Restore scroll position if it exists
    if (moduleStates[moduleKey] && moduleStates[moduleKey].scrollTop !== undefined) {
      requestAnimationFrame(() => {
        setTimeout(() => {
          const container = document.querySelector(`#view-${moduleKey} .table-wrapper`);
          if (container) {
            container.scrollTop = moduleStates[moduleKey].scrollTop;
          }
        }, 100);
      });
    }
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-icon material-symbols-rounded">warning</div><div class="empty-title">${t('toast.error_loading', 'Error Loading Data')}</div><div class="empty-desc">${err.message}</div></div>`;
    showToast(err.message, 'error');
  }
}

window.changePage = function (moduleKey, page) {
  if (page < 1) return;
  if (moduleStates[moduleKey]) moduleStates[moduleKey].scrollTop = 0;

  const dropdownFilters = activeDropdownFilters[moduleKey] || {};
  const serverFilteredModules = ['employee', 'employee_active', 'payment', 'invoice', 'request', 'service', 'asset', 'mtr', 'account', 'request_activity_log', 'contract', 'action_rules'];
  const isGlobalFetch = !serverFilteredModules.includes(moduleKey) && Object.keys(dropdownFilters).length > 0;

  if (isGlobalFetch && currentData && currentData.length > 50) {
    if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
    moduleStates[moduleKey].page = page;
    applyAllFilters(moduleKey);
  } else {
    window.location.hash = `${moduleKey}&page=${page}`;
  }
};

// REMOVED Redundant buildTableViewHTML to ensure consistency

function buildTableRows(moduleKey, data) {
  const mod = MODULES[moduleKey];
  if (data.length === 0) return '';
  const visibleCols = mod.columns.filter(c => !c.hidden && isColumnAllowed(moduleKey, c.key));
  return data.map(row => buildSingleRowHTML(moduleKey, row, '', visibleCols)).join('');
}

let groupIdCounter = 0;

window.toggleGroup = function (groupId) {
  const icon = document.getElementById('icon-' + groupId);
  if (!icon) return;
  const isExpanded = icon.textContent === 'expand_more';
  icon.textContent = isExpanded ? 'chevron_right' : 'expand_more';

  const toggleChildren = (parentId, show) => {
    const children = document.querySelectorAll('.child-of-' + parentId);
    children.forEach(child => {
      // Re-apply filter logic if showing
      if (show) {
        // Just make it empty so css takes over. But maybe it was filtered out by search?
        // Let's rely on standard display, and if a filter is active, it might need re-evaluation.
        // For simplicity, we just set display. (Proper fix: trigger applyAllFilters if needed, or don't override search)
        // Actually, if we use a class 'collapsed', we can control it via CSS, which integrates better with inline styles from filters!
      }

      // Let's just set the hidden class or similar. Or display none.
      // But if filterTable applies inline display = '', it will override!
      // So we should add/remove a class 'hidden-by-group' instead of setting style directly.
      if (show) {
        child.classList.remove('hidden-by-group');
      } else {
        child.classList.add('hidden-by-group');
      }

      if (child.classList.contains('group-header')) {
        const childGroupId = child.dataset.groupId;
        const childIcon = document.getElementById('icon-' + childGroupId);
        const childIsExpanded = childIcon.textContent === 'expand_more';
        if (show && childIsExpanded) {
          toggleChildren(childGroupId, true);
        } else if (!show) {
          toggleChildren(childGroupId, false);
        }
      }
    });
  };

  toggleChildren(groupId, !isExpanded);
};

function renderGroupedRows(moduleKey, data, groupKeys, level, parentGroupId = '') {
  const mod = MODULES[moduleKey];
  const currentKey = groupKeys[level];
  const groups = {};

  data.forEach(row => {
    let val = row[currentKey] || 'Unassigned';
    val = resolveLookupValue(moduleKey, currentKey, val);
    if (!groups[val]) groups[val] = [];
    groups[val].push(row);
  });

  let html = '';
  const sortedGroupNames = Object.keys(groups).sort();

  for (const groupName of sortedGroupNames) {
    const groupData = groups[groupName];
    const indent = level * 24;
    const currentGroupId = 'grp_' + (++groupIdCounter);
    const visibleColsCount = mod.columns.filter(c => !c.hidden).length;
    const parentClass = parentGroupId ? 'child-of-' + parentGroupId + ' hidden-by-group' : '';

    html += `
      <tr class="group-header ${parentClass}" data-group-id="${currentGroupId}" onclick="toggleGroup('${currentGroupId}')" style="background:var(--bg-hover); cursor:pointer;">
        <td colspan="${visibleColsCount + (mod.hasRowActions ? 1 : 0)}" style="padding-left:${16 + indent}px; font-weight:600; color:var(--text-secondary); border-bottom:1px solid var(--border);">
          <div style="display:flex; align-items:center; gap:6px;">
            <span class="material-symbols-rounded" id="icon-${currentGroupId}" style="font-size:18px; color:var(--text-muted);">chevron_right</span>
            <span style="font-size:12px; text-transform:uppercase; letter-spacing:0.5px;">${groupName} <span style="color:var(--text-muted); font-size:11px;">(${groupData.length})</span></span>
          </div>
        </td>
      </tr>
    `;

    if (level < groupKeys.length - 1) {
      html += renderGroupedRows(moduleKey, groupData, groupKeys, level + 1, currentGroupId);
    } else {
      html += groupData.map(row => buildSingleRowHTML(moduleKey, row, currentGroupId)).join('');
    }
  }
  return html;
}

window.resolveVirtualColumn = function (moduleKey, colKey, row) {
  if (moduleKey === 'target_table' && colKey === 'record_ids') {
    const targetTable = row.table_name;
    const recordIds = Array.isArray(row.record_ids)
      ? row.record_ids
      : (typeof row.record_ids === 'string'
          ? row.record_ids.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean)
          : []);
    
    if (recordIds.length === 0) return '';

    const getRecordLabel = (tbl, item) => {
      if (tbl === 'employee') return item.full_name || '';
      if (tbl === 'my_company') return item.company_shortname || '';
      if (tbl === 'company') return item.company_shortname || '';
      if (tbl === 'asset') return item.asset_name || '';
      if (tbl === 'service') return item.service_name || '';
      if (tbl === 'contact') return item.full_name || '';
      if (tbl === 'policy') return item.policy_name || '';
      return item.id || '';
    };

    const getPkName = (tbl) => {
      if (tbl === 'employee') return 'employee_id';
      if (tbl === 'my_company') return 'my_company_id';
      if (tbl === 'company') return 'company_id';
      if (tbl === 'asset') return 'office_asset_id';
      if (tbl === 'service') return 'service_id';
      if (tbl === 'contact') return 'contact_id';
      if (tbl === 'policy') return 'policy_id';
      return 'id';
    };

    const pkCol = getPkName(targetTable);
    const cachedItems = selectCache[targetTable] || [];

    const resolvedLabels = recordIds.map(id => {
      const found = cachedItems.find(item => String(item[pkCol]) === String(id));
      return found ? getRecordLabel(targetTable, found) : id;
    });

    return resolvedLabels.join(', ');
  }
  if (moduleKey === 'my_location' && colKey === 'location_label') {
    const code = row.location_code || '';
    const type = row.type || '';
    const compVal = row.my_company || row.company_shortname || '';
    let compShortName = compVal;
    if (typeof selectCache !== 'undefined' && selectCache['my_company']) {
      const matched = selectCache['my_company'].find(c => String(c.my_company_id) === String(compVal) || String(c.company_shortname) === String(compVal));
      if (matched) compShortName = matched.company_shortname || '';
    }
    return [code, type, compShortName].filter(Boolean).join(' | ');
  }
  if (moduleKey === 'company' && colKey === 'counter_party_label') {
    const shortVal = (row.company_shortname || '').trim();
    const fullVal = (row.company_fullname || '').trim();
    return [shortVal, fullVal].filter(Boolean).join(' | ');
  }
  if (moduleKey === 'department' && colKey === 'department_label') {
    const deptName = row.department_name || '';
    const compVal = row.company_shortname || row.company_id || '';
    let compShortName = compVal;
    if (typeof selectCache !== 'undefined' && selectCache['my_company']) {
      const matched = selectCache['my_company'].find(c => String(c.my_company_id) === String(compVal) || String(c.company_shortname) === String(compVal));
      if (matched) compShortName = matched.company_shortname || '';
    }
    return [deptName, compShortName].filter(Boolean).join(' | ');
  }
  if (moduleKey === 'contract') {
    if (colKey === 'contract_label') {
      const type = row.type || '';
      const no = row.contractspood_no || '';
      const desc = row.contract_name_or_description || '';
      return [type, no, desc].filter(Boolean).join(' | ');
    }
    if (colKey === 'value_before_vat_in_base_currency') {
      const val = parseFloat(row.value_before_vat) || 0;
      const rate = parseFloat(row.exchance_rate) || 1;
      return val * rate;
    }
    if (colKey === 'vat_value_in_base_currency') {
      const vat = parseFloat(row.vat_value) || 0;
      const rate = parseFloat(row.exchance_rate) || 1;
      return vat * rate;
    }
    if (colKey === 'total_value_in_base_currency') {
      const val = parseFloat(row.value_before_vat) || 0;
      const vat = parseFloat(row.vat_value) || 0;
      const rate = parseFloat(row.exchance_rate) || 1;
      return (val + vat) * rate;
    }
  }
  return undefined;
};

function buildSingleRowHTML(moduleKey, row, parentGroupId = '', visibleCols = null) {
  const mod = MODULES[moduleKey];
  const pkVal = row[mod.pk];
  if (!visibleCols) {
    visibleCols = mod.columns.filter(c => !c.hidden && isColumnAllowed(moduleKey, c.key));
  }
  const parentClass = parentGroupId ? 'child-of-' + parentGroupId + ' hidden-by-group' : '';

  const resolvedSearchVals = [];
  const cellsArray = visibleCols.map(colOrig => {
    let col = { ...colOrig };
    if (col.key === 'request' && (moduleKey === 'payment' || moduleKey === 'invoice') && row.source === 'Contract') {
      col.key = 'contract_id';
      col.label = 'Contract';
      col.labelKey = 'col.contract';
      col.optionsFrom = 'contract';
    }
    let val = parseBufferVal(row[col.key]);
    const virtualVal = resolveVirtualColumn(moduleKey, col.key, row);
    if (virtualVal !== undefined) val = virtualVal;
    if (moduleKey === 'finance_logs' && col.key === 'reference_id') {
      const source = row.source || 'Payment';
      const refId = row.reference_id || '';
      let display = refId;
      let targetModule = '';
      if (source === 'Contract') targetModule = 'contract';
      else if (source === 'Payment') targetModule = 'payment';
      else if (source === 'Invoice') targetModule = 'invoice';

      let linkIcon = '';
      if (targetModule && refId) {
        linkIcon = `<span class="material-symbols-rounded" style="cursor:pointer; color:#2563EB; font-size:16px; margin-left:6px; vertical-align:middle; transition: opacity 0.2s;" onmouseover="this.style.opacity=0.8" onmouseout="this.style.opacity=1" onclick="openDetailView('${targetModule}', '${refId}')" title="View Details">chevron_right</span>`;
        if (typeof selectCache !== 'undefined' && selectCache[targetModule]) {
          const match = selectCache[targetModule].find(x => {
            const pk = MODULES[targetModule].pk;
            return String(x[pk]) === String(refId);
          });
          if (match) {
            display = MODULES[targetModule].displayName ? MODULES[targetModule].displayName(match) : refId;
          }
        }
      }
      resolvedSearchVals.push(String(display));
      return `<td class="col-${col.key}" data-label="${escapeHTML(col.label)}">${escapeHTML(display)}${linkIcon}</td>`;
    }
    if (col.key === 'total_value' && moduleKey === 'contract') {
      val = (parseFloat(row.value_before_vat) || 0) + (parseFloat(row.vat_value) || 0);
    }
    val = resolveLookupValue(moduleKey, col.key, val);

    if (val !== null && val !== undefined) {
      resolvedSearchVals.push(String(val));
    }

    if (val === null || val === undefined) val = '';

    if (col.key === 'policy_name' && typeof val === 'string' && val.toUpperCase().startsWith('OPPORTUNITY')) {
      val = 'Opportunity';
    }

    // Formatting for specific columns
    const k = String(col.key).toLowerCase();
    const l = String(col.label).toLowerCase();

    if ((col.key === 'point' || col.key === 'rating_point') && (moduleKey === 'request_rating' || moduleKey === 'rating')) {
      const pointVal = parseInt(val) || 0;
      let starsHTML = '';
      for (let i = 1; i <= 5; i++) {
        const starColor = i <= pointVal ? '#EAB308' : '#D1D5DB';
        starsHTML += `<span class="material-symbols-rounded" style="font-size:16px; color:${starColor}; vertical-align:middle; line-height:1;">star</span>`;
      }
      const displayStars = `${starsHTML} <span style="font-size:11px; color:var(--text-muted); font-weight:600; margin-left:4px; vertical-align:middle;">(${pointVal})</span>`;
      let tdStyle = getStickyTableColumnStyle(moduleKey, col.key, false, mod);
      return `<td class="col-${col.key}" data-label="${escapeHTML(col.label)}" style="${tdStyle}">${displayStars}</td>`;
    }

    if (col.key === 'log_time') {
      val = formatDateTime(val);
    }
    if (col.key === 'table_name') {
      val = val ? (val.charAt(0).toUpperCase() + val.slice(1).replace(/_/g, ' ')) : '';
    }
    if (col.key === 'changes') {
      let formattedChanges = '';
      try {
        const changesObj = typeof val === 'string' ? JSON.parse(val) : val;
        if (changesObj && typeof changesObj === 'object') {
          const keys = Object.keys(changesObj).filter(k => k !== 'log' && k !== 'updated_date');
          if (keys.length > 0) {
            formattedChanges = `<span style="color:var(--text-secondary); opacity:0.8; font-weight: 500;">Changed: ${keys.join(', ')}</span>`;
          } else {
            formattedChanges = `<span style="color:var(--text-muted); font-style:italic;">No field changes</span>`;
          }
        } else {
          formattedChanges = escapeHTML(String(val));
        }
      } catch (e) {
        formattedChanges = escapeHTML(String(val));
      }
      return `<td class="col-${col.key}" data-label="${escapeHTML(col.label)}" style="font-size:11px; line-height:1.4; vertical-align:middle; white-space:nowrap; max-width:250px; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(formattedChanges.replace(/<[^>]*>/g, ''))}">${formattedChanges}</td>`;
    }

    if (k === 'log' || k === 'logs' || l === 'log' || l === 'logs') {
      const formattedLog = formatLogEntry(val);
      return `<td class="col-${col.key}" data-label="${escapeHTML(col.label)}" style="font-size:10px; line-height:1.5; max-width:250px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; vertical-align:middle;" title="${escapeHTML(formattedLog)}">${formattedLog}</td>`;
    }

    if (['due_date', 'payment_date', 'start_date', 'end_date', 'purchase_date', 'contract_signed_date', 'transaction_date', 'invoice_date'].includes(col.key)) {
      val = formatDateMON(val);
    } else if (k.endsWith('_date') || l.includes('date') || (typeof val === 'string' && val.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/))) {
      val = formatDateTime(val);
    } else if (isNumericFieldKey(col.key, col.type)) {
      if (k.includes('rate')) {
        val = formatExchangeRate(val);
      } else {
        if (moduleKey === 'finance' && (val === 0 || val === '0' || parseFloat(val) === 0 || val === '')) {
          val = '';
        } else {
          val = formatNumber(val);
        }
      }
    }

    if ((col.badge || ['status', 'payment_status', 'invoice_status', 'sr_status', 'process_status', 'account_status', 'payment_type', 'billing_status', 'subscription_status'].includes(col.key)) && val !== undefined && val !== null && val !== '') {
      const translatedVal = (typeof t_val === 'function') ? t_val(val) : String(val);
      const customColor = row[col.key + '_color'] || null;
      const valLower = String(translatedVal).toLowerCase().trim();
      let cls = 'badge-blue';
      let style = '';
      if (customColor) {
        style = `background: ${customColor}15; color: ${customColor}; border: 1px solid ${customColor}33;`;
      } else {
        cls = ['active', 'approved', 'completed', 'open', 'true', 'yes', 'hoạt động', 'đã duyệt', 'hoàn thành', 'đã thanh toán', 'đã phát hành', 'khoản thu', 'incoming'].includes(valLower) ? 'badge-active' :
          ['inactive', 'resigned', 'rejected', 'cancelled', 'canceled', 'closed', 'false', 'no', 'void', 'ngừng hoạt động', 'từ chối', 'đã hủy', 'khoản chi', 'outgoing'].includes(valLower) ? 'badge-inactive' : 'badge-blue';
      }
      return `<td class="col-${col.key}" data-label="${escapeHTML(col.label)}"><span class="badge ${cls}" style="${style}">${escapeHTML(translatedVal)}</span></td>`;
    }

    if (col.type === 'child_count') {
      const v = Number(val) || 0;
      const colLabel = col.label || '';
      if (col.display === 'number') {
        return `<td class="col-${col.key} child-count-cell" data-label="${escapeHTML(colLabel)}" style="white-space:nowrap; text-align:left; padding-left:12px;">${formatNumber(v)}</td>`;
      }
      return `<td class="col-${col.key} child-count-cell" data-label="${escapeHTML(colLabel)}" style="white-space:nowrap;"><span style="font-size:13px; font-weight:500; color:var(--text-primary);">${escapeHTML(colLabel)} (${formatNumber(v)})</span></td>`;
    }


    // Special Merging for Avatar / Logo in specific modules
    const isEmployeeName = (moduleKey === 'employee' || moduleKey === 'employee_active') && k === 'full_name';
    const isPartnerName = moduleKey === 'company' && (k === 'company_fullname' || k === 'company_shortname');

    if (isEmployeeName || isPartnerName) {
      const imgKey = isEmployeeName ? 'avatar' : 'logo';
      const imgVal = row[imgKey];
      const imgHTML = (imgVal && String(imgVal).includes('base64'))
        ? `<img src="${imgVal}" style="width:24px;height:24px;${isEmployeeName ? 'border-radius:50%;' : 'border-radius:4px;'}object-fit:cover;margin-right:8px;vertical-align:middle;" />`
        : '';
      const stickyStyle = isEmployeeName ? `${getStickyTableColumnStyle(moduleKey, col.key, false, mod)} white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` : '';
      return `<td class="col-${col.key}" data-label="${escapeHTML(col.label)}" title="${String(val).replace(/"/g, '&quot;')}" style="${stickyStyle}">${imgHTML}${val}</td>`;
    }

    if (typeof val === 'string' && val.trim().toLowerCase().includes('data:image') && val.trim().toLowerCase().includes('base64')) {
      // If it's a standalone logo column in 'my_company', make it square as requested
      const isMyCompanyLogo = moduleKey === 'my_company' && k === 'logo';
      const style = isMyCompanyLogo
        ? 'width:40px;height:40px;border-radius:4px;object-fit:contain;'
        : 'width:32px;height:32px;border-radius:50%;object-fit:cover;';
      return `<td class="col-${col.key}" data-label="${escapeHTML(col.label)}"><img src="${val.trim()}" alt="Img" style="${style}vertical-align:middle;" /></td>`;
    }
    const display = String(val).length > 50 ? String(val).substring(0, 48) + '…' : String(val);
    let tdStyle = getStickyTableColumnStyle(moduleKey, col.key, false, mod);
    return `<td class="col-${col.key}" data-label="${escapeHTML(col.label)}" title="${escapeHTML(String(val))}" style="${tdStyle}">${escapeHTML(display)}</td>`;
  });

  if (row.deleted_at && cellsArray.length > 0) {
    const firstCell = cellsArray[0];
    const tdCloseIdx = firstCell.indexOf('>');
    if (tdCloseIdx !== -1) {
      const iconHTML = `<span class="material-symbols-rounded" style="font-size:14px; color:#EF4444; margin-right:6px; vertical-align:middle;" title="Soft Deleted">block</span>`;
      cellsArray[0] = firstCell.substring(0, tdCloseIdx + 1) + iconHTML + firstCell.substring(tdCloseIdx + 1);
    }
  }
  const cells = cellsArray.join('');

  const searchTerms = [
    ...Object.values(row).map(v => String(v)),
    ...resolvedSearchVals
  ]
    .filter(v => v.length < 500)
    .join(' ')
    .toLowerCase();

  let statusClass = '';
  if (moduleKey !== 'request') {
    let statusVal = row.payment_status || row.invoice_status || row.account_status || row.status || null;
    if (statusVal) {
      const s = String(statusVal).toLowerCase();
      if (['active', 'approved', 'completed', 'open', 'paid', 'issued'].includes(s)) {
        statusClass = 'status-success';
      } else if (['inactive', 'cancelled', 'rejected', 'closed', 'void', 'resigned', 'failed', 'failured', 'không được sử dụng', 'hết hiệu lực'].includes(s)) {
        statusClass = 'status-failure';
      } else if (['pending', 'processing', 'draft', 'not started yet', 'pending confirmation', 'submitted for payment', 'ready for payment', 'pending payment', 'collection working'].includes(s)) {
        statusClass = 'status-warning';
      }
    }
  }

  const checkboxHTML = ['permissions', 'exception_rules', 'action_rules', 'contract', 'request', 'payment', 'invoice', 'my_request', 'my_approval', 'my_task', 'my_team', 'finance_logs'].includes(moduleKey) ? `
    <td style="width: 40px; text-align: center;" onclick="event.stopPropagation()">
      <input type="checkbox" class="row-bulk-checkbox" data-pk="${pkVal}" onchange="handleRowCheckboxChange('${moduleKey}')">
    </td>
  ` : '';

  // Hamburger quick-action menu for my_request / my_approval / my_task / my_team / contract / invoice / payment
  const hasQuickMenu = ['my_request', 'my_approval', 'my_task', 'my_team', 'contract', 'invoice', 'payment'].includes(moduleKey);
  const menuBtnHTML = hasQuickMenu ? `
    <td class="request-row-menu-cell" onclick="event.stopPropagation()">
      <button class="row-action-menu-btn" title="Quick actions"
        onclick="toggleRowActionMenu('${moduleKey}', '${pkVal}', this, event)">
        <span class="material-symbols-rounded" style="font-size:18px; pointer-events:none; color: #64748B;">more_vert</span>
      </button>
    </td>
  ` : '';

  const clickHash = `${moduleKey}/${pkVal}`;
  const isDeleted = !!row.deleted_at;
  return `
    <tr data-search="${searchTerms.replace(/"/g, '&quot;')}" class="${parentClass} item-row ${statusClass} ${isDeleted ? 'soft-deleted-row' : ''}" data-parent-id="${parentGroupId}" onclick="window.location.hash = '${clickHash}'" style="cursor:pointer">
      ${checkboxHTML}
      ${menuBtnHTML}
      ${mod.hasRowActions ? `
      <td data-label="" class="row-actions" style="width:70px; min-width:70px; max-width:70px; text-align:center; ${moduleKey === 'finance' ? 'position: sticky; left: 0; background: #ffffff; z-index: 8; border-right: 1px solid #E2E8F0;' : ''}" onclick="event.stopPropagation()">
        ${moduleKey === 'request_activity_log' ? `
          <button class="btn btn-sm" onclick="triggerRowRevert('${row.table_name}', '${row.request_id}', ${row.id})" style="background:#ea580c; color:white; border:none; padding:4px 8px; border-radius:4px; font-size:10px; font-weight:600; cursor:pointer;" title="Revert to this version">Revert</button>
        ` : ''}
      </td>` : ''}
      ${cells}
    </tr>
  `;
}

const debouncedFilterTable = debounce((moduleKey, query) => {
  const normalizedQuery = query.toLowerCase();
  currentSearch = normalizedQuery;
  if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
  moduleStates[moduleKey].search = normalizedQuery;
  moduleStates[moduleKey].page = 1;
  moduleStates[moduleKey].scrollTop = 0;

  if (isServerSearchModule(moduleKey)) {
    moduleStates[moduleKey].serverSearch = query.trim();
    savePersistedFilters(moduleKey);
    loadModule(moduleKey, false);
    return;
  }

  savePersistedFilters(moduleKey);
  applyAllFilters(moduleKey);
}, 400);

/* ============================================================
   Row Quick-Action Menu — toggle & populate dropdown
   ============================================================ */
window.__rowActionDropdown = null; // tracks the active dropdown element

function closeRowActionDropdown() {
  if (window.__rowActionDropdown) {
    window.__rowActionDropdown.remove();
    window.__rowActionDropdown = null;
  }
}

function findRowActionRecord(moduleKey, pkVal) {
  const mod = MODULES[moduleKey] || {};
  const pkKey = mod.pk || 'request_id';
  const sources = [
    currentData,
    dashboardData,
    selectCache[moduleKey],
    mod.writeTable ? selectCache[mod.writeTable] : null,
    ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey) ? selectCache.request : null
  ].filter(Array.isArray);

  for (const source of sources) {
    const record = source.find(r => String(r[pkKey] || r.request_id || r.id) === String(pkVal));
    if (record) return record;
  }

  if (currentRecord && String(currentRecord[pkKey] || currentRecord.request_id || currentRecord.id) === String(pkVal)) {
    return currentRecord;
  }

  return null;
}

async function ensureRowActionRecord(moduleKey, pkVal) {
  let record = findRowActionRecord(moduleKey, pkVal);
  if (!record) {
    try {
      record = await apiGet(getRecordEndpoint(moduleKey, pkVal));
    } catch (e) {
      console.warn('Unable to preload row action record:', e);
    }
  }

  if (record) {
    currentRecord = record;
    const mod = MODULES[moduleKey] || {};
    const pkKey = mod.pk || 'request_id';
    const upsertRecord = (cacheKey) => {
      if (!cacheKey) return;
      if (!selectCache[cacheKey]) selectCache[cacheKey] = [];
      const idx = selectCache[cacheKey].findIndex(r => String(r[pkKey] || r.request_id || r.id) === String(pkVal));
      if (idx >= 0) selectCache[cacheKey][idx] = record;
      else selectCache[cacheKey].push(record);
    };
    upsertRecord(moduleKey);
    if (mod.writeTable) upsertRecord(mod.writeTable);
    if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) upsertRecord('request');
  }

  return record;
}

window.executeRowAction = async function (actionId, moduleKey, pkVal) {
  closeRowActionDropdown();
  await ensureRowActionRecord(moduleKey, pkVal);
  window.__rowActionContext = { moduleKey, view: currentView };
  try {
    return await executeAction(actionId, moduleKey, pkVal);
  } finally {
    window.__rowActionContext = null;
  }
};

// Close when clicking outside
document.addEventListener('click', function (e) {
  if (window.__rowActionDropdown && !window.__rowActionDropdown.contains(e.target)) {
    closeRowActionDropdown();
  }
}, true);

window.toggleRowActionMenu = async function (moduleKey, pkVal, btn, event) {
  event.stopPropagation();

  // If the same button opened this dropdown, close it (toggle)
  if (window.__rowActionDropdown && window.__rowActionDropdown.dataset.pk === pkVal) {
    closeRowActionDropdown();
    return;
  }

  // Close any previously opened dropdown
  closeRowActionDropdown();

  // Create dropdown shell with a loading indicator
  const dropdown = document.createElement('div');
  dropdown.className = 'row-action-dropdown';
  dropdown.dataset.pk = pkVal;
  dropdown.innerHTML = `
    <div class="row-action-dropdown-loading">
      <span class="material-symbols-rounded" style="font-size:14px; animation:spin 0.8s linear infinite;">sync</span>
      <span>Loading…</span>
    </div>
  `;
  document.body.appendChild(dropdown);
  window.__rowActionDropdown = dropdown;

  // Position the dropdown below/above the button
  const btnRect = btn.getBoundingClientRect();
  const dropW = 180;
  let left = btnRect.left;
  let top = btnRect.bottom + 4;
  // Flip up if too close to bottom
  if (top + 200 > window.innerHeight) {
    top = btnRect.top - 4;
    dropdown.style.transform = 'translateY(-100%)';
    dropdown.style.animation = 'none'; // skip animation when flipped
  }
  if (left + dropW > window.innerWidth) left = window.innerWidth - dropW - 8;
  dropdown.style.left = left + 'px';
  dropdown.style.top = top + 'px';

  btn.classList.add('is-loading');

  try {
    // Resolve the view param (same logic as detail view)
    const viewParam = moduleKey; // my_request, my_approval, my_task, my_team
    const isReq = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey);
    const resolvedTable = isReq ? 'request' : moduleKey;

    // Determine edit / delete permission
    const mod = MODULES[moduleKey];
    const pkKey = mod ? mod.pk : 'request_id';
    // Find the record from currentData (fast, no extra fetch)
    const record = findRowActionRecord(moduleKey, pkVal);
    const canEdit = record && !record.deleted_at && canUserEditRecord(moduleKey, record) && isActionAllowed(viewParam, 'edit');
    const canDelete = record && !record.deleted_at && canUserDeleteRecord(moduleKey, record) && isActionAllowed(viewParam, 'delete');

    // Fetch dynamic workflow actions
    let dynamicActions = [];
    try {
      dynamicActions = await apiGet(`/actions/${resolvedTable}/${pkVal}?view=${viewParam}`);
    } catch (e) { /* ignore */ }

    // Build dropdown content
    const allItems = [];

    if (canEdit) {
      allItems.push(`
        <button class="row-action-dropdown-item is-edit" onclick="closeRowActionDropdown(); openEditModal('${moduleKey}', '${pkVal}')">
          <span class="material-symbols-rounded" style="font-size:15px;">edit</span>
          <span>${(typeof t === 'function') ? t('detail.edit', 'Edit') : 'Edit'}</span>
        </button>
      `);
    }

    const duplicateRestrictedViews = ['my_request', 'my_approval', 'my_task', 'my_team'];
    let canDuplicate = false;
    if (!duplicateRestrictedViews.includes(moduleKey) && currentView === 'detail' && typeof currentModule !== 'undefined' && currentModule) {
      canDuplicate = isChildTableActionAllowed(moduleKey, 'add', currentModule);
    } else if (!duplicateRestrictedViews.includes(moduleKey)) {
      canDuplicate = isActionAllowed(moduleKey, 'add');
    }

    if (canDuplicate) {
      allItems.push(`
        <button class="row-action-dropdown-item" onclick="closeRowActionDropdown(); duplicateRecord('${moduleKey}', '${pkVal}')">
          <span class="material-symbols-rounded" style="font-size:15px;">content_copy</span>
          <span>${(typeof t === 'function') ? t('detail.duplicate', 'Duplicate') : 'Duplicate'}</span>
        </button>
      `);
    }



    if (Array.isArray(dynamicActions)) {
      dynamicActions.forEach(act => {
        const actionId = act.action_id || act.id;
        const label = (typeof t === 'function') ? t('action.' + actionId, act.label || act.display_name || act.name) : (act.label || act.display_name || act.name);
        const color = (act.color || '').toLowerCase();
        let itemClass = 'row-action-dropdown-item';
        if (color.includes('red')) itemClass += ' is-danger';
        else if (color.includes('green')) itemClass += ' is-success';
        else if (actionId === 'withdraw' || actionId === 'withdraw_request') itemClass += ' is-withdraw';

        const iconHTML = act.icon && act.icon.startsWith('<svg')
          ? `<span style="width:15px;height:15px;display:inline-flex;">${act.icon}</span>`
          : `<span class="material-symbols-rounded" style="font-size:15px;">${act.icon || 'play_circle'}</span>`;

        allItems.push(`
          <button class="${itemClass}" onclick="executeRowAction('${actionId}', '${moduleKey}', '${pkVal}')">
            ${iconHTML}
            <span>${label}</span>
          </button>
        `);
      });
    }

    if (canDelete) {
      if (moduleKey === 'payment' && record && record.contract_id) {
        // Hide delete actions for auto-allocated payments
      } else {
        const displayName = record ? (mod && mod.displayName ? mod.displayName(record) : pkVal) : pkVal;
        allItems.push(`
          <button class="row-action-dropdown-item is-danger" onclick="closeRowActionDropdown(); confirmDelete('${moduleKey}', '${pkVal}', '${String(displayName).replace(/'/g, "\\'")}')">
            <span class="material-symbols-rounded" style="font-size:15px;">delete</span>
            <span>Delete</span>
          </button>
        `);
        const isSuperAdmin = authUser && authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN';
        if (isSuperAdmin) {
          allItems.push(`
            <button class="row-action-dropdown-item is-danger" style="background:#FFF5F5; border-top:1px solid #FFEBEB;" onclick="closeRowActionDropdown(); confirmHardDelete('${moduleKey}', '${pkVal}', '${String(displayName).replace(/'/g, "\\'")}')">
              <span class="material-symbols-rounded" style="font-size:15px; color:#EF4444;">delete_forever</span>
              <span style="color:#EF4444; font-weight:600;">Hard Delete</span>
            </button>
          `);
        }
      }
    }

    if (allItems.length === 0) {
      dropdown.innerHTML = `<div class="row-action-dropdown-empty">No actions available</div>`;
    } else {
      dropdown.innerHTML = allItems.join('');
    }
  } catch (err) {
    dropdown.innerHTML = `<div class="row-action-dropdown-empty" style="color:#EF4444;">Failed to load</div>`;
  } finally {
    btn.classList.remove('is-loading');
  }
};

window.closeRowActionDropdown = closeRowActionDropdown;

function filterTable(moduleKey, query) {
  debouncedFilterTable(moduleKey, query);
}

window.triggerGlobalSearch = function (moduleKey, query) {
  if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
  moduleStates[moduleKey].serverSearch = query.trim();
  moduleStates[moduleKey].page = 1;
  savePersistedFilters(moduleKey);
  loadModule(moduleKey, false);
};

const activeColumnFilters = {};

window.filterTableByColumn = function (moduleKey, colKey, val) {
  if (!activeColumnFilters[moduleKey]) activeColumnFilters[moduleKey] = {};
  activeColumnFilters[moduleKey][colKey] = val.toLowerCase();
  applyAllFilters(moduleKey);
};

function applyAllFilters(moduleKey) {
  const tbody = document.getElementById(`tbody-${moduleKey}`);
  const countEl = document.getElementById(`count-${moduleKey}`);
  if (!tbody) return;

  const serverFilteredModules = ['employee', 'employee_active', 'payment', 'invoice', 'request', 'service', 'asset', 'mtr', 'account', 'request_activity_log', 'finance', 'contract', 'action_rules'];
  const mod = MODULES[moduleKey];
  const colFilters = activeColumnFilters[moduleKey] || {};
  const dropdownFilters = activeDropdownFilters[moduleKey] || {};
  const search = (moduleStates[moduleKey]?.search || '').toLowerCase();

  // 1. Array Filtering
  let filteredData = [];
  if (!search && Object.keys(colFilters).length === 0 && Object.keys(dropdownFilters).length === 0) {
    filteredData = currentData;
  } else {
    const visibleCols = mod.columns.filter(c => !c.hidden);
    for (const row of currentData) {
      // Global Search
      let matchesGlobal = true;
      if (search) {
        let rowText = '';
        for (const k in row) {
          rowText += ' ' + String(row[k] || '');
          const resolved = resolveLookupValue(moduleKey, k, row[k]);
          if (resolved && resolved !== row[k]) {
            rowText += ' ' + String(resolved);
          }
        }
        matchesGlobal = rowText.toLowerCase().includes(search);
      }
      if (!matchesGlobal) continue;

      // Column Filters
      let matchesColumn = true;
      if (Object.keys(colFilters).length > 0) {
        for (const [key, filterVal] of Object.entries(colFilters)) {
          if (!filterVal) continue;
          let val = row[key];
          val = resolveLookupValue(moduleKey, key, val);
          if (!String(val || '').toLowerCase().includes(filterVal)) {
            matchesColumn = false; break;
          }
        }
      }
      if (!matchesColumn) continue;

      // Dropdown Filters
      let matchesDropdown = true;
      if (!serverFilteredModules.includes(moduleKey) && Object.keys(dropdownFilters).length > 0) {
        const checkFilterMatch = (filterVal, rowVal, key, row) => {
          if (filterVal instanceof Set) {
            if (filterVal.size === 0) return true;
            let hasMatch = filterVal.has(String(rowVal));
            if (!hasMatch && row && (key === 'my_company' || key === 'company_id' || key === 'company_entity')) {
              const rawId = String(row.my_company || row.company_id || row.company_entity || '');
              if (rawId && filterVal.has(rawId)) hasMatch = true;
            }
            return hasMatch;
          }
          if (!filterVal) return true;
          let hasMatch = String(rowVal) === String(filterVal);
          if (!hasMatch && row && (key === 'my_company' || key === 'company_id' || key === 'company_entity')) {
            const rawId = String(row.my_company || row.company_id || row.company_entity || '');
            if (rawId && String(rawId) === String(filterVal)) hasMatch = true;
          }
          return hasMatch;
        };

        for (const [key, filterVal] of Object.entries(dropdownFilters)) {
          if (!filterVal) continue;
          if (moduleKey === 'employee' || moduleKey === 'employee_active') {
            if (key === 'my_company' && !checkFilterMatch(filterVal, row.company_shortname, key, row)) { matchesDropdown = false; break; }
            if (key === 'department_name' && !checkFilterMatch(filterVal, row.department_name, key, row)) { matchesDropdown = false; break; }
            if (key === 'status' && !checkFilterMatch(filterVal, row.status, key, row)) { matchesDropdown = false; break; }
          } else if (moduleKey === 'payment') {
            if (key === 'my_company' && !checkFilterMatch(filterVal, resolveCompanyForRecord(row), key, row)) { matchesDropdown = false; break; }
            if (key === 'payment_type' && !checkFilterMatch(filterVal, row.payment_type, key, row)) { matchesDropdown = false; break; }
            if (key === 'payment_status' && !checkFilterMatch(filterVal, row.payment_status, key, row)) { matchesDropdown = false; break; }

          } else if (['my_request', 'my_approval', 'my_task', 'my_team', 'request'].includes(moduleKey)) {
            if (key === 'policy_name') {
              const val = row.policy_name || resolveLookupValue(moduleKey, 'request_type', row.request_type) || 'N/A';
              if (!checkFilterMatch(filterVal, val, key, row)) { matchesDropdown = false; break; }
            }
            if (key === 'status') {
              const val = (moduleKey === 'my_task') ? (row.process_status || 'N/A') : (row.sr_status || 'N/A');
              if (!checkFilterMatch(filterVal, val, key, row)) { matchesDropdown = false; break; }
            }
          } else if (moduleKey === 'operation_program') {
            if (key === 'my_company') {
              if (!checkFilterMatch(filterVal, resolveCompanyForRecord(row), key, row)) { matchesDropdown = false; break; }
            } else if (key === 'payment_type') {
              if (filterVal instanceof Set && filterVal.size > 0) {
                let rowTypes = [];
                if (typeof row.payment_type === 'string') {
                  rowTypes = row.payment_type.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
                }
                const hasOverlap = rowTypes.some(t => filterVal.has(t));
                if (!hasOverlap) { matchesDropdown = false; break; }
              }
            }
          } else {
            if (key === 'my_company') {
              if (!checkFilterMatch(filterVal, resolveCompanyForRecord(row), key, row)) { matchesDropdown = false; break; }
            } else {
              let val = row[key];
              val = resolveLookupValue(moduleKey, key, val) || 'N/A';
              if (!checkFilterMatch(filterVal, val, key, row)) { matchesDropdown = false; break; }
            }
          }
        }
      }
      if (!matchesDropdown) continue;

      filteredData.push(row);
    }
  }

  // --- ADDED --- Group Opportunity policies in Table View
  if (moduleKey === 'policy') {
    const opps = [];
    const others = [];
    filteredData.forEach(r => {
      if ((r.policy_name || '').toUpperCase().startsWith('OPPORTUNITY') && String(r.policy_id) !== 'VIRTUAL_OPPORTUNITY') {
        opps.push(r);
      } else {
        others.push(r);
      }
    });
    if (opps.length > 0) {
      const masterOpp = {
        policy_id: 'VIRTUAL_OPPORTUNITY',
        policy_name: 'Opportunity',
        description: 'Group of all Opportunity policies (' + opps.length + ' records)',
        policy_type: opps[0].policy_type || 'OPPORTUNITY',
        policy_lead: '',
        sr_owner: '',
        _is_virtual: true
      };
      filteredData = [...others, masterOpp];
    }
  }
  // -------------

  // If the dataset is fully loaded (Global Fetch), use local pagination
  // If the dataset is fully loaded (Global Fetch), use local pagination
  // We disabled global fetch for 'employee', 'employee_active', 'payment', 'request' because they now use Server-Side Filtering
  const isGlobalFetch = !serverFilteredModules.includes(moduleKey) && Object.keys(dropdownFilters).length > 0;

  // 2. Client-Side Pagination & Rendering
  // Force limit to 50 for UI rendering if it's a global fetch, otherwise use backend limit
  const limit = isGlobalFetch ? 50 : (currentTableLimit || 50);
  let page = moduleStates[moduleKey].page || 1;

  let paginatedData = filteredData;
  let totalPages = 1;
  let renderPage = page;

  if (isGlobalFetch) {
    totalPages = Math.ceil(filteredData.length / limit) || 1;
    renderPage = page > totalPages ? totalPages : page;
    paginatedData = filteredData.slice((renderPage - 1) * limit, renderPage * limit);
  }

  tbody.innerHTML = buildTableRows(moduleKey, paginatedData);

  if (countEl) countEl.textContent = `${currentTableTotal || filteredData.length} ${t('table.records', 'records')}`;

  const pagInfoEl = document.querySelector(`#view-${moduleKey} .pagination-info`);
  const pagControlsEl = document.querySelector(`#view-${moduleKey} .pagination-controls`);

  if (isGlobalFetch && currentData.length > limit) {
    const startRecord = (renderPage - 1) * limit + 1;
    const endRecord = Math.min(renderPage * limit, filteredData.length);

    if (pagInfoEl) {
      pagInfoEl.innerHTML = `Showing <strong style="color: #111827;">${startRecord}-${endRecord}</strong> of <strong style="color: #111827;">${filteredData.length}</strong> records`;
      pagInfoEl.style.fontSize = '13px';
      pagInfoEl.style.fontWeight = '500';
      pagInfoEl.style.color = '#6B7280';
      pagInfoEl.style.fontFamily = "'Inter', sans-serif";
    }
    if (pagControlsEl) {
      const pageButtonsHTML = Array.from({ length: totalPages }).map((_, i) => {
        const pageNum = i + 1;
        const isActive = pageNum === renderPage;
        if (totalPages > 5 && pageNum !== 1 && pageNum !== totalPages && Math.abs(pageNum - renderPage) > 1) {
          if (pageNum === 2 || pageNum === totalPages - 1) {
            return `<span style="color: #9CA3AF; padding: 0 4px;">...</span>`;
          }
          return '';
        }
        return `
             <button class="btn" onclick="changePage('${moduleKey}', ${pageNum})" style="height: 36px !important; width: 36px !important; padding: 0 !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; font-size: 13px !important; border: 1px solid ${isActive ? '#FF6A00' : '#E5E7EB'} !important; border-radius: 6px !important; background: ${isActive ? '#FFF1E8' : '#FFFFFF'} !important; color: ${isActive ? '#FF6A00' : '#374151'} !important; font-weight: ${isActive ? '600' : '500'} !important; cursor: pointer; transition: all 0.2s ease;">${pageNum}</button>
           `;
      }).join('');

      pagControlsEl.innerHTML = `
           <button class="btn" onclick="changePage('${moduleKey}', ${renderPage - 1})" ${renderPage <= 1 ? 'disabled' : ''} style="height: 36px !important; padding: 6px 12px !important; font-size: 13px !important; border: 1px solid #E5E7EB !important; border-radius: 6px !important; background: #FFFFFF !important; color: #374151 !important; font-weight: 500 !important; cursor: pointer; transition: all 0.2s ease;">${t('table.prev', 'Prev')}</button>
           ${pageButtonsHTML}
           <button class="btn" onclick="changePage('${moduleKey}', ${renderPage + 1})" ${renderPage >= totalPages ? 'disabled' : ''} style="height: 36px !important; padding: 6px 12px !important; font-size: 13px !important; border: 1px solid #E5E7EB !important; border-radius: 6px !important; background: #FFFFFF !important; color: #374151 !important; font-weight: 500 !important; cursor: pointer; transition: all 0.2s ease;">${t('table.next', 'Next')}</button>
         `;
      pagControlsEl.style.display = 'flex';
      pagControlsEl.style.alignItems = 'center';
      pagControlsEl.style.height = '48px';
      pagControlsEl.style.gap = '8px';
    }
  } else if (!serverFilteredModules.includes(moduleKey) && Object.keys(dropdownFilters).length > 0) {
    if (pagInfoEl) pagInfoEl.innerHTML = `Filtered <strong>${filteredData.length}</strong> of <strong>${currentData.length}</strong> records`;
    if (pagControlsEl) pagControlsEl.style.display = 'none';
  } else {
    if (pagControlsEl) pagControlsEl.style.display = 'flex';
  }

  // 3. Faceted Search: Update Status Cards dynamically
  const tempSummary = currentTableSummary;
  if (isGlobalFetch) currentTableSummary = null; // force recalculation based on filteredData ONLY for client-side filtering
  const newCardsHTML = buildTableStatusCards(moduleKey, filteredData);
  if (isGlobalFetch) currentTableSummary = tempSummary;

  updateGlobalStatusCards(newCardsHTML);
  const cardsContainer = document.querySelector(`#view-${moduleKey} .dv-status-cards-outer`);
  if (cardsContainer) {
    cardsContainer.innerHTML = newCardsHTML;
  }

  // 4. Faceted Search: Update Dropdown Filter counts dynamically
  const isClientSide = !serverFilteredModules.includes(moduleKey);
  if (isGlobalFetch || isClientSide) {
    const filterInputs = document.querySelectorAll(`#view-${moduleKey} .dv-filter-option input`);
    if (filterInputs.length > 0) {
      const baseCountSource = (isClientSide && originalClientData[moduleKey]) ? originalClientData[moduleKey] : currentData;
      const countsByFilterKey = {};
      const filterKeys = [...new Set(Array.from(filterInputs).map(input => input.dataset.filterKey).filter(Boolean))];

      filterKeys.forEach(filterKey => {
        const counts = {};
        baseCountSource.forEach(row => {
          if (!rowMatchesTableFilters(moduleKey, row, { search, colFilters, dropdownFilters, excludeFilterKey: filterKey })) return;
          const val = String(getTableDropdownValue(moduleKey, row, filterKey));
          counts[val] = (counts[val] || 0) + 1;
        });
        countsByFilterKey[filterKey] = counts;
      });

      filterInputs.forEach(input => {
        const key = input.dataset.filterKey;
        const val = input.dataset.filterValue;
        const newCount = countsByFilterKey[key]?.[String(val)] || 0;
        const countEl = input.parentElement.querySelector('.dv-filter-count');
        if (countEl) countEl.textContent = formatNumber(newCount);
      });
    }
  }
}

function attachTableSearch(moduleKey) {
  // nothing extra needed, handled inline
}

// ============================================================
// DETAIL VIEW
// ============================================================
async function openDetailView(moduleKey, pkVal) {
  // Save scroll position
  const viewEl = document.getElementById(`view-${moduleKey}`);
  if (viewEl) {
    const container = viewEl.querySelector('.table-wrapper');
    if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
    if (container) {
      moduleStates[moduleKey].scrollTop = container.scrollTop;
    }
  }

  // Navigation trigger -> Update Hash
  window.location.hash = `${moduleKey}/${pkVal}`;
}

async function openDetailInternal(moduleKey, pkVal, force = false, silent = false, skipFetch = false) {
  updateGlobalStatusCards('');
  const mod = MODULES[moduleKey];
  const content = document.getElementById('content');

  // Nhớ tab hiện tại trước khi vẽ lại để tránh mất tab đang mở (tránh giật lag và chuyển về tab mặc định)
  const activeTabBtn = content.querySelector('.detail-tab.active');
  const activeChildKey = activeTabBtn ? activeTabBtn.id.replace('tab-btn-', '') : null;

  const activeLeftTabBtn = content.querySelector('.detail-left-tab-btn.active');
  const activeLeftTabId = activeLeftTabBtn ? activeLeftTabBtn.getAttribute('data-tab-id') : null;

  // If we are already looking at this record, don't re-render everything unless forced
  if (!force && currentModule === moduleKey && currentView === 'detail' && currentRecord && String(currentRecord[mod.pk]) === String(pkVal)) {
    return;
  }

  currentModule = moduleKey;
  currentView = 'detail';

  if (!silent && !skipFetch) {
    content.innerHTML = `<div class="loading"><div class="spinner"></div> ${t('detail.loading', 'Loading details...')}</div>`;
  }

  // Update topbar so it doesn't show previous module's title
  const meta = getModuleMeta(moduleKey);
  const topbarTitle = document.getElementById('topbar-title');
  if (topbarTitle) topbarTitle.innerHTML = meta.title || mod.label || moduleKey;
  const topbarSubtitle = document.getElementById('topbar-subtitle');
  if (topbarSubtitle) topbarSubtitle.textContent = meta.subtitle || '';

  try {
    let record = currentRecord;

    if (!skipFetch && moduleKey === 'policy' && pkVal === 'VIRTUAL_OPPORTUNITY') {
      record = {
        policy_id: 'VIRTUAL_OPPORTUNITY',
        policy_name: 'Opportunity',
        description: 'Group of all Opportunity policies',
        policy_type: 'OPPORTUNITY',
        _is_virtual: true
      };
      currentRecord = record;
      skipFetch = true;
    }

    if (!skipFetch) {
      // For permissions endpoint, the id is a number
      const endpointPath = getRecordEndpoint(moduleKey, pkVal);

      record = await apiGet(endpointPath);
      if (!record || (record.error && record.status === 404)) {
        throw new Error('Record not found');
      }
      currentRecord = record;

      if (!selectCache[moduleKey]) selectCache[moduleKey] = [];
      const cachedRecordIndex = selectCache[moduleKey].findIndex(r => String(r[mod.pk]) === String(pkVal));
      if (cachedRecordIndex > -1) {
        selectCache[moduleKey][cachedRecordIndex] = record;
      } else {
        selectCache[moduleKey].push(record);
      }

      // Update current table data cache if it exists
      if (typeof currentData !== 'undefined' && currentData.length > 0) {
        const cIdx = currentData.findIndex(r => String(r[mod.pk]) === String(pkVal));
        if (cIdx > -1) currentData[cIdx] = record;
      }

      // Update dashboard cache if it exists
      if (typeof dashboardData !== 'undefined' && dashboardData.length > 0) {
        const dIdx = dashboardData.findIndex(r => String(r[mod.pk]) === String(pkVal));
        if (dIdx > -1) dashboardData[dIdx] = record;
      }

      // Non-blocking prefetch for lookups: Do not delay the UI!
      prefetchLookups(moduleKey, [record]).then(() => {
        // Silently re-render the detail view to resolve lookups
        const scrollEl = content.querySelector('.detail-scroll');
        const st = scrollEl ? scrollEl.scrollTop : 0;

        // Preserve active tab state and tab button badges to prevent race condition
        const activeTabBtn = content.querySelector('.detail-tab.active');
        const activeChildKey = activeTabBtn ? activeTabBtn.id.replace('tab-btn-', '') : null;

        // Preserve active detail-left tab state
        const activeLeftTabBtn = content.querySelector('.detail-left-tab-btn.active');
        const activeLeftTabId = activeLeftTabBtn ? activeLeftTabBtn.getAttribute('data-tab-id') : null;

        const tabBtnHTMLs = {};
        const childHTMLs = {};
        const childSumHTMLs = {};
        let baseChildren = (moduleKey === 'policy' && pkVal === 'VIRTUAL_OPPORTUNITY') ? ['opportunity_list', 'request'] : (mod.children || []);
        if (record && (record.log !== undefined || record.logs !== undefined) && !baseChildren.includes('logs')) {
          baseChildren = [...baseChildren, 'logs'];
        }
        const childModules = getAllowedDetailChildModules(
          moduleKey,
          record,
          baseChildren
        );

        if (!force) {
          childModules.forEach(ck => {
            const c = content.querySelector(`#child-table-container-${ck}`);
            if (c) childHTMLs[ck] = c.innerHTML;

            const btn = content.querySelector(`#tab-btn-${ck}`);
            if (btn) tabBtnHTMLs[ck] = btn.innerHTML;

            const sumSpan = content.querySelector(`#child-sum-${ck}`);
            if (sumSpan) childSumHTMLs[ck] = sumSpan.innerHTML;

            const sInput = content.querySelector(`#child-search-${ck}`);
            if (sInput) {
              window.childSearchValues = window.childSearchValues || {};
              window.childSearchValues[ck] = sInput.value;
            }
          });
        }

        content.innerHTML = buildDetailViewHTML(moduleKey, record);
        if (moduleKey === 'cms_tenant_info') {
          loadTenantStatusStats();
        }
        if (moduleKey === 'target_table') {
          window.loadTargetTableActualRecords(record);
        }

        // Restore tab buttons innerHTML/badges and active state
        if (!force) {
          childModules.forEach(ck => {
            const btn = content.querySelector(`#tab-btn-${ck}`);
            if (btn && tabBtnHTMLs[ck]) {
              btn.innerHTML = tabBtnHTMLs[ck];
            }

            const sumSpan = content.querySelector(`#child-sum-${ck}`);
            if (sumSpan && childSumHTMLs[ck]) {
              sumSpan.innerHTML = childSumHTMLs[ck];
            }

            const sInput = content.querySelector(`#child-search-${ck}`);
            if (sInput && window.childSearchValues && window.childSearchValues[ck] !== undefined) {
              sInput.value = window.childSearchValues[ck];
            }
          });
        }

        if (activeChildKey) {
          const tabs = content.querySelectorAll('.detail-tab');
          tabs.forEach(t => t.classList.remove('active'));
          const activeTab = content.querySelector(`#tab-btn-${activeChildKey}`);
          if (activeTab) activeTab.classList.add('active');

          const panes = content.querySelectorAll('.tab-pane');
          panes.forEach(p => p.style.display = 'none');
          const activePane = content.querySelector(`#tab-pane-${activeChildKey}`);
          if (activePane) activePane.style.display = 'flex';
        }

        if (activeLeftTabId) {
          const leftTabs = content.querySelectorAll('.detail-left-tab-btn');
          leftTabs.forEach(t => t.classList.remove('active'));
          const activeLeftTab = content.querySelector(`.detail-left-tab-btn[data-tab-id="${activeLeftTabId}"]`);
          if (activeLeftTab) activeLeftTab.classList.add('active');

          const leftPanes = content.querySelectorAll('.detail-left-tab-pane');
          leftPanes.forEach(p => p.classList.remove('active'));
          const activeLeftPane = content.querySelector(`#${activeLeftTabId}`);
          if (activeLeftPane) activeLeftPane.classList.add('active');
        }

        // Restore child tables
        childModules.forEach(ck => {
          const c = content.querySelector(`#child-table-container-${ck}`);
          if (c) {
            if (!force && childHTMLs[ck] && !childHTMLs[ck].includes('Loading') && !childHTMLs[ck].includes('loading')) {
              c.innerHTML = childHTMLs[ck];
            } else {
              loadChildTable(ck, moduleKey, pkVal);
            }
          }
        });

        // Re-load inline finance summary if present
        const inlineSummary = content.querySelector('#inline-finance-summary');
        if (inlineSummary) {
          loadFinanceSummary(moduleKey, pkVal, inlineSummary);
        }

        const newScrollEl = content.querySelector('.detail-scroll');
        if (newScrollEl && st) newScrollEl.scrollTop = st;

        let resolvedRecord = { ...record };
        if (mod.columns) mod.columns.forEach(c => resolvedRecord[c.key] = resolveLookupValue(moduleKey, c.key, record[c.key]));
        if (mod.fields) mod.fields.forEach(c => { if (c.key) resolvedRecord[c.key] = resolveLookupValue(moduleKey, c.key, record[c.key]); });
        const displayTitle = mod.displayName ? mod.displayName(resolvedRecord) : pkVal;

        // Update Tab Bar title
        if (content.dataset) {
          updatePaneMeta(displayTitle);
        }

        // Re-attach actions after re-render
        const actionsContainer = content.querySelector('#detail-actions-container');
        if (actionsContainer && window.__currentActionsHTML) {
          actionsContainer.innerHTML = window.__currentActionsHTML;
        }
      });
    }

    // Initial instant render
    const scrollEl = document.querySelector('.detail-scroll');
    const scrollTop = scrollEl ? scrollEl.scrollTop : 0;
    content.innerHTML = buildDetailViewHTML(moduleKey, record);
    if (moduleKey === 'cms_tenant_info') {
      loadTenantStatusStats();
    }
    if (document.querySelector('.detail-scroll') && scrollTop) {
      document.querySelector('.detail-scroll').scrollTop = scrollTop;
    }

    // Restore tab buttons active state and pane visibility in Phase 1
    if (activeChildKey) {
      const tabs = content.querySelectorAll('.detail-tab');
      tabs.forEach(t => t.classList.remove('active'));
      const activeTab = content.querySelector(`#tab-btn-${activeChildKey}`);
      if (activeTab) activeTab.classList.add('active');

      const panes = content.querySelectorAll('.tab-pane');
      panes.forEach(p => p.style.display = 'none');
      const activePane = content.querySelector(`#tab-pane-${activeChildKey}`);
      if (activePane) activePane.style.display = 'flex';
    }

    if (activeLeftTabId) {
      const leftTabs = content.querySelectorAll('.detail-left-tab-btn');
      leftTabs.forEach(t => t.classList.remove('active'));
      const activeLeftTab = content.querySelector(`.detail-left-tab-btn[data-tab-id="${activeLeftTabId}"]`);
      if (activeLeftTab) activeLeftTab.classList.add('active');

      const leftPanes = content.querySelectorAll('.detail-left-tab-pane');
      leftPanes.forEach(p => p.classList.remove('active'));
      const activeLeftPane = content.querySelector(`#${activeLeftTabId}`);
      if (activeLeftPane) activeLeftPane.classList.add('active');
    }

    // Update Tab Title with actual record display name
    let initialResolvedRecord = { ...record };
    if (mod.columns) mod.columns.forEach(c => initialResolvedRecord[c.key] = resolveLookupValue(moduleKey, c.key, record[c.key]));
    if (mod.fields) mod.fields.forEach(c => { if (c.key) initialResolvedRecord[c.key] = resolveLookupValue(moduleKey, c.key, record[c.key]); });
    const initialDisplayTitle = mod.displayName ? mod.displayName(initialResolvedRecord) : pkVal;
    updatePaneMeta(initialDisplayTitle);

    // Fetch and render Dynamic Actions asynchronously
    window.__currentActionsHTML = '';
    if (pkVal === 'VIRTUAL_OPPORTUNITY') {
      const actionsContainer = content.querySelector('#detail-actions-container');
      if (actionsContainer) {
        window.__currentActionsHTML = '';
        actionsContainer.innerHTML = '';
      }
    } else {
      let viewParam = moduleKey;
      const hashPartsForView = window.location.hash.replace('#', '').split('/');
      const prefixForView = hashPartsForView[0];
      if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(prefixForView)) {
        viewParam = prefixForView;
      }
      const resolvedTableForActions = (mod && mod.writeTable) ? mod.writeTable : (['my_request', 'my_approval', 'my_task', 'my_team'].includes(viewParam) ? 'request' : moduleKey);
      apiGet(`/actions/${resolvedTableForActions}/${pkVal}?view=${viewParam}`).then(actions => {
        const actionsContainer = content.querySelector('#detail-actions-container');
        if (actionsContainer) {
          let actHTML = '';
          if (actions.length === 0) {
            actHTML = '';
          } else {
            actHTML = actions.map(act => {
              let btnClass = 'btn btn-custom-action';
              const actionColor = (act.color || '').toLowerCase();
              if (actionColor.includes('red')) {
                btnClass += ' btn-custom-action-danger';
              } else if (actionColor.includes('green')) {
                btnClass += ' btn-custom-action-success';
              }
              const actionIdKey = act.action_id || act.id;
              if (actionIdKey && actionIdKey.startsWith('withdraw')) {
                btnClass += ' btn-custom-action-withdraw';
              }
              const translatedLabel = (typeof t === 'function') ? t('action.' + actionIdKey, act.label || act.display_name || act.name) : (act.label || act.display_name || act.name);
              return `
              <button class="${btnClass}" onclick="executeAction('${actionIdKey}', '${moduleKey}', '${pkVal}')">
                ${act.icon && act.icon.startsWith('<svg') ? act.icon : `<span class="material-symbols-rounded">${act.icon || 'play_circle'}</span>`}
                <span>${translatedLabel}</span>
              </button>
            `;
            }).join('');
          }
          window.__currentActionsHTML = actHTML;
          actionsContainer.innerHTML = actHTML;
        }
      }).catch(err => {
        const actionsContainer = content.querySelector('#detail-actions-container');
        if (actionsContainer) {
          actionsContainer.innerHTML = `<div style="color:var(--accent-red); font-size:11px;">Failed to load actions.</div>`;
        }
      });
    } // End of else block for VIRTUAL_OPPORTUNITY

    if (!silent) {
      const el = document.getElementById(`detail-view-${moduleKey}`);
      if (el) {
        requestAnimationFrame(() => {
          el.style.transform = 'translateX(0)';
        });
      }
    }

    // Asynchronously load child records into the designated container divs
    let baseChildren = (moduleKey === 'policy' && pkVal === 'VIRTUAL_OPPORTUNITY') ? ['opportunity_list', 'request'] : (mod.children || []);
    if (record && (record.log !== undefined || record.logs !== undefined) && !baseChildren.includes('logs')) {
      baseChildren = [...baseChildren, 'logs'];
    }
    const childModules = getAllowedDetailChildModules(
      moduleKey,
      record,
      baseChildren
    );
    if (childModules.length > 0) {
      for (const childKey of childModules) {
        loadChildTable(childKey, moduleKey, pkVal);
      }
    }
    // Auto-load inline Finance summary for request modules
    const isRequestModule = ['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey);
    const inlineSummary = content.querySelector('#inline-finance-summary');
    if (isRequestModule && inlineSummary) {
      loadFinanceSummary(moduleKey, pkVal, inlineSummary);
    }
  } catch (err) {
    if (!silent) {
      if (isAccessDeniedError(err)) {
        redirectToAccessDenied();
        return;
      }

      showToast(err.message, 'error');
      // If record not found, go back to table after a short delay
      setTimeout(() => {
        goBack(moduleKey);
      }, 1500);
    } else {
      console.warn("Failed silent sync of detail view:", err);
    }
  }
}

function showCustomPrompt(title, label, defaultValue = '', placeholder = '', fieldConfig = null) {
  return new Promise(async (resolve) => {
    const modal = document.getElementById('action-prompt-modal');
    document.getElementById('action-prompt-title').textContent = title;
    document.getElementById('action-prompt-label').textContent = label;

    const container = document.getElementById('action-prompt-input-container');
    container.innerHTML = ''; // Clear container

    let clickOutsideHandler = null;
    let inputEl;
    if (fieldConfig && fieldConfig.type === 'multiselect') {
      let options = fieldConfig.options || [];
      const valKey = fieldConfig.optionValue || 'id';
      const labelKey = fieldConfig.optionLabel || 'name';

      let currentSelection = [];
      if (defaultValue) {
        currentSelection = defaultValue.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
      }

      let html = `
        <div class="searchable-multiselect-container" style="position: relative; width: 100%;">
          <div class="multiselect-trigger" style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 44px; padding: 6px 12px; cursor: pointer; background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; box-sizing: border-box;">
            <div class="selected-pills" style="display: flex; flex-wrap: wrap; gap: 6px;"></div>
            <input type="text" class="multiselect-search-input" placeholder="Search and select..." style="border: none; outline: none; background: transparent; flex: 1; min-width: 120px; font-size: 13px; padding: 0; margin: 0; height: 28px; color: #111827; font-family: inherit;" autocomplete="off" />
            <span class="material-symbols-rounded" style="color: #6B7280; margin-left: auto; font-size: 20px; pointer-events: none;">arrow_drop_down</span>
          </div>
          <div class="multiselect-dropdown-list" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: #ffffff; border: 1px solid #c1c5cb; border-radius: 8px; margin-top: 4px; max-height: 200px; overflow-y: auto; z-index: 9999; box-shadow: 0 10px 25px -3px rgba(0, 0, 0, 0.15); box-sizing: border-box; text-align: left;">
          </div>
        </div>
      `;
      container.innerHTML = html;

      const trigger = container.querySelector('.multiselect-trigger');
      const searchInput = container.querySelector('.multiselect-search-input');
      const dropdownList = container.querySelector('.multiselect-dropdown-list');
      const pillsContainer = container.querySelector('.selected-pills');

      // Setup options with proper values and labels
      const resolvedOptions = options.map(o => {
        const val = typeof o === 'object' ? (o[valKey] !== undefined ? o[valKey] : o.value || o.email) : o;
        let lbl = typeof o === 'object' ? (o[labelKey] !== undefined ? o[labelKey] : o.label || o.full_name) : o;
        if ((fieldConfig.optionsFrom === 'employee' || fieldConfig.key === 'sr_owner') && typeof o === 'object' && o.email && o.full_name) {
          lbl = formatEmployeeLabel(o);
        }
        return { value: String(val), label: String(lbl) };
      });

      // Keep track of selected values in a Set
      const selectedValues = new Set();
      if (defaultValue) {
        currentSelection.forEach(val => {
          const matchedOpt = resolvedOptions.find(o => o.value.toLowerCase() === val.toLowerCase());
          if (matchedOpt) {
            selectedValues.add(matchedOpt.value);
          } else {
            selectedValues.add(val);
          }
        });
      }

      // Function to render pills
      const renderPills = () => {
        pillsContainer.innerHTML = '';
        selectedValues.forEach(val => {
          const opt = resolvedOptions.find(o => o.value === val);
          const label = opt ? opt.label : val;
          const pill = document.createElement('span');
          pill.className = 'multiselect-pill';
          pill.innerHTML = `
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(label)}</span>
            <span class="remove-pill-btn">✕</span>
          `;
          pill.querySelector('.remove-pill-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            selectedValues.delete(val);
            renderPills();
            renderDropdownItems(searchInput.value.trim());
          });
          pillsContainer.appendChild(pill);
        });

        if (selectedValues.size > 0) {
          searchInput.placeholder = '';
        } else {
          searchInput.placeholder = 'Search and select...';
        }
      };

      // Function to render dropdown list items
      const renderDropdownItems = (query = '') => {
        dropdownList.innerHTML = '';
        const filtered = resolvedOptions.filter(opt => {
          return opt.label.toLowerCase().includes(query.toLowerCase()) ||
            opt.value.toLowerCase().includes(query.toLowerCase());
        });

        if (filtered.length === 0) {
          dropdownList.innerHTML = `<div class="searchable-dropdown-no-results">No results found</div>`;
          return;
        }

        const isElementsField = fieldConfig && fieldConfig.key === 'elements';
        const selectedArr = Array.from(selectedValues);
        const hasContract = isElementsField && selectedArr.some(v => String(v).toUpperCase() === 'CONTRACT');
        const hasPaymentOrInvoice = isElementsField && selectedArr.some(v => {
          const u = String(v).toUpperCase();
          return u === 'PAYMENT' || u === 'INVOICE';
        });

        filtered.forEach(opt => {
          const isChecked = selectedValues.has(opt.value);
          const optUpper = String(opt.value).toUpperCase();

          let isDisabled = false;
          if (isElementsField) {
            if (hasContract && (optUpper === 'PAYMENT' || optUpper === 'INVOICE')) {
              isDisabled = !isChecked;
            } else if (hasPaymentOrInvoice && optUpper === 'CONTRACT') {
              isDisabled = !isChecked;
            }
          }

          const item = document.createElement('div');
          item.className = 'searchable-dropdown-item';

          if (isDisabled) {
            item.style.cssText = `
              display: flex;
              align-items: center;
              gap: 8px;
              padding: 8px 12px;
              font-size: 13px;
              color: #9ca3af;
              background: #f3f4f6;
              cursor: not-allowed;
              text-align: left;
              opacity: 0.6;
            `;
          } else {
            item.style.cssText = `
              display: flex;
              align-items: center;
              gap: 8px;
              padding: 8px 12px;
              font-size: 13px;
              color: #1f2937;
              cursor: pointer;
              transition: background 0.15s ease;
              text-align: left;
            `;
          }

          item.innerHTML = `
            <input type="checkbox" style="cursor: pointer; pointer-events: none;" ${isChecked ? 'checked' : ''} ${isDisabled ? 'disabled' : ''} />
            <span style="pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(opt.label)}</span>
          `;

          if (!isDisabled) {
            item.addEventListener('click', (e) => {
              e.stopPropagation();
              if (selectedValues.has(opt.value)) {
                selectedValues.delete(opt.value);
              } else {
                selectedValues.add(opt.value);
              }
              renderPills();
              renderDropdownItems(searchInput.value.trim());
            });
          } else {
            item.addEventListener('click', (e) => {
              e.stopPropagation();
            });
          }

          dropdownList.appendChild(item);
        });
      };

      // Event listeners
      trigger.addEventListener('click', (e) => {
        if (e.target !== searchInput) {
          searchInput.focus();
        }
      });

      searchInput.addEventListener('focus', () => {
        dropdownList.style.display = 'block';
        renderDropdownItems(searchInput.value.trim());
      });

      searchInput.addEventListener('input', () => {
        dropdownList.style.display = 'block';
        renderDropdownItems(searchInput.value.trim());
      });

      clickOutsideHandler = (e) => {
        if (!container.contains(e.target)) {
          dropdownList.style.display = 'none';
          searchInput.value = '';
        }
      };
      document.addEventListener('click', clickOutsideHandler);

      renderPills();
      renderDropdownItems();

      inputEl = {
        get value() {
          return Array.from(selectedValues).map(val => `[${val}]`).join(', ');
        },
        focus() {
          searchInput.focus();
        }
      };
    } else if (fieldConfig && (fieldConfig.optionsFrom || fieldConfig.options || fieldConfig.staticOptions)) {
      // Create a select dropdown
      let options = [];
      if (fieldConfig.optionsFrom) {
        options = await getSelectOptions(fieldConfig.optionsFrom);
      } else if (fieldConfig.staticOptions) {
        options = fieldConfig.staticOptions;
      } else if (fieldConfig.options) {
        options = fieldConfig.options;
      }

      const valKey = fieldConfig.optionValue || 'id';
      const labelKey = fieldConfig.optionLabel || 'name';

      let html = `<select id="action-prompt-input" class="form-select" style="width: 100%;">`;
      html += `<option value="">— Select Option —</option>`;
      options.forEach(o => {
        const val = typeof o === 'object' ? (o[valKey] !== undefined ? o[valKey] : o.value) : o;
        let lbl = typeof o === 'object' ? (o[labelKey] !== undefined ? o[labelKey] : o.label) : o;
        if (fieldConfig.optionsFrom === 'employee' && typeof o === 'object' && o.email && o.full_name) {
          lbl = formatEmployeeLabel(o);
        }
        const isSelected = String(val) === String(defaultValue) ? 'selected' : '';
        html += `<option value="${val}" ${isSelected}>${lbl}</option>`;
      });
      html += `</select>`;
      container.innerHTML = html;
      initializeSearchableDropdowns(container);
      inputEl = document.getElementById('action-prompt-input');
    } else {
      // Create normal text input
      const input = document.createElement('input');
      input.type = 'text';
      input.id = 'action-prompt-input';
      input.className = 'form-input';
      input.style.width = '100%';
      input.value = defaultValue;
      input.placeholder = placeholder;
      container.appendChild(input);
      inputEl = input;
    }

    const okBtn = document.getElementById('action-prompt-ok-btn');
    const cancelBtn = document.getElementById('action-prompt-cancel-btn');

    const cleanUp = () => {
      closeModal('action-prompt-modal');
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      if (clickOutsideHandler) {
        document.removeEventListener('click', clickOutsideHandler);
      }
    };

    okBtn.onclick = () => {
      const val = inputEl.value.trim();
      cleanUp();
      resolve(val);
    };

    cancelBtn.onclick = () => {
      cleanUp();
      resolve(null);
    };

    openModal('action-prompt-modal');
    inputEl.focus();
  });
}

function showRatingModal(title) {
  return new Promise((resolve) => {
    const modal = document.getElementById('action-prompt-modal');
    document.getElementById('action-prompt-title').textContent = title;
    document.getElementById('action-prompt-label').textContent = '';

    const container = document.getElementById('action-prompt-input-container');
    container.innerHTML = '';

    const ratingWrapper = document.createElement('div');
    ratingWrapper.style.display = 'flex';
    ratingWrapper.style.flexDirection = 'column';
    ratingWrapper.style.gap = '16px';
    ratingWrapper.style.padding = '8px 0';

    const starContainer = document.createElement('div');
    starContainer.style.display = 'flex';
    starContainer.style.gap = '12px';
    starContainer.style.justifyContent = 'center';

    let selectedPoint = 0;
    const labels = [
      'Very poor',
      'Poor',
      'Acceptable',
      'Good',
      'Excellent'
    ];

    const labelEl = document.createElement('div');
    labelEl.style.textAlign = 'center';
    labelEl.style.fontWeight = '600';
    labelEl.style.fontSize = '14px';
    labelEl.style.minHeight = '20px';
    labelEl.style.color = 'var(--text-secondary)';
    labelEl.textContent = 'Select a rating';

    for (let i = 1; i <= 5; i++) {
      const star = document.createElement('span');
      star.className = 'material-symbols-rounded';
      star.style.fontSize = '36px';
      star.style.cursor = 'pointer';
      star.style.color = 'var(--text-muted)';
      star.style.transition = 'color 0.2s, transform 0.2s';
      star.textContent = 'star_border';

      star.onmouseover = () => {
        highlightStars(i);
        labelEl.textContent = labels[i - 1];
      };

      star.onmouseout = () => {
        highlightStars(selectedPoint);
        labelEl.textContent = selectedPoint > 0 ? labels[selectedPoint - 1] : 'Select a rating';
      };

      star.onclick = () => {
        selectedPoint = i;
        highlightStars(i);
        labelEl.textContent = labels[i - 1];

        const reqHint = document.getElementById('comment-req-hint');
        if (selectedPoint < 3) {
          if (reqHint) reqHint.style.display = 'inline';
          commentInput.setAttribute('required', 'true');
        } else {
          if (reqHint) reqHint.style.display = 'none';
          commentInput.removeAttribute('required');
        }
      };

      starContainer.appendChild(star);
    }

    function highlightStars(count) {
      Array.from(starContainer.children).forEach((star, index) => {
        if (index < count) {
          star.textContent = 'star';
          star.style.color = '#eab308';
          star.style.transform = 'scale(1.1)';
        } else {
          star.textContent = 'star_border';
          star.style.color = 'var(--text-muted)';
          star.style.transform = 'scale(1.0)';
        }
      });
    }

    const commentWrapper = document.createElement('div');
    commentWrapper.style.display = 'flex';
    commentWrapper.style.flexDirection = 'column';
    commentWrapper.style.gap = '6px';

    const commentLabel = document.createElement('label');
    commentLabel.style.fontSize = '12px';
    commentLabel.style.fontWeight = '500';
    commentLabel.style.color = 'var(--text)';
    commentLabel.innerHTML = `Comments <span id="comment-req-hint" style="color:var(--text-muted); font-style:italic; font-weight:400; font-size:10px; display:none;"> — please share what went wrong</span>`;

    const commentInput = document.createElement('textarea');
    commentInput.className = 'form-input';
    commentInput.placeholder = 'Describe your experience...';
    commentInput.style.width = '100%';
    commentInput.style.height = '80px';
    commentInput.style.padding = '8px 12px';
    commentInput.style.resize = 'none';
    commentInput.style.fontSize = '13px';

    commentWrapper.appendChild(commentLabel);
    commentWrapper.appendChild(commentInput);

    ratingWrapper.appendChild(starContainer);
    ratingWrapper.appendChild(labelEl);
    ratingWrapper.appendChild(commentWrapper);
    container.appendChild(ratingWrapper);

    const okBtn = document.getElementById('action-prompt-ok-btn');
    const cancelBtn = document.getElementById('action-prompt-cancel-btn');

    const cleanUp = () => {
      closeModal('action-prompt-modal');
      okBtn.onclick = null;
      cancelBtn.onclick = null;
    };

    okBtn.onclick = () => {
      if (selectedPoint === 0) {
        showToast('Please select a star rating', 'error');
        return;
      }
      if (selectedPoint < 3 && !commentInput.value.trim()) {
        showToast('Comment is required for rating below 3 stars', 'error');
        commentInput.style.borderColor = 'var(--accent-red)';
        commentInput.focus();
        return;
      }
      const val = {
        point: selectedPoint,
        comment: commentInput.value.trim()
      };
      cleanUp();
      resolve(val);
    };

    cancelBtn.onclick = () => {
      cleanUp();
      resolve(null);
    };

    openModal('action-prompt-modal');
  });
}

function showMultiRatingModal(title, participants, existingRatings = []) {
  return new Promise((resolve) => {
    const existing = document.getElementById('multi-rating-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'multi-rating-modal';
    modal.className = 'modal-overlay open';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;z-index:9999;';

    modal.innerHTML = `
      <div class="modal" style="max-width:850px; width:95%; min-height:500px; max-height:85vh; display:flex; flex-direction:column; background:var(--bg-secondary); border:1px solid var(--border); border-radius:12px; box-shadow:var(--shadow); font-family:'Inter', sans-serif;">
        <div class="modal-header" style="border-bottom:1px solid var(--border); padding:20px 24px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <h3 style="margin:0;font-size:18px;font-weight:700;color:var(--text-primary);display:flex;align-items:center;gap:8px;">
              <span class="material-symbols-rounded" style="color:#eab308;">star</span>
              <span id="mrm-title">${escapeHTML(title)}</span>
            </h3>
            <p style="margin:4px 0 0;font-size:12px;color:var(--text-muted);">${t('rating.description', 'Chọn và đánh giá các nhân viên tham gia yêu cầu này.')}</p>
          </div>
          <button id="mrm-close-x" class="modal-close" style="color:var(--text-muted); background:none; border:none; cursor:pointer; font-size:20px; width:32px; height:32px; display:flex; align-items:center; justify-content:center; border-radius:6px;">✕</button>
        </div>

        <div class="modal-body" style="display:flex; flex-direction:column; gap:16px; padding:20px 24px; overflow-y:auto; flex:1;">
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">${t('rating.choose_participant', 'CHỌN NGƯỜI ĐƯỢC ĐÁNH GIÁ')} <span style="color:#EF4444;">*</span></label>
            <div class="searchable-multiselect-container" style="position: relative; width: 100%;">
              <div class="multiselect-trigger" style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 44px; padding: 6px 12px; cursor: pointer; background: var(--bg-primary); border: 1px solid var(--border); border-radius: 8px; box-sizing: border-box;">
                <div class="selected-pills" style="display: flex; flex-wrap: wrap; gap: 6px;"></div>
                <input type="text" class="multiselect-search-input" placeholder="${t('rating.search_placeholder', 'Tìm kiếm và chọn người tham gia...')}" style="border: none; outline: none; background: transparent; flex: 1; min-width: 120px; font-size: 13px; padding: 0; margin: 0; height: 28px; color: var(--text-primary); font-family: inherit;" autocomplete="off" />
                <span class="material-symbols-rounded" style="color: var(--text-muted); margin-left: auto; font-size: 20px; pointer-events: none;">arrow_drop_down</span>
              </div>
              <div class="multiselect-dropdown-list" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; margin-top: 4px; max-height: 180px; overflow-y: auto; z-index: 10000; box-shadow: var(--shadow); box-sizing: border-box; text-align: left;">
              </div>
            </div>
          </div>

          <!-- Dynamic Rating Cards Container -->
          <div id="mrm-cards-container" style="display:flex; flex-direction:column; gap:16px;"></div>
        </div>

        <div class="modal-footer" style="padding:14px 24px; border-top:1px solid var(--border); display:flex; gap:12px; justify-content:flex-end;">
          <button id="mrm-cancel" class="btn btn-secondary" style="font-weight:600;">${t('btn.cancel', 'Cancel')}</button>
          <button id="mrm-confirm" class="btn btn-primary" style="font-weight:600; background:#eab308; border-color:#eab308; color:#fff;">${t('rating.submit', 'Submit Rating')}</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const trigger = modal.querySelector('.multiselect-trigger');
    const searchInput = modal.querySelector('.multiselect-search-input');
    const dropdownList = modal.querySelector('.multiselect-dropdown-list');
    const pillsContainer = modal.querySelector('.selected-pills');
    const cardsContainer = modal.querySelector('#mrm-cards-container');

    const selectedEmployees = new Set();
    const employeeDataMap = new Map();

    const resolvedOptions = participants.map(emp => {
      const displayTag = emp.username || emp.email || emp.employee_id;
      return {
        value: String(emp.employee_id),
        label: `${emp.full_name} (${displayTag})`
      };
    });

    const renderPills = () => {
      pillsContainer.innerHTML = '';
      
      const currentCardIds = Array.from(cardsContainer.querySelectorAll('.rating-card')).map(c => c.getAttribute('data-employee-id'));
      currentCardIds.forEach(id => {
        if (!selectedEmployees.has(id)) {
          const card = cardsContainer.querySelector(`.rating-card[data-employee-id="${id}"]`);
          if (card) card.remove();
          employeeDataMap.delete(id);
        }
      });

      selectedEmployees.forEach(val => {
        const opt = resolvedOptions.find(o => o.value === val);
        const label = opt ? opt.label : val;

        const pill = document.createElement('span');
        pill.className = 'multiselect-pill';
        pill.style.cssText = 'display:inline-flex;align-items:center;gap:4px;background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:500;max-width:180px;white-space:nowrap;overflow:hidden;';
        pill.innerHTML = `
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">${escapeHTML(label)}</span>
          <span class="remove-pill-btn" style="cursor:pointer;font-weight:700;margin-left:4px;opacity:0.6;flex-shrink:0;" onmouseover="this.style.opacity=1" onmouseout="this.style.opacity=0.6">✕</span>
        `;
        pill.querySelector('.remove-pill-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          selectedEmployees.delete(val);
          renderPills();
          renderDropdownItems(searchInput.value.trim());
        });
        pillsContainer.appendChild(pill);

        if (!cardsContainer.querySelector(`.rating-card[data-employee-id="${val}"]`)) {
          createRatingCard(val, label);
        }
      });
    };

    function createRatingCard(empId, label) {
      const existingRating = existingRatings.find(r => r.to_user === empId) || {};
      const initialPoint = existingRating.point || 0;
      const initialComment = existingRating.comment || '';

      const card = document.createElement('div');
      card.className = 'rating-card';
      card.setAttribute('data-employee-id', empId);
      card.style.cssText = 'border:1px solid var(--border); border-radius:8px; padding:16px; display:flex; flex-direction:column; gap:12px; background:var(--bg-primary);';

      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="font-size:14px; color:var(--text-primary);">${escapeHTML(label)}</strong>
          <span class="remove-card-btn" style="cursor:pointer; font-size:14px; color:var(--text-muted);" onmouseover="this.style.color='var(--accent-red)'" onmouseout="this.style.color='var(--text-muted)'">${t('rating.remove', '✕ Remove')}</span>
        </div>
        <div style="display:flex; align-items:center; gap:12px;">
          <div class="star-rating-row" style="display:flex; gap:6px;"></div>
          <span class="rating-label" style="font-size:12px; font-weight:600; color:var(--text-secondary);">${t('rating.not_rated', 'Chưa đánh giá')}</span>
        </div>
        <div>
          <textarea class="rating-comment-input form-input" placeholder="${t('rating.comment_placeholder', 'Nhập nhận xét chi tiết...')}" style="width:100%; height:60px; padding:8px 12px; font-size:12px; resize:none;" required></textarea>
        </div>
      `;

      card.querySelector('.remove-card-btn').addEventListener('click', () => {
        selectedEmployees.delete(empId);
        renderPills();
        renderDropdownItems(searchInput.value.trim());
      });

      const starRow = card.querySelector('.star-rating-row');
      const ratingLabel = card.querySelector('.rating-label');
      const commentInput = card.querySelector('.rating-comment-input');

      commentInput.value = initialComment;
      employeeDataMap.set(empId, { point: initialPoint, comment: initialComment });

      const labels = [
        t('rating.star1', 'Rất kém'),
        t('rating.star2', 'Kém'),
        t('rating.star3', 'Chấp nhận được'),
        t('rating.star4', 'Tốt'),
        t('rating.star5', 'Xuất sắc')
      ];
      let selectedPoint = initialPoint;

      const updateStarsUI = (point) => {
        Array.from(starRow.children).forEach((star, index) => {
          if (index < point) {
            star.textContent = 'star';
            star.style.color = '#eab308';
          } else {
            star.textContent = 'star_border';
            star.style.color = 'var(--text-muted)';
          }
        });
        ratingLabel.textContent = point > 0 ? labels[point - 1] : 'Chưa đánh giá';
        if (point > 0 && point <= 3) {
          commentInput.setAttribute('required', 'true');
          commentInput.placeholder = t('rating.comment_required_placeholder', 'Vui lòng nhập lý do đánh giá thấp...');
        } else {
          commentInput.removeAttribute('required');
          commentInput.placeholder = t('rating.comment_placeholder', 'Nhập nhận xét chi tiết...');
        }
      };

      for (let i = 1; i <= 5; i++) {
        const star = document.createElement('span');
        star.className = 'material-symbols-rounded';
        star.style.cssText = 'font-size:24px; cursor:pointer; color:var(--text-muted); transition:color 0.2s;';
        star.textContent = 'star_border';

        star.onmouseover = () => {
          Array.from(starRow.children).forEach((s, idx) => {
            s.textContent = idx < i ? 'star' : 'star_border';
            s.style.color = idx < i ? '#eab308' : 'var(--text-muted)';
          });
          ratingLabel.textContent = labels[i - 1];
        };

        star.onmouseout = () => {
          updateStarsUI(selectedPoint);
        };

        star.onclick = () => {
          selectedPoint = i;
          updateStarsUI(i);
          employeeDataMap.set(empId, { point: i, comment: commentInput.value.trim() });
        };

        starRow.appendChild(star);
      }

      commentInput.addEventListener('input', () => {
        employeeDataMap.set(empId, { point: selectedPoint, comment: commentInput.value.trim() });
      });

      if (initialPoint > 0) {
        updateStarsUI(initialPoint);
      }

      cardsContainer.appendChild(card);
    }

    const renderDropdownItems = (searchVal = '') => {
      dropdownList.innerHTML = '';
      const cleanVal = searchVal.toLowerCase().trim();
      const filtered = resolvedOptions.filter(opt => {
        if (selectedEmployees.has(opt.value)) return false;
        return opt.label.toLowerCase().includes(cleanVal);
      });

      if (filtered.length === 0) {
        dropdownList.innerHTML = `<div style="padding:10px 12px;font-size:13px;color:var(--text-muted);">${t('rating.no_matching', 'Không tìm thấy người tham gia phù hợp')}</div>`;
        return;
      }

      filtered.forEach(opt => {
        const div = document.createElement('div');
        div.style.cssText = 'padding:10px 12px;cursor:pointer;font-size:13px;color:var(--text-primary);border-bottom:1px solid var(--border);transition:background 0.15s;';
        div.innerHTML = escapeHTML(opt.label);
        div.onmouseover = () => { div.style.background = 'var(--bg-primary)'; };
        div.onmouseout = () => { div.style.background = 'transparent'; };
        div.onclick = (e) => {
          e.stopPropagation();
          selectedEmployees.add(opt.value);
          renderPills();
          searchInput.value = '';
          dropdownList.style.display = 'none';
        };
        dropdownList.appendChild(div);
      });
    };

    trigger.onclick = () => {
      dropdownList.style.display = dropdownList.style.display === 'none' ? 'block' : 'none';
      renderDropdownItems(searchInput.value.trim());
      searchInput.focus();
    };

    searchInput.oninput = () => {
      dropdownList.style.display = 'block';
      renderDropdownItems(searchInput.value.trim());
    };

    document.addEventListener('click', (e) => {
      if (!modal.querySelector('.searchable-multiselect-container').contains(e.target)) {
        dropdownList.style.display = 'none';
      }
    });

    if (existingRatings.length > 0) {
      existingRatings.forEach(r => {
        if (resolvedOptions.some(opt => opt.value === r.to_user)) {
          selectedEmployees.add(r.to_user);
        }
      });
      renderPills();
    }

    const cleanUp = () => {
      modal.remove();
    };

    modal.querySelector('#mrm-close-x').onclick = () => {
      cleanUp();
      resolve(null);
    };

    modal.querySelector('#mrm-cancel').onclick = () => {
      cleanUp();
      resolve(null);
    };

    modal.querySelector('#mrm-confirm').onclick = () => {
      if (selectedEmployees.size === 0) {
        showToast(t('rating.err.select_at_least', 'Vui lòng chọn ít nhất một người để đánh giá'), 'error');
        return;
      }

      const ratings = [];
      let isValid = true;

      selectedEmployees.forEach(empId => {
        const data = employeeDataMap.get(empId) || {};
        const pt = data.point || 0;
        const comment = data.comment || '';

        if (pt === 0) {
          showToast(t('rating.err.choose_stars', 'Vui lòng chọn số sao đánh giá cho nhân viên {0}').replace('{0}', empId), 'error');
          const card = cardsContainer.querySelector(`.rating-card[data-employee-id="${empId}"]`);
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          isValid = false;
          return;
        }

        if (pt <= 3 && !comment.trim()) {
          showToast(t('rating.err.comment_required', 'Nhận xét là bắt buộc khi đánh giá dưới 3 sao cho nhân viên {0}').replace('{0}', empId), 'error');
          const card = cardsContainer.querySelector(`.rating-card[data-employee-id="${empId}"]`);
          if (card) {
            const textarea = card.querySelector('.rating-comment-input');
            if (textarea) {
              textarea.style.borderColor = 'var(--accent-red)';
              textarea.focus();
            }
          }
          isValid = false;
          return;
        }

        ratings.push({
          to_user: empId,
          point: pt,
          comment: comment
        });
      });

      if (!isValid) return;

      cleanUp();
      resolve({ ratings });
    };
  });
}

// Modal chọn MTR + payment_date cho action Paid
// mtrOptions: [{value, label, transaction_date}]
// currentRecord: payment record hiện tại
function showPaymentPaidModal(mtrOptions, currentRecord, isChangeMtr = false) {
  return new Promise((resolve) => {
    const today = new Date().toISOString().slice(0, 10);
    const defaultDate = (currentRecord && currentRecord.payment_date)
      ? currentRecord.payment_date.slice(0, 10)
      : today;

    const optionsHTML = mtrOptions.length > 0
      ? mtrOptions.map(m => `<option value="${m.value}" data-txdate="${m.transaction_date || ''}">${m.label}</option>`).join('')
      : '<option value="">— No MTR found for this company —</option>';

    // Build modal HTML
    const existingModal = document.getElementById('payment-paid-modal');
    if (existingModal) existingModal.remove();

    const titleText = isChangeMtr ? 'Change MTR Transaction' : 'Mark as Paid';
    const descText = isChangeMtr ? 'Select a different MTR transaction and confirm date' : 'Select MTR transaction and confirm payment date';
    const confirmText = isChangeMtr ? 'Confirm Change' : 'Confirm Paid';

    const modal = document.createElement('div');
    modal.id = 'payment-paid-modal';
    modal.className = 'modal-overlay open';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;z-index:9999;';
    modal.innerHTML = `
      <div style="background:#fff;border-radius:12px;padding:28px;width:960px;max-width:95vw;box-shadow:0 20px 60px rgba(0,0,0,0.2);display:flex;flex-direction:column;gap:20px;">
        <div style="display:flex;flex-direction:column;border-bottom:1px solid #E5E7EB;padding-bottom:16px;">
          <h3 style="margin:0;font-size:16px;font-weight:700;color:#111827;">${titleText}</h3>
          <p style="margin:4px 0 0;font-size:12px;color:#6B7280;">${descText}</p>
        </div>
        <div style="display:flex;flex-direction:column;gap:16px;">
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:#374151;margin-bottom:6px;">MTR TRANSACTION <span style="color:#EF4444;">*</span></label>
            <select id="ppm-mtr-select" class="form-select" data-force-searchable="true" data-search-required="true" style="width:100%;padding:8px 12px;border:1px solid #D1D5DB;border-radius:6px;font-size:13px;font-family:inherit;outline:none;" ${mtrOptions.length === 0 ? 'disabled' : ''}>
              <option value="">— Select MTR Transaction —</option>
              ${optionsHTML}
            </select>
            ${mtrOptions.length === 0 ? '<p style="margin:4px 0 0;font-size:11px;color:#EF4444;">⚠ No MTR found. Please add a Money Transaction record first.</p>' : ''}
          </div>
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:#374151;margin-bottom:6px;">PAYMENT DATE</label>
            <input type="date" id="ppm-payment-date" value="${defaultDate}" style="width:100%;padding:8px 12px;border:1px solid #D1D5DB;border-radius:6px;font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;" />
            <p id="ppm-date-hint" style="margin:4px 0 0;font-size:11px;color:#6B7280;">Auto-filled from MTR transaction date when selected (takes priority)</p>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;border-top:1px solid #E5E7EB;padding-top:16px;">
          <button id="ppm-cancel" style="padding:8px 18px;border:1px solid #D1D5DB;background:#fff;color:#374151;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;">Cancel</button>
          <button id="ppm-confirm" style="padding:8px 18px;background:var(--accent-green,#10B981);color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;" ${mtrOptions.length === 0 ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>${confirmText}</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    if (window.initializeSearchableDropdowns) {
      window.initializeSearchableDropdowns(modal);
    }

    const mtrSelect = modal.querySelector('#ppm-mtr-select');
    const dateInput = modal.querySelector('#ppm-payment-date');
    const dateHint = modal.querySelector('#ppm-date-hint');

    // Khi chọn MTR → tự động điền payment_date từ transaction_date (ưu tiên)
    mtrSelect.addEventListener('change', () => {
      const selectedOpt = mtrSelect.options[mtrSelect.selectedIndex];
      const txDate = selectedOpt ? selectedOpt.getAttribute('data-txdate') : '';
      if (txDate) {
        dateInput.value = txDate.slice(0, 10);
        dateHint.textContent = '✓ Payment date set from MTR transaction date (priority)';
        dateHint.style.color = 'var(--accent-green, #10B981)';
      } else {
        dateHint.textContent = 'MTR has no transaction date — please enter manually';
        dateHint.style.color = '#F59E0B';
      }
    });

    modal.querySelector('#ppm-cancel').addEventListener('click', () => {
      modal.remove();
      resolve(null);
    });

    modal.querySelector('#ppm-confirm').addEventListener('click', () => {
      const transactionId = mtrSelect.value;
      if (!transactionId) {
        // Find morphed input if available to highlight error
        const wrapper = mtrSelect.closest('.searchable-dropdown-container');
        const input = wrapper ? wrapper.querySelector('.searchable-dropdown-input') : mtrSelect;
        if (input) input.style.borderColor = '#EF4444';
        return;
      }
      const paymentDate = dateInput.value || null;
      modal.remove();
      resolve({ transaction_id: transactionId, payment_date: paymentDate });
    });

    // Click outside to cancel
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.remove();
        resolve(null);
      }
    });
  });
}

function showSplitPaymentModal(paymentRecordOrId) {
  return new Promise(async (resolve) => {
    let paymentRecord = paymentRecordOrId;
    if (typeof paymentRecordOrId === 'string' || typeof paymentRecordOrId === 'number') {
      try {
        paymentRecord = await apiGet(`/table/payment/${paymentRecordOrId}?pk=payment_id`);
      } catch (e) {
        showToast('Failed to fetch payment details: ' + e.message, 'error');
        resolve(false);
        return;
      }
    }

    if (!selectCache || !selectCache['finance']) {
      try {
        await getSelectOptions('finance');
      } catch (e) {
        console.warn('Failed to prefetch finance for splits:', e);
      }
    }

    const financeList = (selectCache && selectCache['finance']) || [];
    const financeOptionsHTML = financeList.map(f => {
      const code = f.finance_account_number || '';
      const name = f.finance_account_name || '';
      const label = [code, name].filter(Boolean).join(' - ');
      return `<option value="${f.fcid}">${escapeHTML(label)}</option>`;
    }).join('');

    let currentSplits = [];
    if (paymentRecord.finance_splits) {
      try {
        currentSplits = typeof paymentRecord.finance_splits === 'string'
          ? JSON.parse(paymentRecord.finance_splits)
          : paymentRecord.finance_splits;
      } catch (e) {
        currentSplits = [];
      }
    }
    if (!Array.isArray(currentSplits)) currentSplits = [];

    const val = parseFloat(paymentRecord.value) || 0;
    const vat = parseFloat(paymentRecord.vat) || 0;
    const targetTotalOriginal = parseFloat(paymentRecord.total_value) || (val + vat);
    const exchangeRate = parseFloat(paymentRecord.exchange_rate) || 1.0;
    const targetTotal = Math.round(targetTotalOriginal * exchangeRate);

    const displayCurrency = resolveLookupValue('payment', 'currency', paymentRecord.currency) || 'VND';
    const isVnd = displayCurrency === 'VND';
    const totalToAllocateText = isVnd
      ? `${targetTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} VND`
      : `${targetTotalOriginal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${displayCurrency} (equivalent to ${targetTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} VND)`;

    const existingModal = document.getElementById('split-payment-modal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'split-payment-modal';
    modal.className = 'modal-overlay open';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;z-index:9999;font-family:inherit;';

    modal.innerHTML = `
      <div style="background:#fff;border-radius:12px;padding:28px;width:900px;max-width:95vw;max-height:90vh;box-shadow:0 20px 60px rgba(0,0,0,0.2);display:flex;flex-direction:column;gap:20px;overflow:hidden;">
        <div style="display:flex;flex-direction:column;border-bottom:1px solid #E5E7EB;padding-bottom:16px;flex-shrink:0;">
          <h3 style="margin:0;font-size:16px;font-weight:700;color:#111827;">${t('split_payment.title', 'Allocate')}</h3>
          <p style="margin:4px 0 0;font-size:12px;color:#6B7280;">${t('split_payment.description', 'Split the payment value into Debit and Credit accounting lines.')}</p>
          <div style="margin-top:12px;background:#F3F4F6;padding:8px 12px;border-radius:6px;font-size:13px;color:#374151;font-weight:600;display:flex;justify-content:space-between;align-items:center;">
            <span>${t('split_payment.total_to_allocate', 'Total value to allocate (including VAT):')}</span>
            <span style="color:var(--primary,#2563EB);font-size:15px;font-weight:700;">${totalToAllocateText}</span>
          </div>
        </div>

        <div style="flex:1;overflow-y:auto;min-height:0;padding-right:4px;">
          <table style="width:100%;border-collapse:collapse;text-align:left;font-size:13px;">
            <thead>
              <tr style="border-bottom:2px solid #E5E7EB;color:#475569;font-weight:600;">
                <th style="padding:8px 4px;width:40%;">${t('split_payment.col_account', 'Finance Account')}</th>
                <th style="padding:8px 4px;width:20%;">${t('split_payment.col_nature', 'Nature')}</th>
                <th style="padding:8px 4px;width:30%;text-align:right;">${t('split_payment.col_value', 'Value')}</th>
                <th style="padding:8px 4px;width:10%;text-align:center;">${t('split_payment.col_delete', 'Delete')}</th>
              </tr>
            </thead>
            <tbody id="splits-tbody">
              <!-- Split rows will be inserted here -->
            </tbody>
          </table>
          
          <div style="margin-top:12px;">
            <button id="add-split-row-btn" type="button" style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border:1px dashed #D1D5DB;background:#fff;color:#475569;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;outline:none;transition:all 0.15s;">
              <span class="material-symbols-rounded" style="font-size:16px;">add</span> ${t('split_payment.add_row', 'Add Row')}
            </button>
          </div>
        </div>

        <div style="border-top:1px solid #E5E7EB;padding-top:16px;display:flex;flex-direction:column;gap:12px;flex-shrink:0;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;font-size:13px;">
            <div id="debit-summary-box" style="background:#FEF3C7;padding:10px 14px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;border:1px solid #FDE68A;">
              <span style="font-weight:600;color:#92400E;">${t('split_payment.sum_debit', 'Total Debit:')}</span>
              <span id="debit-sum-text" style="font-weight:700;color:#92400E;">0.00</span>
            </div>
            <div id="credit-summary-box" style="background:#FEF3C7;padding:10px 14px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;border:1px solid #FDE68A;">
              <span style="font-weight:600;color:#92400E;">${t('split_payment.sum_credit', 'Total Credit:')}</span>
              <span id="credit-sum-text" style="font-weight:700;color:#92400E;">0.00</span>
            </div>
          </div>

          <div style="display:flex;gap:12px;justify-content:flex-end;align-items:center;">
            <span id="validation-msg" style="font-size:12px;font-weight:600;color:#EF4444;margin-right:auto;display:inline-flex;align-items:center;gap:4px;">
              <span class="material-symbols-rounded" style="font-size:16px;">warning</span> ${t('split_payment.validation_mismatch', 'Total Debit & Credit must equal {0}!').replace('{0}', targetTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' VND')}
            </span>
            <button id="split-cancel-btn" style="padding:8px 18px;border:1px solid #D1D5DB;background:#fff;color:#374151;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;">${t('split_payment.cancel', 'Cancel')}</button>
            <button id="split-save-btn" disabled style="padding:8px 18px;background:#9CA3AF;color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:600;cursor:not-allowed;">${t('split_payment.save', 'Save')}</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const tbody = modal.querySelector('#splits-tbody');
    const debitSumText = modal.querySelector('#debit-sum-text');
    const creditSumText = modal.querySelector('#credit-sum-text');
    const debitBox = modal.querySelector('#debit-summary-box');
    const creditBox = modal.querySelector('#credit-summary-box');
    const validationMsg = modal.querySelector('#validation-msg');
    const saveBtn = modal.querySelector('#split-save-btn');
    const cancelBtn = modal.querySelector('#split-cancel-btn');
    const addRowBtn = modal.querySelector('#add-split-row-btn');

    const updateSums = () => {
      let sumDebit = 0;
      let sumCredit = 0;
      const rows = tbody.querySelectorAll('.split-row');

      rows.forEach(row => {
        const nature = row.querySelector('.row-nature').value;
        const valRaw = row.querySelector('.row-value').value;
        const val = parseFloat(String(valRaw || 0).replace(/,/g, '')) || 0;
        if (nature === 'Debit') sumDebit += val;
        else if (nature === 'Credit') sumCredit += val;
      });

      debitSumText.textContent = sumDebit.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' VND';
      creditSumText.textContent = sumCredit.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' VND';

      const debitMatches = Math.abs(sumDebit - targetTotal) < 1;
      const creditMatches = Math.abs(sumCredit - targetTotal) < 1;

      if (debitMatches) {
        debitBox.style.background = '#D1FAE5';
        debitBox.style.borderColor = '#10B981';
        debitSumText.style.color = '#065F46';
      } else {
        debitBox.style.background = '#FEF3C7';
        debitBox.style.borderColor = '#FDE68A';
        debitSumText.style.color = '#92400E';
      }

      if (creditMatches) {
        creditBox.style.background = '#D1FAE5';
        creditBox.style.borderColor = '#10B981';
        creditSumText.style.color = '#065F46';
      } else {
        creditBox.style.background = '#FEF3C7';
        creditBox.style.borderColor = '#FDE68A';
        creditSumText.style.color = '#92400E';
      }

      const isValid = debitMatches && creditMatches && rows.length > 0;
      if (isValid) {
        validationMsg.style.color = '#10B981';
        validationMsg.innerHTML = `<span class="material-symbols-rounded" style="font-size:16px;">check_circle</span> ${t('split_payment.validation_correct', 'Allocation complete and correct!')}`;
        saveBtn.disabled = false;
        saveBtn.style.background = 'var(--primary,#2563EB)';
        saveBtn.style.cursor = 'pointer';
      } else {
        validationMsg.style.color = '#EF4444';
        validationMsg.innerHTML = `<span class="material-symbols-rounded" style="font-size:16px;">warning</span> ${t('split_payment.validation_mismatch', 'Total Debit & Credit must equal {0}!').replace('{0}', targetTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' VND')}`;
        saveBtn.disabled = true;
        saveBtn.style.background = '#9CA3AF';
        saveBtn.style.cursor = 'not-allowed';
      }
    };

    const addRow = (initialData = {}) => {
      const tr = document.createElement('tr');
      tr.className = 'split-row';
      tr.style.borderBottom = '1px solid #F3F4F6';

      const selectedFinance = initialData.finance_account || initialData.finance_id || initialData.finance_category_id || '';
      const selectedNature = initialData.nature || 'Debit';
      const rawVal = initialData.value !== undefined ? initialData.value : '';
      const formattedVal = rawVal !== '' ? formatNumber(rawVal) : '';

      tr.innerHTML = `
        <td style="padding:10px 4px;">
          <select class="row-finance form-select" data-force-searchable="true" style="width:100%;padding:6px 10px;border:1px solid #D1D5DB;border-radius:6px;">
            <option value="">${t('split_payment.select_account_placeholder', '— Select Account —')}</option>
            ${financeOptionsHTML}
          </select>
        </td>
        <td style="padding:10px 4px;">
          <select class="row-nature form-select" style="width:100%;padding:6px 10px;border:1px solid #D1D5DB;border-radius:6px;">
            <option value="Debit" ${selectedNature === 'Debit' ? 'selected' : ''}>Debit</option>
            <option value="Credit" ${selectedNature === 'Credit' ? 'selected' : ''}>Credit</option>
          </select>
        </td>
        <td style="padding:10px 4px;text-align:right;">
          <input type="text" class="row-value form-input" value="${formattedVal}" placeholder="${t('split_payment.value_placeholder', 'Enter amount...')}" style="width:90%;padding:6px 10px;border:1px solid #D1D5DB;border-radius:6px;text-align:right;box-sizing:border-box;" />
        </td>
        <td style="padding:10px 4px;text-align:center;">
          <button type="button" class="row-delete-btn" style="border:none;background:transparent;color:#EF4444;cursor:pointer;padding:6px;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;transition:all 0.15s;">
            <span class="material-symbols-rounded" style="font-size:18px;">delete</span>
          </button>
        </td>
      `;

      tbody.appendChild(tr);

      const selectEl = tr.querySelector('.row-finance');
      if (selectedFinance) selectEl.value = selectedFinance;

      tr.querySelector('.row-nature').addEventListener('change', updateSums);

      const valInput = tr.querySelector('.row-value');
      valInput.addEventListener('input', () => {
        if (window.formatInputAsNumber) {
          window.formatInputAsNumber(valInput);
        }
        updateSums();
      });

      tr.querySelector('.row-delete-btn').addEventListener('click', () => {
        tr.remove();
        updateSums();
      });

      if (window.initializeSearchableDropdowns) {
        window.initializeSearchableDropdowns(tr);
      }

      updateSums();
    };

    if (currentSplits.length > 0) {
      currentSplits.forEach(s => addRow(s));
    } else {
      addRow({ nature: 'Debit' });
      addRow({ nature: 'Credit' });
    }

    addRowBtn.addEventListener('click', () => addRow({ nature: 'Debit' }));

    const closeAll = () => {
      modal.remove();
      resolve(null);
    };

    cancelBtn.addEventListener('click', closeAll);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAll();
    });

    saveBtn.addEventListener('click', async () => {
      const finalSplits = [];
      const rows = tbody.querySelectorAll('.split-row');
      let missingFinance = false;

      rows.forEach(row => {
        const financeId = row.querySelector('.row-finance').value;
        const nature = row.querySelector('.row-nature').value;
        const valRaw = row.querySelector('.row-value').value;
        const value = parseFloat(String(valRaw || 0).replace(/,/g, '')) || 0;

        if (!financeId) {
          missingFinance = true;
          const drop = row.querySelector('.searchable-dropdown-input') || row.querySelector('.row-finance');
          if (drop) drop.style.borderColor = '#EF4444';
        }

        finalSplits.push({
          finance_account: financeId,
          finance_id: financeId,
          nature: nature,
          value: value
        });
      });

      if (missingFinance) {
        showToast(t('split_payment.toast_missing_finance', 'Please select a finance account for all rows!'), 'warning');
        return;
      }

      modal.remove();

      try {
        showToast(t('split_payment.toast_saving', 'Saving allocations...'), 'info');
        await apiPut(`/table/payment/${paymentRecord.payment_id}`, {
          finance_splits: finalSplits
        });
        showToast(t('split_payment.toast_success', 'Payment allocated successfully!'), 'success');

        const cachedPane = document.getElementById('pane-payment');
        if (cachedPane) cachedPane.dataset.dirty = 'true';
        await openDetailInternal('payment', paymentRecord.payment_id, true);
        resolve(true);
      } catch (err) {
        showToast(err.message, 'error');
        resolve(false);
      }
    });
  });
}

function showAssignTaskModal(currentRecord) {
  return new Promise(async (resolve) => {
    let employees = [];
    try {
      employees = await getSelectOptions('employee');
    } catch (e) {
      console.warn("Failed to load employees for assign task modal:", e);
    }

    const existing = document.getElementById('assign-task-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'assign-task-modal';
    modal.className = 'modal-overlay open';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;z-index:9999;';
    
    modal.innerHTML = `
      <div class="modal" style="max-width:850px; width:95%; min-height:550px; max-height:85vh; display:flex; flex-direction:column; background:var(--bg-secondary); border:1px solid var(--border); border-radius:12px; box-shadow:var(--shadow); font-family:'Inter', sans-serif;">
        <div class="modal-header" style="border-bottom:1px solid var(--border); padding:20px 24px;">
          <div>
            <h3 style="margin:0;font-size:18px;font-weight:700;color:var(--text-primary);display:flex;align-items:center;gap:8px;"><span class="material-symbols-rounded" style="color:#F97316;">task</span> ${typeof t === 'function' ? t('assign_task.modal_title', 'Chi tiết Giao việc') : 'Assign Task Details'}</h3>
            <p style="margin:4px 0 0;font-size:12px;color:var(--text-muted);">${typeof t === 'function' ? t('assign_task.description', 'Giao công việc cho nhân viên và thiết lập chi tiết bên dưới.') : 'Assign tasks to employees and set individual details below.'}</p>
          </div>
          <button id="atm-close-x" class="modal-close" style="color:var(--text-muted); background:none; border:none; cursor:pointer; font-size:20px; width:32px; height:32px; display:flex; align-items:center; justify-content:center; border-radius:6px;">✕</button>
        </div>

        <div class="modal-body" style="display:flex; flex-direction:column; gap:16px; padding:20px 24px; overflow-y:auto; flex:1;">
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">${typeof t === 'function' ? t('assign_task.select_assignees', 'CHỌN NHÂN VIÊN GIAO VIỆC') : 'SELECT ASSIGNEES'} <span style="color:#EF4444;">*</span></label>
            <div class="searchable-multiselect-container" style="position: relative; width: 100%;">
              <div class="multiselect-trigger" style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 44px; padding: 6px 12px; cursor: pointer; background: var(--bg-primary); border: 1px solid var(--border); border-radius: 8px; box-sizing: border-box;">
                <div class="selected-pills" style="display: flex; flex-wrap: wrap; gap: 6px;"></div>
                <input type="text" class="multiselect-search-input" placeholder="${typeof t === 'function' ? t('assign_task.search_placeholder', 'Tìm kiếm và chọn nhân viên...') : 'Search and select employees...'}" style="border: none; outline: none; background: transparent; flex: 1; min-width: 120px; font-size: 13px; padding: 0; margin: 0; height: 28px; color: var(--text-primary); font-family: inherit;" autocomplete="off" />
                <span class="material-symbols-rounded" style="color: var(--text-muted); margin-left: auto; font-size: 20px; pointer-events: none;">arrow_drop_down</span>
              </div>
              <div class="multiselect-dropdown-list" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; margin-top: 4px; max-height: 180px; overflow-y: auto; z-index: 10000; box-shadow: var(--shadow); box-sizing: border-box; text-align: left;">
              </div>
            </div>
          </div>

          <!-- Dynamic Assignee Cards Container -->
          <div id="atm-assignees-container" style="display:flex; flex-direction:column; gap:16px;"></div>
        </div>

        <div class="modal-footer" style="padding:14px 24px; border-top:1px solid var(--border); display:flex; gap:12px; justify-content:flex-end;">
          <button id="atm-cancel" class="btn btn-secondary" style="font-weight:600;">${typeof t === 'function' ? t('btn.cancel', 'Huỷ') : 'Cancel'}</button>
          <button id="atm-confirm" class="btn btn-primary" style="font-weight:600; background:#F97316; border-color:#F97316; color:#fff;">${typeof t === 'function' ? t('assign_task.start_task', 'Bắt đầu giao việc') : 'Start Task'}</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const trigger = modal.querySelector('.multiselect-trigger');
    const searchInput = modal.querySelector('.multiselect-search-input');
    const dropdownList = modal.querySelector('.multiselect-dropdown-list');
    const pillsContainer = modal.querySelector('.selected-pills');
    const assigneesContainer = modal.querySelector('#atm-assignees-container');

    const selectedEmployees = new Set();

    const resolvedOptions = employees.map(emp => {
      return {
        value: String(emp.employee_id || emp.email),
        label: typeof formatEmployeeLabel === 'function' ? formatEmployeeLabel(emp) : (emp.full_name || emp.email)
      };
    });

    const renderPills = () => {
      pillsContainer.innerHTML = '';
      const currentCardIds = Array.from(assigneesContainer.querySelectorAll('.assignee-card')).map(c => c.getAttribute('data-employee-id'));
      
      currentCardIds.forEach(id => {
        if (!selectedEmployees.has(id)) {
          const card = assigneesContainer.querySelector(`.assignee-card[data-employee-id="${id}"]`);
          if (card) card.remove();
        }
      });
      
      selectedEmployees.forEach(val => {
        const opt = resolvedOptions.find(o => o.value === val);
        const label = opt ? opt.label : val;
        
        const pill = document.createElement('span');
        pill.className = 'multiselect-pill';
        pill.style.cssText = 'display:inline-flex;align-items:center;gap:4px;background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:500;max-width:180px;white-space:nowrap;overflow:hidden;';
        pill.innerHTML = `
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">${escapeHTML(label)}</span>
          <span class="remove-pill-btn" style="cursor:pointer;font-weight:700;margin-left:4px;opacity:0.6;flex-shrink:0;" onmouseover="this.style.opacity=1" onmouseout="this.style.opacity=0.6">✕</span>
        `;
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
          card.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
              <span style="font-weight: 700; font-size: 13px; color: var(--text-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1; padding-right:8px;">👤 ${escapeHTML(label)}</span>
              <button type="button" class="remove-assignee-card-btn" style="background: none; border: none; cursor: pointer; color: #EF4444; padding: 2px; display: inline-flex; flex-shrink: 0;" title="Remove employee"><span class="material-symbols-rounded" style="font-size: 16px;">delete</span></button>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
              <div>
                <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">DEADLINE</label>
                <input type="date" class="assignee-deadline" min="${new Date().toISOString().split('T')[0]}" style="width:100%; padding:8px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; background:var(--bg-secondary); color:var(--text-primary);" />
              </div>

              <div>
                <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">TASK INFO LINK</label>
                <input type="text" class="assignee-info-link" style="width:100%; padding:8px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; background:var(--bg-secondary); color:var(--text-primary);" placeholder="https://example.com" />
              </div>
            </div>

            <div>
              <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">DESCRIPTION <span style="color:#EF4444;">*</span></label>
              <textarea class="assignee-description" style="width:100%; height:60px; padding:8px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; resize:none; background:var(--bg-secondary); color:var(--text-primary);" placeholder="Enter task description for this employee...">${escapeHTML(currentRecord.description || '')}</textarea>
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
          `;
          
          const fileInput = card.querySelector('.assignee-guide-file');
          const uploadBtn = card.querySelector('.assignee-upload-btn');
          const fileNameSpan = card.querySelector('.assignee-file-name');
          const fileB64Hidden = card.querySelector('.assignee-guide-file-b64');
          
          uploadBtn.addEventListener('click', () => fileInput.click());
          fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
              fileNameSpan.textContent = `${file.name}`;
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
        dropdownList.innerHTML = `<div style="padding:10px 12px;font-size:13px;color:#9CA3AF;text-align:center;">No matching employees found</div>`;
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
      if (!modal.contains(e.target)) {
        dropdownList.style.display = 'none';
      }
    };
    document.addEventListener('mousedown', triggerClickOutside);

    const closeAll = () => {
      document.removeEventListener('mousedown', triggerClickOutside);
      modal.remove();
      resolve(null);
    };

    modal.querySelector('#atm-close-x').addEventListener('click', closeAll);
    modal.querySelector('#atm-cancel').addEventListener('click', closeAll);

    modal.querySelector('#atm-confirm').addEventListener('click', () => {
      if (selectedEmployees.size === 0) {
        showToast("Vui lòng chọn ít nhất một nhân viên thực hiện (Assign to)", "warning");
        return;
      }

      const tasks = [];
      const cards = modal.querySelectorAll('.assignee-card');
      for (const card of cards) {
        const empId = card.getAttribute('data-employee-id');
        const desc = card.querySelector('.assignee-description').value.trim();
        if (!desc) {
          showToast("Vui lòng nhập mô tả công việc cho mỗi nhân viên", "warning");
          card.querySelector('.assignee-description').focus();
          return;
        }
        const deadline = card.querySelector('.assignee-deadline').value || null;
        const link = card.querySelector('.assignee-info-link').value.trim() || null;
        const fileB64 = card.querySelector('.assignee-guide-file-b64').value || null;
        const notes = card.querySelector('.assignee-info-notes').value.trim() || null;

        tasks.push({
          employee_id: empId,
          description: desc,
          deadline: deadline,
          task_info_link: link,
          task_info_guide_file: fileB64,
          task_info_notes: notes
        });
      }

      document.removeEventListener('mousedown', triggerClickOutside);
      modal.remove();
      resolve({ tasks });
    });
  });
}

/**
 * Opens the Assign Task modal from the child tab Add button.
 * Re-uses the same rich modal as the ACT-REQUEST-08 action,
 * but submits each task individually via POST /table/assigned_task
 * and then refreshes only the assigned_task child tab.
 */
window.openAddAssignedTaskFromChild = async function(requestId, parentModuleKey) {
  const record = (typeof currentRecord !== 'undefined' && currentRecord) ? currentRecord : { request_id: requestId };
  const result = await showAssignTaskModal(record);
  if (!result || !result.tasks || result.tasks.length === 0) return;

  const errors = [];
  for (const task of result.tasks) {
    try {
      await apiPost('/table/assigned_task?view=request', {
        request_id: requestId,
        employee_id: task.employee_id,
        description: task.description,
        deadline: task.deadline || null,
        task_info_link: task.task_info_link || null,
        task_info_guide_file: task.task_info_guide_file || null,
        task_info_notes: task.task_info_notes || null,
        status: 'Not started yet'
      });
    } catch (e) {
      errors.push(`${task.employee_id}: ${e.message}`);
    }
  }

  if (errors.length > 0) {
    showToast('Some tasks failed: ' + errors.join('; '), 'error');
  } else {
    showToast(`${result.tasks.length} task(s) assigned successfully!`, 'success');
  }

  // Refresh only the assigned_task child tab
  try {
    await loadChildTable('assigned_task', parentModuleKey, requestId);
  } catch (e) {
    console.warn('Failed to refresh assigned_task child tab:', e);
  }
};

function showUpdateTaskStatusModal(taskId) {
  return new Promise(async (resolve) => {
    let taskRecord = null;
    let reqRecord = null;
    try {
      taskRecord = await apiGet(`/table/assigned_task/${taskId}`);
      if (taskRecord && taskRecord.request_id) {
        reqRecord = await apiGet(`/table/request/${taskRecord.request_id}?pk=request_id`).catch(() => null);
      }
    } catch (e) {
      console.error("Failed to load task/request details:", e);
      showToast("Cannot load task details.", "error");
      return;
    }

    const userEmpId = (authUser.employee_id || '').toLowerCase();
    const userEmail = (authUser.email || '').toLowerCase();
    const isGlobalAdmin = authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN';

    let isRequestManager = false;
    if (reqRecord) {
      const srOwnerArr = Array.isArray(reqRecord.sr_owner)
        ? reqRecord.sr_owner.map(s => String(s).toLowerCase())
        : (reqRecord.sr_owner ? [String(reqRecord.sr_owner).toLowerCase()] : []);
      const policyLead = String(reqRecord.policy_lead || '').toLowerCase();
      if (srOwnerArr.includes(userEmpId) || srOwnerArr.includes(userEmail) || policyLead === userEmpId || policyLead === userEmail) {
        isRequestManager = true;
      }
    }

    const isAssignee = String(taskRecord.employee_id).toLowerCase() === userEmpId;
    const canEditComment = isRequestManager || isGlobalAdmin;
    const canEditReport = isAssignee;

    const existing = document.getElementById('update-task-status-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'update-task-status-modal';
    modal.className = 'modal-overlay open';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;z-index:9999;';

    const currentStatus = taskRecord.status || 'Not started yet';
    const currentReport = taskRecord.task_info_report || '';
    const currentComment = taskRecord.task_info_comment || '';

    modal.innerHTML = `
      <div class="modal" style="max-width:500px; width:95%; max-height:85vh; display:flex; flex-direction:column; background:var(--bg-secondary); border:1px solid var(--border); border-radius:12px; box-shadow:var(--shadow); font-family:'Inter', sans-serif;">
        <div class="modal-header" style="border-bottom:1px solid var(--border); padding:20px 24px;">
          <div>
            <h3 style="margin:0;font-size:18px;font-weight:700;color:var(--text-primary);display:flex;align-items:center;gap:8px;"><span class="material-symbols-rounded" style="color:#059669;">task_alt</span> Update Task Status</h3>
            <p style="margin:4px 0 0;font-size:12px;color:var(--text-muted);">Update your progress and status for task <strong>${taskId}</strong>.</p>
          </div>
          <button id="utsm-close-x" class="modal-close" style="color:var(--text-muted); background:none; border:none; cursor:pointer; font-size:20px; width:32px; height:32px; display:flex; align-items:center; justify-content:center; border-radius:6px;">✕</button>
        </div>

        <div class="modal-body" style="display:flex; flex-direction:column; gap:16px; padding:20px 24px; overflow-y:auto; flex:1;">
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">STATUS <span style="color:#EF4444;">*</span></label>
            <select id="utsm-status" class="form-input" style="width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:8px;font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;background:var(--bg-primary);color:var(--text-primary);">
              <option value="Not started yet" ${currentStatus === 'Not started yet' ? 'selected' : ''}>Not started yet</option>
              <option value="Processing" ${currentStatus === 'Processing' ? 'selected' : ''}>Processing</option>
              <option value="Completed" ${currentStatus === 'Completed' ? 'selected' : ''}>Completed</option>
            </select>
          </div>

          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">PROGRESS REPORT / NOTES (Assignee)</label>
            <textarea id="utsm-report" style="width:100%;height:80px;padding:10px 12px;border:1px solid var(--border);border-radius:8px;font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;resize:none;background:${canEditReport ? 'var(--bg-primary)' : 'var(--bg-hover)'};color:var(--text-primary);" ${canEditReport ? '' : 'readonly'} placeholder="${canEditReport ? 'Describe what you have done...' : 'No progress report submitted yet'}">${escapeHTML(currentReport)}</textarea>
          </div>

          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">EVALUATION / COMMENT (Request Manager)</label>
            <textarea id="utsm-comment" style="width:100%;height:80px;padding:10px 12px;border:1px solid var(--border);border-radius:8px;font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;resize:none;background:${canEditComment ? 'var(--bg-primary)' : 'var(--bg-hover)'};color:var(--text-primary);" ${canEditComment ? '' : 'readonly'} placeholder="${canEditComment ? 'Evaluate task completion or add comments...' : 'No evaluation/comments submitted yet'}">${escapeHTML(currentComment)}</textarea>
          </div>
        </div>

        <div class="modal-footer" style="padding:14px 24px; border-top:1px solid var(--border); display:flex; gap:12px; justify-content:flex-end;">
          <button id="utsm-cancel" class="btn btn-secondary" style="font-weight:600;">Cancel</button>
          <button id="utsm-confirm" class="btn btn-primary" style="font-weight:600; background:#059669; border-color:#059669; color:#fff; box-shadow:0 2px 4px rgba(5,150,105,0.2);">Save Changes</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const closeAll = () => {
      modal.remove();
      resolve(null);
    };

    modal.querySelector('#utsm-close-x').addEventListener('click', closeAll);
    modal.querySelector('#utsm-cancel').addEventListener('click', closeAll);

    modal.querySelector('#utsm-confirm').addEventListener('click', async () => {
      const statusVal = modal.querySelector('#utsm-status').value;
      const reportVal = modal.querySelector('#utsm-report').value.trim();
      const commentVal = modal.querySelector('#utsm-comment').value.trim();

      const payload = {
        status: statusVal
      };
      if (canEditReport) payload.task_info_report = reportVal;
      if (canEditComment) payload.task_info_comment = commentVal;

      try {
        showToast('Saving status...', 'info');
        await apiPut(`/table/assigned_task/${taskId}`, payload);
        showToast('Task status updated successfully!', 'success');
        modal.remove();
        
        if (currentView === 'detail' && currentModule === 'assigned_task') {
          await openDetailInternal('assigned_task', taskId, true);
        } else if (currentModule) {
          await refreshTableData(currentModule, true);
        }
        resolve(true);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

// The original showCustomConfirm has been removed to avoid conflicts with the Promise-based dynamic modal below.

window.executeAction = async function (actionId, moduleKey, pkVal) {
  if (actionId === 'update_task_status') {
    await showUpdateTaskStatusModal(pkVal);
    return;
  }
  let extraData = {};
  const mod = MODULES[moduleKey];
  const fields = mod ? (mod.fields || []) : [];

  // Custom handling for actions that require user input
  if (actionId === 'ACT-REQUEST-016') {
    let parentId = currentRecord && currentRecord.parent_request_id;
    if (!parentId && moduleKey === 'my_approval') {
      try {
        const childRecord = await apiGet(`/table/request/${pkVal}?pk=request_id`);
        parentId = childRecord && childRecord.parent_request_id;
      } catch (e) {
        console.warn('Could not resolve parent request for My Approval:', e);
      }
    }
    if (!parentId) {
      showToast('Main request not found for this payment request.', 'warning');
      return;
    }
    const hashParts = window.location.hash.replace('#', '').split('/');
    const prefix = hashParts[0] || 'request';
    window.location.hash = `#${prefix}/${parentId}`;
    return;
  } else if (actionId === 'ACT-REQUEST-01' || actionId === 'change_sr_owner') {
    // SR Owner is now a multiselect (TEXT[])
    let fieldConfig = fields.find(f => f.key === 'sr_owner');
    if (!fieldConfig) {
      fieldConfig = {
        key: 'sr_owner',
        label: 'SR Owner',
        type: 'multiselect',
        optionsFrom: 'employee',
        optionValue: 'email',
        optionLabel: 'full_name'
      };
    } else {
      // Force multiselect even if config says single select
      fieldConfig = { ...fieldConfig, type: 'multiselect' };
    }
    // Build default value from current sr_owner array
    const currentOwners = Array.isArray(currentRecord && currentRecord.sr_owner)
      ? currentRecord.sr_owner
      : (currentRecord && currentRecord.sr_owner ? [currentRecord.sr_owner] : []);
    // Fetch employees to build multiselect checkbox options
    const employeeList = await getSelectOptions('employee');
    const valKey = fieldConfig.optionValue || 'email';
    const labelKey = fieldConfig.optionLabel || 'full_name';
    // Build a multiselect config with resolved employee objects
    const multiFieldConfig = {
      key: 'sr_owner',
      label: 'SR Owner',
      type: 'multiselect',
      optionsFrom: 'employee',
      options: employeeList,
      optionValue: valKey,
      optionLabel: labelKey
    };
    // Build defaultValue as "[email1], [email2]" format for showCustomPrompt
    const defaultValue = currentOwners.map(e => `[${e}]`).join(', ');
    const newOwnerStr = await showCustomPrompt("Change SR Owner", "Please select new SR Owner(s):", defaultValue, "", multiFieldConfig);
    if (!newOwnerStr) return; // User cancelled
    // Parse back from "[email1], [email2]" to array
    const newOwnerArr = newOwnerStr
      .split(',')
      .map(s => s.trim().replace(/^\[|\]$/g, ''))
      .filter(Boolean);
    extraData.sr_owner = newOwnerArr;
  } else if (actionId === 'ACT-REQUEST-02') {
    let fieldConfig = fields.find(f => f.key === 'elements');
    if (!fieldConfig) {
      fieldConfig = {
        key: 'elements',
        label: 'Elements',
        type: 'multiselect',
        options: ['CONTRACT', 'PAYMENT', 'INVOICE', 'MTR', 'SERVICE', 'ASSET']
      };
    } else {
      fieldConfig = {
        ...fieldConfig,
        options: ['Contract', 'Payment', 'Invoice', 'MTR', 'Service', 'Asset']
      };
    }
    // Normalize currentRecord.elements to "[X], [Y]" format regardless of how it was stored
    const recordHasElements = currentRecord && currentRecord.elements && (!Array.isArray(currentRecord.elements) || currentRecord.elements.length > 0);
    let rawElements = recordHasElements ? currentRecord.elements : '';
    if (!rawElements && currentRecord && currentRecord.request_type) {
      if (!selectCache['policy'] || !selectCache['policy'].isFullList) {
        await getSelectOptions('policy').catch(() => { });
      }
      const parentPol = selectCache['policy'] ? selectCache['policy'].find(p => String(p.policy_id) === String(currentRecord.request_type)) : null;
      if (parentPol && parentPol.elements) {
        rawElements = parentPol.elements;
      }
    }
    let defaultValue = '';
    if (rawElements) {
      let parsed = [];
      if (Array.isArray(rawElements)) {
        // Already a JS array (e.g. from JSONB column)
        parsed = rawElements;
      } else if (typeof rawElements === 'string') {
        const trimmed = rawElements.trim();
        if (trimmed.startsWith('[') && trimmed.includes('"')) {
          // JSON array string like ["CONTRACT","EXPENSE"]
          try { parsed = JSON.parse(trimmed); } catch (e) { parsed = []; }
        } else {
          // "[CONTRACT], [EXPENSE]" or "CONTRACT, EXPENSE" format
          parsed = trimmed.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
        }
      }
      // Rebuild into the "[X], [Y]" format that showCustomPrompt multiselect uses
      defaultValue = parsed.map(s => `[${s.toUpperCase()}]`).join(', ');
    }
    const elements = await showCustomPrompt("Elements", "Please select elements:", defaultValue, "", fieldConfig);
    if (!elements) return;
    extraData.elements = elements;
  } else if (actionId === 'ACT-REQUEST-03' || actionId === 'ACT-REQUEST-03-RE') {
    let participants = [];
    try {
      const res = await apiGet(`/actions/request/${pkVal}/participants`);
      participants = res.data || [];
    } catch (e) {
      console.error("Failed to load participants:", e);
    }
    if (participants.length === 0) {
      showToast(t('rating.no_matching', 'Không tìm thấy người tham gia khả dụng để đánh giá'), "error");
      return;
    }

    let existingRatings = [];
    if (actionId === 'ACT-REQUEST-03-RE') {
      try {
        const res = await apiGet(`/actions/request/${pkVal}/my-ratings`);
        existingRatings = res.data || [];
      } catch (e) {
        console.error("Failed to load existing ratings:", e);
      }
    }

    const result = await showMultiRatingModal(
      actionId === 'ACT-REQUEST-03' ? t('rating.title', "Đánh giá yêu cầu") : t('rating.rate_again', "Chỉnh sửa Đánh giá"),
      participants,
      existingRatings
    );
    if (!result) return;
    extraData = result;
  } else if (actionId === 'ACT-SUPPORT-03' || actionId === 'ACT-SUPPORT-03-RE' || actionId === 'ACT-REQUEST-06') {
    const isNew = actionId === 'ACT-SUPPORT-03' || actionId === 'ACT-REQUEST-06';
    const ratingObj = await showRatingModal(isNew ? "Rate Request" : "Rate Request Again");
    if (!ratingObj) return;
    extraData.rating = ratingObj;
  } else if (actionId === 'ACT-REQUEST-04') {
    const fieldConfig = {
      key: 'process_status',
      label: 'Process Status',
      type: 'select',
      options: ['Not started yet', 'Processing', 'Completed']
    };
    const currentProcessStatus = currentRecord && currentRecord.process_status ? currentRecord.process_status : '';
    const pStatus = await showCustomPrompt("Re-update Process Status", "Please select new process status:", currentProcessStatus, "", fieldConfig);
    if (!pStatus) return;
    extraData.process_status = pStatus;
  } else if (actionId === 'split_payment' || actionId === 'allocate_contract' || actionId === 'allocate_invoice') {
    await openAllocateProgramModal(moduleKey, pkVal);
    return;
  } else if (actionId === 'payment_paid' || actionId === 'payment_change_mtr') {
    // Lấy danh sách MTR thuộc account của payment này
    let mtrList = [];
    try {
      const mtrRes = await apiGet(`/actions/payment/${pkVal}/mtrs`);
      mtrList = (mtrRes && mtrRes.data) ? mtrRes.data : [];
    } catch (e) {
      console.warn('Could not fetch MTRs for payment:', e);
    }

    // Build danh sách options cho dropdown MTR (bổ sung Tên Account ở đầu để dễ tìm kiếm)
    const mtrOptions = mtrList.map(m => {
      const accName = m.account_name || m.account || '';
      return {
        value: m.transaction_id,
        label: `${accName} | ${m.description || m.transaction_id} | ${m.transaction_type || ''} | ${formatNumber(m.amount) || ''} ${m.currency || ''} | ${m.transaction_date ? m.transaction_date.slice(0, 10) : 'No date'}`,
        transaction_date: m.transaction_date
      };
    });

    // Hiện modal chọn MTR + payment_date
    const result = await showPaymentPaidModal(mtrOptions, currentRecord, actionId === 'payment_change_mtr');
    if (!result) return; // User cancelled

    extraData.transaction_id = result.transaction_id;
    if (result.payment_date) extraData.payment_date = result.payment_date;
  } else if (actionId === 'ACT-REQUEST-08' && currentRecord) {
    let activeElements = [];
    let elementsVal = currentRecord.elements || currentRecord.policy_elements;
    if (!elementsVal && currentRecord.request_type) {
      const policy = (typeof requestPolicies !== 'undefined') ? requestPolicies.find(p => String(p.policy_id) === String(currentRecord.request_type)) : null;
      if (policy) elementsVal = policy.elements;
    }
    if (elementsVal) {
      if (Array.isArray(elementsVal)) {
        activeElements = elementsVal.map(s => String(s).replace(/^\[|\]$/g, '').trim().toUpperCase());
      } else if (typeof elementsVal === 'string') {
        activeElements = elementsVal.split(',').map(s => String(s).trim().replace(/^\[|\]$/g, '').toUpperCase()).filter(Boolean);
      }
    }

    if (activeElements.includes('ASSIGN_TASK')) {
      const result = await showAssignTaskModal(currentRecord);
      if (!result) return; // User cancelled
      extraData = { ...result };
    } else {
      const confirmed = await showCustomConfirm("Confirm Execution", "Are you sure you want to execute this action?");
      if (!confirmed) return;
    }
  } else {
    // For automated actions, just ask for confirmation
    const confirmed = await showCustomConfirm("Confirm Execution", "Are you sure you want to execute this action?");
    if (!confirmed) return;
  }

  try {
    showToast('Executing action...', 'info');
    const resolvedTable = (mod && mod.writeTable) ? mod.writeTable : (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey) ? 'request' : moduleKey);
    await apiPost(`/actions/execute`, {
      action_id: actionId,
      table_name: resolvedTable,
      record_id: pkVal,
      view: moduleKey,
      data: extraData
    });
    showToast('Action executed successfully!', 'success');

    // Clear DOM cache pane for this module to force reload on next navigation
    const cachedPane = document.getElementById('pane-' + moduleKey);
    if (cachedPane) cachedPane.dataset.dirty = 'true';
    if (moduleKey === 'request') {
      ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
        const p = document.getElementById('pane-' + v);
        if (p) p.dataset.dirty = 'true';
      });
    } else if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
      const p = document.getElementById('pane-request');
      if (p) p.dataset.dirty = 'true';
      ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
        if (v !== moduleKey) {
          const p2 = document.getElementById('pane-' + v);
          if (p2) p2.dataset.dirty = 'true';
        }
      });
    }

    if (window.__rowActionContext && window.__rowActionContext.moduleKey === moduleKey) {
      if (window.__rowActionContext.view === 'dashboard' && ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
        await loadDashboardView(moduleKey);
      } else if (window.__rowActionContext.view === 'table') {
        await refreshTableData(moduleKey, true);
      } else {
        await openDetailInternal(moduleKey, pkVal, true);
      }
    } else {
      // Refresh the detail view to reflect updated state
      await openDetailInternal(moduleKey, pkVal, true);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function buildCmsTenantInfoDetailHTML(record) {
  const currentPlanLabel = typeof t === 'function' ? t('seat.current_plan', 'Gói dịch vụ hiện tại').toUpperCase() : 'GÓI DỊCH VỤ HIỆN TẠI';
  const planDefaultName = typeof t === 'function' ? t('nav.cms_tenant_info', 'Gói dịch vụ') : 'Gói dịch vụ';
  const nextPaymentLabel = typeof t === 'function' ? t('col.next_payment_date', 'Hạn thanh toán kế tiếp') : 'Hạn thanh toán kế tiếp';
  const unknownLabel = typeof t === 'function' ? t('val.unknown', 'Không xác định') : 'Không xác định';
  const billingCycleLabel = typeof t === 'function' ? t('col.billing_cycle', 'Chu kỳ thanh toán') : 'Chu kỳ thanh toán';
  const loadingLabel = typeof t === 'function' ? t('detail.loading', 'Đang tính toán...') : 'Đang tính toán...';

  const userSeatsLabel = typeof t === 'function' ? t('seat.user_seats_title', 'Tài khoản đăng nhập (Seats)') : 'Tài khoản đăng nhập (Seats)';
  const empScaleLabel = typeof t === 'function' ? t('module.employee.title', 'Quy mô nhân sự tối đa') : 'Quy mô nhân sự tối đa';
  const storageLabel = typeof t === 'function' ? t('nav.request_activity_log', 'Dung lượng lưu trữ') : 'Dung lượng lưu trữ';
  const featuresLabel = typeof t === 'function' ? t('module.cms_tenant_info.title', 'Thông số chi tiết gói dịch vụ') : 'Thông số chi tiết gói dịch vụ';

  return `
    <div class="view active cms_tenant_info-detail" id="view-cms_tenant_info-detail" style="display: flex; flex-direction: column; height: 100%; overflow: hidden; font-family: 'Inter', sans-serif; background: #F8FAFC;">
      <div class="cms-tenant-info-container" style="display:flex; flex-direction:column; gap:24px; padding:24px; overflow-y:auto; height:100%; box-sizing:border-box;">
        
        <!-- Header Card -->
        <div style="background: linear-gradient(135deg, #1E3A8A, #3B82F6); color: white; padding: 24px; border-radius: 12px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.15);">
          <div>
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #93C5FD; margin-bottom: 4px;">${currentPlanLabel}</div>
            <h1 style="font-size: 26px; font-weight: 800; margin: 0; display: flex; align-items: center; gap: 12px;">
              ${escapeHTML(record.plan_name || planDefaultName)}
              <span style="font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; background: rgba(255,255,255,0.2); color: #fff; text-transform: uppercase;">
                ${escapeHTML(record.subscription_status || 'Active')}
              </span>
            </h1>
            <div style="font-size: 13px; margin-top: 8px; color: #E0F2FE;">
              ${nextPaymentLabel}: <strong>${record.next_payment_date ? new Date(record.next_payment_date).toLocaleDateString() : unknownLabel}</strong>
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 28px; font-weight: 800;">${formatNumber(parseFloat(record.last_billing_amount || 0))} VND</div>
            <div style="font-size: 11px; color: #93C5FD; font-weight: 600; text-transform: uppercase;">${billingCycleLabel}: ${escapeHTML(record.billing_status || 'Tháng')}</div>
          </div>
        </div>

        <!-- Resource Usage Grid -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px;">
          
          <!-- User Seats -->
          <div class="card" style="background:#fff; border:1px solid #E5E7EB; border-radius:12px; padding:20px; display:flex; flex-direction:column; gap:12px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:700; color:#334155; font-size:14px; display:flex; align-items:center; gap:8px;">
                <span class="material-symbols-rounded" style="color:#3B82F6; font-size:18px;">key</span>
                ${userSeatsLabel}
              </span>
              <span id="seat-badge" style="font-weight:800; color:#0F172A; font-size:13px;">${loadingLabel}</span>
            </div>
            <div style="height:8px; background:#F1F5F9; border-radius:4px; overflow:hidden;">
              <div id="seat-progress" style="height:100%; width:0%; background:#3B82F6; transition:width 0.4s ease, background-color 0.3s;"></div>
            </div>
            <div id="seat-warning" style="font-size:12px; color:#64748B;">
              ${loadingLabel}
            </div>
          </div>

          <!-- Employee Scale -->
          <div class="card" style="background:#fff; border:1px solid #E5E7EB; border-radius:12px; padding:20px; display:flex; flex-direction:column; gap:12px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:700; color:#334155; font-size:14px; display:flex; align-items:center; gap:8px;">
                <span class="material-symbols-rounded" style="color:#10B981; font-size:18px;">groups</span>
                ${empScaleLabel}
              </span>
              <span id="employee-badge" style="font-weight:800; color:#0F172A; font-size:13px;">${loadingLabel}</span>
            </div>
            <div style="height:8px; background:#F1F5F9; border-radius:4px; overflow:hidden;">
              <div id="employee-progress" style="height:100%; width:0%; background:#10B981; transition:width 0.4s ease, background-color 0.3s;"></div>
            </div>
            <div id="employee-warning" style="font-size:12px; color:#64748B;">
              ${loadingLabel}
            </div>
          </div>

          <!-- Storage Size -->
          <div class="card" style="background:#fff; border:1px solid #E5E7EB; border-radius:12px; padding:20px; display:flex; flex-direction:column; gap:12px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:700; color:#334155; font-size:14px; display:flex; align-items:center; gap:8px;">
                <span class="material-symbols-rounded" style="color:#F59E0B; font-size:18px;">database</span>
                ${storageLabel}
              </span>
              <span id="storage-badge" style="font-weight:800; color:#0F172A; font-size:13px;">${loadingLabel}</span>
            </div>
            <div style="height:8px; background:#F1F5F9; border-radius:4px; overflow:hidden;">
              <div id="storage-progress" style="height:100%; width:0%; background:#F59E0B; transition:width 0.4s ease, background-color 0.3s;"></div>
            </div>
            <div id="storage-warning" style="font-size:12px; color:#64748B;">
              ${loadingLabel}
            </div>
          </div>

        </div>

        <!-- Detailed Plan Features -->
        <div class="card" style="background:#fff; border:1px solid #E5E7EB; border-radius:12px; padding:24px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
          <h2 style="font-size:16px; font-weight:800; margin:0 0 16px; color:#1E293B; border-bottom:1px solid #F1F5F9; padding-bottom:12px; display:flex; align-items:center; gap:8px;">
            <span class="material-symbols-rounded" style="color:#6366F1;">verified</span>
            ${featuresLabel}
          </h2>
          
          <div id="features-list-grid" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:16px;">
            <div style="color:#64748B; font-style:italic;">${loadingLabel}</div>
          </div>
        </div>

      </div>
    </div>
  `;
}

async function loadTenantStatusStats() {
  try {
    const status = await apiGet('/system-status');

    // 1. Update Seats
    const seatsCount = status.activeUsers.count;
    const seatsLimit = status.activeUsers.limit;
    const seatsPercent = Math.min(status.activeUsers.percentage, 100);
    const seatsBadge = document.getElementById('seat-badge');
    const seatsBar = document.getElementById('seat-progress');
    const seatsWarn = document.getElementById('seat-warning');

    if (seatsBadge) {
      const accountsText = typeof t === 'function' ? t('nav.account', 'tài khoản') : 'tài khoản';
      const unlimitedText = typeof t === 'function' ? t('seat.unlimited', 'Không giới hạn') : 'Không giới hạn';
      seatsBadge.textContent = seatsLimit > 0 ? `${seatsCount} / ${seatsLimit} ${accountsText}` : `${seatsCount} / ${unlimitedText}`;
    }
    if (seatsBar) {
      seatsBar.style.width = `${seatsLimit > 0 ? seatsPercent : 10}%`;
      if (seatsLimit > 0 && seatsPercent >= 100) seatsBar.style.backgroundColor = '#EF4444';
      else if (seatsLimit > 0 && seatsPercent >= 90) seatsBar.style.backgroundColor = '#F59E0B';
      else seatsBar.style.backgroundColor = '#3B82F6';
    }
    if (seatsWarn) {
      const userList = status.activeUsers.list || [];
      const viewListText = typeof t === 'function' ? t('seat.user_seats_title', 'Xem danh sách tài khoản') : 'Xem danh sách tài khoản';
      const deactivateBtnText = typeof t === 'function' ? t('seat.deactivate_action', 'Tắt App') : 'Tắt App';
      const statusActiveText = typeof t === 'function' ? t('seat.status_active', 'Active') : 'Active';

      const userListHTML = userList.length > 0 ? `
        <details style="margin-top: 8px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 8px;">
          <summary style="font-size: 11px; font-weight: 600; color: #475569; cursor: pointer; display: flex; align-items: center; gap: 4px; user-select: none;">
            <span class="material-symbols-rounded" style="font-size: 15px;">list</span>
            ${viewListText} (${userList.length})
          </summary>
          <div style="margin-top: 8px; display: flex; flex-direction: column; gap: 6px; max-height: 120px; overflow-y: auto; font-size: 11px;">
            ${userList.map(u => `
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 8px; background: #fff; border: 1px solid #F1F5F9; border-radius: 6px; gap: 8px;">
                <div style="text-align: left; flex: 1; min-width: 0;">
                  <strong style="color: #1E293B; font-size: 12px; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(u.full_name || u.username)}</strong>
                  <div style="color: #64748B; font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(u.email || '')} | ${escapeHTML(u.role || '')}</div>
                </div>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <button class="btn btn-sm" onclick="deactivateSeatUser('${u.employee_id}', '${escapeHTML(u.full_name || u.username).replace(/'/g, "\\'")}')" style="font-size: 10px; padding: 3px 6px; border-radius: 4px; border: 1px solid #EF4444; color: #EF4444; background: transparent; cursor: pointer; font-weight: 600; display: inline-flex; align-items: center; gap: 2px;">
                    <span class="material-symbols-rounded" style="font-size: 12px;">person_off</span> ${deactivateBtnText}
                  </button>
                  <span style="font-size: 9px; font-weight: 700; padding: 2px 6px; border-radius: 9999px; background: #E0F2FE; color: #0369A1; text-transform: uppercase; white-space: nowrap;">
                    ${statusActiveText}
                  </span>
                </div>
              </div>
            `).join('')}
          </div>
        </details>
      ` : '';

      if (seatsLimit > 0 && seatsCount >= seatsLimit) {
        const warnLimitExceeded = typeof t === 'function' ? t('employee.error.seat_limit_exceeded', '⚠️ Đã đạt giới hạn tài khoản đăng nhập của gói.') : '⚠️ Đã đạt giới hạn tài khoản đăng nhập của gói.';
        seatsWarn.innerHTML = `
          <span style="color:#EF4444; font-weight:600;">${warnLimitExceeded}</span>
          ${userListHTML}
        `;
      } else if (seatsLimit > 0 && seatsPercent >= 90) {
        const warnNearLimit = typeof t === 'function' ? t('seat.usage_percent_warn', '⚠️ Đã dùng hết {{percent}}% số lượng tài khoản cho phép.').replace('{{percent}}', seatsPercent.toFixed(0)) : `⚠️ Đã dùng hết ${seatsPercent.toFixed(0)}% số lượng tài khoản cho phép.`;
        seatsWarn.innerHTML = `
          <span style="color:#F59E0B; font-weight:600;">${warnNearLimit}</span>
          ${userListHTML}
        `;
      } else {
        const descText = typeof t === 'function' ? t('seat.used_desc', 'Chỉ các tài khoản được bật "Đăng nhập app" mới được tính là 1 seat sử dụng.') : 'Chỉ các tài khoản được bật "Đăng nhập app" mới được tính là 1 seat sử dụng.';
        seatsWarn.innerHTML = `
          <span>${descText}</span>
          ${userListHTML}
        `;
      }
    }

    // 2. Update Employee Scale
    const empCount = status.employees.count;
    const empLimit = status.employees.limit;
    const empPercent = Math.min(status.employees.percentage, 100);
    const empBadge = document.getElementById('employee-badge');
    const empBar = document.getElementById('employee-progress');
    const empWarn = document.getElementById('employee-warning');

    if (empBadge) {
      const empLabelText = typeof t === 'function' ? t('nav.employee', 'nhân sự') : 'nhân sự';
      const unlimitedText = typeof t === 'function' ? t('seat.unlimited', 'Không giới hạn') : 'Không giới hạn';
      empBadge.textContent = empLimit > 0 ? `${empCount} / ${empLimit} ${empLabelText}` : `${empCount} / ${unlimitedText}`;
    }
    if (empBar) {
      empBar.style.width = `${empLimit > 0 ? empPercent : 10}%`;
      if (empLimit > 0 && empPercent >= 100) empBar.style.backgroundColor = '#EF4444';
      else if (empLimit > 0 && empPercent >= 90) empBar.style.backgroundColor = '#F59E0B';
      else empBar.style.backgroundColor = '#10B981';
    }
    if (empWarn) {
      if (empLimit > 0 && empCount >= empLimit) {
        const warnExceeded = typeof t === 'function' ? t('employee.error.scale_limit_exceeded', '⚠️ Đã đạt giới hạn quy mô nhân sự của gói dịch vụ.') : '⚠️ Đã đạt giới hạn quy mô nhân sự của gói dịch vụ.';
        empWarn.innerHTML = `<span style="color:#EF4444; font-weight:600;">${warnExceeded}</span>`;
      } else if (empLimit > 0 && empPercent >= 90) {
        const warnNearLimit = typeof t === 'function' ? t('employee.scale_percent_warn', '⚠️ Quy mô nhân sự đã đạt {{percent}}% giới hạn gói.').replace('{{percent}}', empPercent.toFixed(0)) : `⚠️ Quy mô nhân sự đã đạt ${empPercent.toFixed(0)}% giới hạn gói.`;
        empWarn.innerHTML = `<span style="color:#F59E0B; font-weight:600;">${warnNearLimit}</span>`;
      } else {
        const descText = typeof t === 'function' ? t('employee.scale_desc', 'Tổng quy mô hồ sơ nhân sự (đang hoạt động) được tạo trong cơ sở dữ liệu.') : 'Tổng quy mô hồ sơ nhân sự (đang hoạt động) được tạo trong cơ sở dữ liệu.';
        empWarn.textContent = descText;
      }
    }

    // 3. Update Storage
    const storageUsed = status.storage.usedBytes;
    const storageLimit = status.storage.limitBytes;
    const storageLimitGb = status.storage.limitGb;
    const storagePercent = Math.min(status.storage.percentage, 100);
    const storageBadge = document.getElementById('storage-badge');
    const storageBar = document.getElementById('storage-progress');
    const storageWarn = document.getElementById('storage-warning');

    const formatBytes = (bytes) => {
      if (bytes === 0) return '0 Bytes';
      const k = 1024;
      const sizes = ['Bytes', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    if (storageBadge) {
      storageBadge.textContent = storageLimitGb > 0 ? `${formatBytes(storageUsed)} / ${storageLimitGb} GB` : `${formatBytes(storageUsed)} / Theo yêu cầu`;
    }
    if (storageBar) {
      storageBar.style.width = `${storageLimitGb > 0 ? storagePercent : 10}%`;
      if (storageLimitGb > 0 && storagePercent >= 100) storageBar.style.backgroundColor = '#EF4444';
      else if (storageLimitGb > 0 && storagePercent >= 90) storageBar.style.backgroundColor = '#F59E0B';
      else storageBar.style.backgroundColor = '#F59E0B';
    }
    if (storageWarn) {
      const dbStr = formatBytes(status.storage.dbBytes);
      const uploadStr = formatBytes(status.storage.uploadsBytes);
      const codeStr = formatBytes(status.storage.codeBytes || 0);

      const cleanupTitle = typeof t === 'function' ? t('seat.cleanup_title', 'Dọn dẹp lịch sử hoạt động (Audit Logs)') : 'Dọn dẹp lịch sử hoạt động (Audit Logs)';
      const cleanupFrom = typeof t === 'function' ? t('seat.cleanup_from', 'Từ ngày:') : 'Từ ngày:';
      const cleanupTo = typeof t === 'function' ? t('seat.cleanup_to', 'Đến ngày:') : 'Đến ngày:';
      const cleanupExecute = typeof t === 'function' ? t('seat.cleanup_execute', 'Thực hiện xóa') : 'Thực hiện xóa';
      const cleanupNote = typeof t === 'function' ? t('seat.cleanup_note', '* Để trống cả hai ô ngày nếu muốn xóa sạch toàn bộ lịch sử hệ thống (Truncate).') : '* Để trống cả hai ô ngày nếu muốn xóa sạch toàn bộ lịch sử hệ thống (Truncate).';

      const cleanupButtonHTML = `
        <div style="margin-top: 12px; background: #FFF5F5; border: 1px solid #FCA5A5; border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 8px; text-align: left;">
          <div style="font-weight: 700; color: #DC2626; font-size: 12px; display: flex; align-items: center; gap: 4px;">
            <span class="material-symbols-rounded" style="font-size: 16px; color: #DC2626;">delete_sweep</span>
            ${cleanupTitle}
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
            <div style="display: flex; align-items: center; gap: 4px; font-size: 11px; color: #475569;">
              <span>${cleanupFrom}</span>
              <input type="date" id="cleanup-start-date" style="padding: 4px 8px; border: 1px solid #D1D5DB; border-radius: 4px; font-size: 11px; font-family: inherit;" />
            </div>
            <div style="display: flex; align-items: center; gap: 4px; font-size: 11px; color: #475569;">
              <span>${cleanupTo}</span>
              <input type="date" id="cleanup-end-date" style="padding: 4px 8px; border: 1px solid #D1D5DB; border-radius: 4px; font-size: 11px; font-family: inherit;" />
            </div>
            <button class="btn btn-sm" onclick="executeCleanupLogs()" style="font-size: 11px; padding: 5px 12px; border-radius: 4px; border: none; background: #DC2626; color: #FFF; font-weight: 600; cursor: pointer; transition: all 0.2s; display: inline-flex; align-items: center; gap: 4px;">
              ${cleanupExecute}
            </button>
          </div>
          <div style="font-size: 10px; color: #991B1B; font-style: italic;">${cleanupNote}</div>
        </div>
      `;

      if (storageLimitGb > 0 && storageUsed >= storageLimit) {
        const warnFull = typeof t === 'function' ? t('storage.full_warning', '⚠️ Bộ nhớ đã đầy ({{percent}}%). Vui lòng dọn dẹp hoặc nâng cấp gói.').replace('{{percent}}', storagePercent.toFixed(0)) : `⚠️ Bộ nhớ đã đầy (${storagePercent.toFixed(0)}%). Vui lòng dọn dẹp hoặc nâng cấp gói.`;
        storageWarn.innerHTML = `
          <span style="color:#EF4444; font-weight:600;">${warnFull}</span><br/>
          <span style="font-size:11px; color:#475569;">CSDL: ${dbStr} | File: ${uploadStr} | Mã nguồn: ${codeStr}</span>
          ${cleanupButtonHTML}
        `;
      } else if (storageLimitGb > 0 && storagePercent >= 80) {
        const warnNearFull = typeof t === 'function' ? t('storage.near_full_warning', '⚠️ Bộ nhớ sắp đầy ({{percent}}%).').replace('{{percent}}', storagePercent.toFixed(0)) : `⚠️ Bộ nhớ sắp đầy (${storagePercent.toFixed(0)}%).`;
        storageWarn.innerHTML = `
          <span style="color:#F59E0B; font-weight:600;">${warnNearFull}</span><br/>
          <span style="font-size:11px; color:#475569;">CSDL: ${dbStr} | File: ${uploadStr} | Mã nguồn: ${codeStr}</span>
          ${cleanupButtonHTML}
        `;
      } else {
        const descText = typeof t === 'function' ? t('storage.used_breakdown', 'Dung lượng đã dùng: CSDL: <strong>{{dbStr}}</strong> | File: <strong>{{uploadStr}}</strong> | Code: <strong>{{codeStr}}</strong>').replace('{{dbStr}}', dbStr).replace('{{uploadStr}}', uploadStr).replace('{{codeStr}}', codeStr) : `Dung lượng đã dùng: CSDL: <strong>${dbStr}</strong> | File: <strong>${uploadStr}</strong> | Code: <strong>${codeStr}</strong>`;
        storageWarn.innerHTML = `
          ${descText}
          ${cleanupButtonHTML}
        `;
      }
    }

    // 4. Render Plan Features list
    const features = status.features || {};
    const featuresListGrid = document.getElementById('features-list-grid');
    if (featuresListGrid) {
      const renderFeatureItem = (icon, titleKey, defaultTitle, value) => {
        const title = typeof t === 'function' ? t(titleKey, defaultTitle) : defaultTitle;
        return `
          <div style="display:flex; align-items:center; gap:12px; background:#F8FAFC; border:1px solid #F1F5F9; border-radius:8px; padding:12px;">
            <span class="material-symbols-rounded" style="color:#6366F1; font-size:20px;">${icon}</span>
            <div>
              <div style="font-size:11px; font-weight:600; color:#64748B; text-transform:uppercase;">${title}</div>
              <div style="font-size:13px; font-weight:700; color:#1E293B; margin-top:2px;">${value}</div>
            </div>
          </div>
        `;
      };

      const yesVal = typeof t === 'function' ? t('seat.feature.supported', '✅ Hỗ trợ') : '✅ Hỗ trợ';
      const noVal = typeof t === 'function' ? t('seat.feature.not_supported', '❌ Không hỗ trợ') : '❌ Không hỗ trợ';
      const noneText = typeof t === 'function' ? t('seat.feature.none', 'Không') : 'Không';

      const items = [];
      items.push(renderFeatureItem('security', 'seat.feature.sso', 'Đăng nhập một lần (SSO)', features.sso ? yesVal : noVal));
      items.push(renderFeatureItem('phone_iphone', 'seat.feature.mobile_app', 'Mobile App', features.mobile_app ? yesVal : noVal));
      items.push(renderFeatureItem('psychology', 'seat.feature.ai', 'Tích hợp Trí tuệ nhân tạo (AI)', features.ai_integration ? yesVal : noVal));
      items.push(renderFeatureItem('cloud_download', 'seat.feature.backup', 'Sao lưu dữ liệu tự động', features.backup || noneText));
      items.push(renderFeatureItem('support_agent', 'seat.feature.support', 'Hỗ trợ kỹ thuật', features.tech_support || 'Support Portal'));
      items.push(renderFeatureItem('speed', 'seat.feature.sla', 'Mức độ sẵn sàng hệ thống (SLA)', features.sla || 'Best Effort'));
      items.push(renderFeatureItem('palette', 'seat.feature.branding', 'Thương hiệu riêng (Custom Branding)', features.custom_branding ? yesVal : noVal));
      items.push(renderFeatureItem('history', 'seat.feature.audit_log', 'Xem lịch sử hoạt động (Audit log)', features.audit_log || noneText));
      items.push(renderFeatureItem('export_notes', 'seat.feature.export', 'Xuất file báo cáo (Data Export)', features.data_export || 'CSV'));
      items.push(renderFeatureItem('school', 'seat.feature.training', 'Đào tạo & Hướng dẫn sử dụng', features.training || 'Self-learning'));

      const configDaysVal = features.free_custom_config_mandays
        ? (typeof t === 'function' ? t('seat.feature.days_per_year', '{{days}} ngày/năm').replace('{{days}}', features.free_custom_config_mandays) : `${features.free_custom_config_mandays} ngày/năm`)
        : noneText;
      items.push(renderFeatureItem('build', 'seat.feature.config_days', 'Hạn mức cấu hình miễn phí', configDaysVal));

      featuresListGrid.innerHTML = items.join('');
    }
  } catch (e) {
    console.error('Failed to load tenant status stats:', e);
  }
}

async function executeCleanupLogs() {
  const startDate = document.getElementById('cleanup-start-date').value;
  const endDate = document.getElementById('cleanup-end-date').value;

  let confirmMsg = '';
  if (startDate && endDate) {
    const tpl = typeof t === 'function' ? t('seat.cleanup_confirm_range', 'Bạn có chắc chắn muốn xóa lịch sử hoạt động (Audit Logs) từ ngày {{start}} đến ngày {{end}}?') : 'Bạn có chắc chắn muốn xóa lịch sử hoạt động (Audit Logs) từ ngày {{start}} đến ngày {{end}}?';
    confirmMsg = tpl.replace('{{start}}', startDate).replace('{{end}}', endDate);
  } else if (startDate) {
    const tpl = typeof t === 'function' ? t('seat.cleanup_confirm_start', 'Bạn có chắc chắn muốn xóa lịch sử hoạt động (Audit Logs) từ ngày {{start}} trở đi?') : 'Bạn có chắc chắn muốn xóa lịch sử hoạt động (Audit Logs) từ ngày {{start}} trở đi?';
    confirmMsg = tpl.replace('{{start}}', startDate);
  } else if (endDate) {
    const tpl = typeof t === 'function' ? t('seat.cleanup_confirm_end', 'Bạn có chắc chắn muốn xóa lịch sử hoạt động (Audit Logs) đến ngày {{end}}?') : 'Bạn có chắc chắn muốn xóa lịch sử hoạt động (Audit Logs) đến ngày {{end}}?';
    confirmMsg = tpl.replace('{{end}}', endDate);
  } else {
    confirmMsg = typeof t === 'function' ? t('seat.cleanup_confirm_all', 'Bạn có chắc chắn muốn xóa lịch sử hoạt động (Audit Logs) TOÀN BỘ hệ thống (Hành động này sẽ làm sạch hoàn toàn bảng)?') : 'Bạn có chắc chắn muốn xóa lịch sử hoạt động (Audit Logs) TOÀN BỘ hệ thống (Hành động này sẽ làm sạch hoàn toàn bảng)?';
  }

  const warningSuffix = typeof t === 'function' ? t('seat.cleanup_confirm_warning', '\nHành động này không thể hoàn tác.') : '\nHành động này không thể hoàn tác.';
  if (confirm(confirmMsg + warningSuffix)) {
    try {
      const res = await apiPost('/system-status/cleanup-logs', { startDate, endDate });
      if (res && res.success) {
        const successMsg = typeof t === 'function' ? t('seat.cleanup_success', 'Đã dọn dẹp lịch sử hoạt động thành công.') : 'Đã dọn dẹp lịch sử hoạt động thành công.';
        showToast(successMsg, 'success');
        loadTenantStatusStats(); // Reload statistics
      } else {
        const failedMsg = typeof t === 'function' ? t('seat.cleanup_failed', 'Dọn dẹp thất bại') : 'Dọn dẹp thất bại';
        showToast(res.error || failedMsg, 'error');
      }
    } catch (e) {
      showToast(e.message || 'Lỗi kết nối hệ thống', 'error');
    }
  }
}
window.executeCleanupLogs = executeCleanupLogs;

async function deactivateSeatUser(empId, name) {
  const confirmTpl = typeof t === 'function' ? t('seat.deactivate_confirm', 'Bạn có chắc chắn muốn hủy kích hoạt (Tắt App) cho nhân viên "{{name}}" không?') : 'Bạn có chắc chắn muốn hủy kích hoạt (Tắt App) cho nhân viên "{{name}}" không?';
  const confirmMsg = confirmTpl.replace('{{name}}', name);
  if (confirm(confirmMsg)) {
    try {
      const res = await apiPost(`/employees/${empId}/deactivate`);
      if (res && res.success) {
        const successMsg = typeof t === 'function' ? t('seat.deactivate_success', 'Đã hủy kích hoạt tài khoản thành công.') : 'Đã hủy kích hoạt tài khoản thành công.';
        showToast(successMsg, 'success');
        loadTenantStatusStats(); // Reload statistics
      } else {
        showToast(res.error || 'Thực hiện thất bại', 'error');
      }
    } catch (e) {
      showToast(e.message || 'Lỗi kết nối hệ thống', 'error');
    }
  }
}
window.deactivateSeatUser = deactivateSeatUser;

function buildDetailViewHTML(moduleKey, record) {
  if (moduleKey === 'cms_tenant_info') {
    return buildCmsTenantInfoDetailHTML(record);
  }
  let activeViewName = moduleKey;
  const hashParts = window.location.hash.replace('#', '').split('/');
  const prefix = hashParts[0];
  if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(prefix)) {
    activeViewName = prefix;
  }

  const mod = MODULES[moduleKey];
  const pkVal = record[mod.pk];

  const resolvedRecord = { ...record };
  if (mod.columns) mod.columns.forEach(c => resolvedRecord[c.key] = resolveLookupValue(moduleKey, c.key, record[c.key]));
  if (mod.fields) mod.fields.forEach(c => { if (c.key) resolvedRecord[c.key] = resolveLookupValue(moduleKey, c.key, record[c.key]); });

  const displayName = mod.displayName ? mod.displayName(resolvedRecord) : pkVal;
  const hasSidebar = mod.children && (mod.children.includes('comment') || mod.children.includes('ticket_comment'));

  // All modules use Detail View 2 — legacy view removed
  if (true) {
    const getBadgeClass = (statusVal) => {
      const s = String(statusVal).toLowerCase();
      if (['active', 'approved', 'completed', 'ready for payment', 'ready to issue', 'issued', 'paid', 'yes', 'true', 'success'].includes(s)) return 'badge-active';
      if (['inactive', 'resigned', 'rejected', 'cancelled', 'failed', 'no', 'false', 'void'].includes(s)) return 'badge-inactive';
      return 'badge-blue';
    };

    const getBadgeStyles = window.getBadgeStyles;

    // Dynamically build Header Title
    let headerTitle = '';
    const parentKeyNormalized = ['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(activeViewName) ? 'request' : activeViewName;

    if (parentKeyNormalized === 'request') {
      headerTitle = window.formatRequestLabel ? window.formatRequestLabel(record) : (record.description || window.getFormattedRequestCode(record) || 'Request');
    } else if (parentKeyNormalized === 'payment') {
      const type = record.payment_type || 'Payment';
      const desc = record.payment_description || '';
      headerTitle = desc ? `${type} | ${desc}` : type;

    } else if (parentKeyNormalized === 'service') {
      const serviceName = record.service_name || '';
      const serviceType = record.service_type || 'Service';
      headerTitle = serviceName ? `${serviceType} | ${serviceName}` : serviceType;
    } else if (parentKeyNormalized === 'asset') {
      const assetName = record.asset_name || '';
      const assetType = record.type || 'Asset';
      headerTitle = assetName ? `${assetType} | ${assetName}` : assetType;
    } else if (parentKeyNormalized === 'employee') {
      headerTitle = record.full_name || 'Employee';
    } else if (parentKeyNormalized === 'account') {
      headerTitle = record.account_name || record.account_number || 'Account';
    } else if (parentKeyNormalized === 'department') {
      headerTitle = record.department_label || displayName || 'Department';
    } else {
      headerTitle = displayName || 'Detail';
    }

    // Dynamically build Status Grid
    let statusGridHTML = '';
    const buildStatusColumn = (label, val, customColor) => {
      let labelKey = '';
      if (label === 'Status') labelKey = 'col.status';
      else if (label === 'Process') labelKey = 'col.process_status';
      else if (label === 'Process Status') labelKey = 'col.process_status';
      else if (label === 'Payment Status') labelKey = 'col.payment_status';
      else if (label === 'Account Status') labelKey = 'col.account_status';
      else if (label === 'Action') labelKey = 'col.action';
      else labelKey = 'col.' + String(label).toLowerCase().replace(/\s+/g, '_');

      const translatedLabel = typeof t === 'function' ? t(labelKey, label) : label;
      const translatedVal = typeof t_val === 'function' ? t_val(val) : val;

      return `
        <div style="font-size:10px; display: flex; flex-direction: column; justify-content: space-between; gap: 4px; align-items: center; flex: 1; min-width: 0; text-align: center;">
          <span style="color: #6B7280; font-size:9px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%;">${translatedLabel}</span>
          <span style="display:inline-flex; align-items:center; justify-content:center; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; margin-top: 2px; ${getBadgeStyles(val, customColor)}">${escapeHTML(translatedVal)}</span>
        </div>
      `;
    };

    if (['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(activeViewName)) {
      const cols = [
        buildStatusColumn('Status', record.sr_status_key || record.sr_status || 'Draft', record.sr_status_color),
        buildStatusColumn('Process', record.process_status_key || record.process_status || 'Not started yet', record.process_status_color)
      ];

      statusGridHTML = `
        <div style="display: flex; justify-content: space-between; align-items: stretch; gap: 8px; width: 100%; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px 16px; background: #F8FAFC;">
          ${cols.join('<div style="width: 1px; background: #E5E7EB; margin: 0 8px;"></div>')}
        </div>
      `;
    } else if (activeViewName === 'support') {
      const processLabel = (typeof t === 'function') ? t('col.process_status', 'Process Status') : 'Process Status';
      const cols = [
        buildStatusColumn(processLabel, record.process_status_key || record.process_status || 'Processing', record.process_status_color)
      ];
      statusGridHTML = `
        <div style="display: flex; justify-content: space-between; align-items: stretch; gap: 8px; width: 100%; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px 16px; background: #F8FAFC;">
          ${cols.join('')}
        </div>
      `;
    } else if (activeViewName === 'payment') {
      const cols = [
        buildStatusColumn('Payment Status', record.payment_status_key || record.payment_status || 'Pending', record.payment_status_color)
      ];
      statusGridHTML = `
        <div style="display: flex; justify-content: space-between; align-items: stretch; gap: 8px; width: 100%; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px 16px; background: #F8FAFC;">
          ${cols.join('')}
        </div>
      `;
    } else {
      let statusVal = record.status_key || record.status || record.account_status_key || record.account_status || record.payment_status_key || record.payment_status || 'Active';
      let customColor = record.status_color || record.account_status_color || record.payment_status_color || null;
      let label = 'Status';
      if (activeViewName === 'account') {
        statusVal = record.account_status_key || record.account_status || 'Open';
        customColor = record.account_status_color || null;
        label = 'Account Status';
      } else if (activeViewName === 'request_activity_log') {
        statusVal = record.action || 'Logged';
        label = 'Action';
      }
      statusGridHTML = `
        <div style="display: flex; justify-content: space-between; align-items: stretch; gap: 8px; width: 100%; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px 16px; background: #F8FAFC;">
          ${buildStatusColumn(label, statusVal, customColor)}
        </div>
      `;
    }

    const requestDetailViews = ['my_request', 'my_approval', 'my_task', 'my_team'];
    const detailProcessStatus = Number(record.process_status);
    const canShowDetailChildren = !requestDetailViews.includes(activeViewName) ||
      [8, 9].includes(detailProcessStatus) || ['processing', 'completed'].includes(String(record.process_status || '').toLowerCase());

    const allChildren = [];
    if (moduleKey === 'target_table') {
      allChildren.push('target_records');
    }
    if (hasSidebar && pkVal !== 'VIRTUAL_OPPORTUNITY') {
      if (mod.children && mod.children.includes('ticket_comment')) allChildren.push('ticket_comment');
      else allChildren.push('comment');
    }
    if (record && record.is_support) {
      // Support tickets only show comment/chat tab
    } else {
      let childrenToPush = [];
      if (mod.children) {
        childrenToPush = mod.children.filter(k => k !== 'comment' && k !== 'ticket_comment');
      }
      if (record && (record.log !== undefined || record.logs !== undefined) && !childrenToPush.includes('logs')) {
        childrenToPush.push('logs');
      }
      const pStatus = Number(record.process_status);
      const isStatusAllowed = [8, 9].includes(pStatus) || ['processing', 'completed'].includes(String(record.process_status || '').toLowerCase());

      let elementsVal = record.elements || record.policy_elements;
      if (!elementsVal) {
        const policy = (selectCache['policy'] || []).find(p => String(p.policy_id) === String(record.request_type));
        if (policy) {
          elementsVal = policy.elements;
        }
      }

      let activeElements = [];
      if (elementsVal) {
        if (Array.isArray(elementsVal)) {
          activeElements = elementsVal.map(s => s.toUpperCase());
        } else if (typeof elementsVal === 'string') {
          activeElements = elementsVal.split(',').map(s => s.trim().replace(/^\[|\]$/g, '').toUpperCase()).filter(Boolean);
        }
      }

      childrenToPush = childrenToPush.filter(childKey => {
        if (childKey === 'logs') return true;
        if (childKey !== 'target_table' && !canShowDetailChildren) return false;

        const isRequest = ['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey);
        if (isRequest) {
          if (childKey === 'payment') return activeElements.includes('PAYMENT') || activeElements.includes('CONTRACT');
          if (childKey === 'service') return activeElements.includes('SERVICE');
          if (childKey === 'asset') return activeElements.includes('ASSET');
          if (childKey === 'contract') return activeElements.includes('CONTRACT');
          if (childKey === 'invoice') return activeElements.includes('INVOICE') || activeElements.includes('CONTRACT');
          if (childKey === 'mtr') return activeElements.includes('MTR');
          if (childKey === 'target_table') return activeElements.includes('TARGET TABLE');
          if (childKey === 'assigned_task') return activeElements.includes('ASSIGN_TASK');
        }
        return true;
      });
      allChildren.push(...childrenToPush);
      // Add Finance summary tab last, if request has payment
      const hasPayment = childrenToPush.includes('payment');
      if (hasPayment && isStatusAllowed) {
        allChildren.push('finance');
      }
    }

    const fieldsSource = (mod && (mod.detailFields || mod.fields)) ? (mod.detailFields || mod.fields) : [];
    const rows = [];
    let currentSectionIndex = -1;
    let sectionHasFields = false;

    for (const f of fieldsSource) {
      if (f.section) {
        if (currentSectionIndex !== -1 && !sectionHasFields) {
          rows.splice(currentSectionIndex, 1);
        }
        currentSectionIndex = rows.length;
        rows.push({ type: 'section', label: f.section });
        sectionHasFields = false;
        continue;
      }

      let level = 3;
      const reqApprovalLevel = (record.approval_level || 'Standard').toLowerCase();
      if (reqApprovalLevel === 'non-standard') {
        level = 3;
      } else if (reqApprovalLevel === 'standard') {
        const policyLvl = (record.policy_approval_level || '').toLowerCase();
        if (policyLvl.includes('3')) level = 3;
        else if (policyLvl.includes('2')) level = 2;
        else if (policyLvl.includes('1')) level = 1;
        else if (policyLvl.includes('0')) level = 0;
        else level = 0;
      } else {
        if (reqApprovalLevel.includes('3')) level = 3;
        else if (reqApprovalLevel.includes('2')) level = 2;
        else if (reqApprovalLevel.includes('1')) level = 1;
        else if (reqApprovalLevel.includes('0')) level = 0;
      }
      if (f.key && f.key.startsWith('tier_1_') && level < 1) continue;
      if (f.key && f.key.startsWith('tier_2_') && level < 2) continue;
      if (f.key && f.key.startsWith('tier_3_') && level < 3) continue;

      rows.push({ type: 'field', key: f.key, label: f.label });
      sectionHasFields = true;
    }

    if (currentSectionIndex !== -1 && !sectionHasFields) {
      rows.splice(currentSectionIndex, 1);
    }

    const canEdit = record._is_virtual ? false : canUserEditRecord(moduleKey, record);

    let html = `
    <div class="view active ${moduleKey}-detail detail-view-2" id="view-${moduleKey}-detail" style="display: flex; flex-direction: column; height: 100%; overflow: hidden; font-family: 'Inter', sans-serif;">
      
      <!-- Mobile view tabs -->
      <div class="mobile-detail-tabs" style="display: none; gap: 8px; padding: 8px 12px; background: #E2E8F0; border-radius: 12px; margin: 0 16px 12px;">
        <button class="mobile-detail-tab-btn active" onclick="switchMobileDetailTab('info')" id="mob-tab-info" style="flex: 1; padding: 10px; border: none; background: #FFFFFF; color: #1E293B; border-radius: 8px; font-weight: 600; cursor: pointer; font-size:12px; display: flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <span class="material-symbols-rounded" style="font-size:16px;">info</span>
          <span>Information</span>
        </button>
        ${allChildren.length > 0 ? `
        <button class="mobile-detail-tab-btn" onclick="switchMobileDetailTab('related')" id="mob-tab-related" style="flex: 1; padding: 10px; border: none; background: transparent; color: #64748B; border-radius: 8px; font-weight: 600; cursor: pointer; font-size:12px; display: flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit;">
          <span class="material-symbols-rounded" style="font-size:16px;">table_rows_narrow</span>
          <span>Related Info</span>
        </button>
        ` : ''}
      </div>

      <div class="detail-layout" style="display: flex; gap: 24px; padding: 24px; flex: 1; min-height: 0; overflow: hidden; background: #F8FAFC; ${allChildren.length === 0 ? 'justify-content: center;' : ''}">
        <!-- LEFT PANEL: Record Details -->
        <div class="detail-left" style="${allChildren.length > 0 ? 'flex: 0 0 45%; max-width: 45%;' : 'flex: 1; max-width: 800px; margin: 0 auto;'} background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 8px; padding: 24px; display: flex; flex-direction: column; gap: 0; box-shadow: 0 1px 3px rgba(0,0,0,0.04); overflow-y: auto; height: 100%; box-sizing: border-box;">
          
          <div style="display: flex; justify-content: flex-end; align-items: center; border-bottom: 1px solid #E5E7EB; padding-bottom: 12px; margin-bottom: 24px; flex-wrap: wrap; gap: 8px;">
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
              <div id="detail-actions-container" style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;"></div>
              ${(() => {
        const isSuperAdmin = authUser && authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN';
        const isDeleted = record && record.deleted_at;
        if (isDeleted) {
          if (isSuperAdmin) {
            return `
                      <button class="btn btn-custom-action btn-custom-action-success" onclick="restoreRecord('${moduleKey}', '${pkVal}')" style="background: #ECFDF5; border: 1px solid #A7F3D0; color: #059669; font-size: 12px; font-weight: 600; padding: 6px 12px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                        <span class="material-symbols-rounded" style="font-size: 16px; color: #059669;">settings_backup_restore</span> Restore
                      </button>
                    `;
          }
          return '';
        }

        if (['my_approval', 'my_task', 'my_team'].includes(activeViewName)) {
          return '';
        }
        let editBtn = '';
        if (canEdit && isActionAllowed(`${activeViewName}`, 'edit')) {
          editBtn = `
                    <button class="btn btn-custom-action" onclick="openEditModal('${moduleKey}', '${pkVal}')" style="background: #FFFFFF; border: 1px solid #E5E7EB; color: #334155; font-size: 12px; font-weight: 600; padding: 6px 12px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                      <span class="material-symbols-rounded" style="font-size: 16px;">edit</span> ${t('detail.edit', 'Edit')}
                    </button>
                  `;
        }

        let deleteBtn = '';
        const isDeleteAllowed = isActionAllowed(`${activeViewName}`, 'delete');
        const shouldShowDelete = isDeleteAllowed && canUserDeleteRecord(moduleKey, record) && !(moduleKey === 'payment' && record && record.contract_id);

        if (shouldShowDelete) {
          deleteBtn = `
                    <button class="btn btn-custom-action btn-custom-action-danger" onclick="confirmDelete('${moduleKey}', '${pkVal}', '${String(displayName).replace(/'/g, "\\'")}' )" style="background: #FEF2F2; border: 1px solid #FCA5A5; color: #DC2626; font-size: 12px; font-weight: 600; padding: 6px 12px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                      <span class="material-symbols-rounded" style="font-size: 16px; color: #DC2626;">delete</span> Delete
                    </button>
                  `;
          const isSuperAdmin = authUser && authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN';
          if (isSuperAdmin) {
            deleteBtn += `
                    <button class="btn btn-custom-action btn-custom-action-danger" onclick="confirmHardDelete('${moduleKey}', '${pkVal}', '${String(displayName).replace(/'/g, "\\'")}' )" style="background: #FFF5F5; border: 1px solid #FECACA; color: #EF4444; font-size: 12px; font-weight: 700; padding: 6px 12px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                      <span class="material-symbols-rounded" style="font-size: 16px; color: #EF4444;">delete_forever</span> Hard Delete
                    </button>
            `;
          }
        }

        return editBtn + deleteBtn;
      })()}
            </div>
          </div>

          <!-- Title & Subtitle -->
          <div style="margin-bottom: 24px; width: 100%;">
            <h2 style="font-size: 20px; font-weight: 600; color: #111827; margin: 0 0 16px 0; line-height: 1.2; display: flex; align-items: center; gap: 8px;">
              ${record.deleted_at ? `<span class="material-symbols-rounded" style="font-size: 20px; color: #EF4444; flex-shrink: 0;" title="Soft Deleted">block</span>` : ''}
              <span>${escapeHTML(headerTitle)}</span>
            </h2>
            ${statusGridHTML}
          </div>
    `;

    const auditKeys = ['created_by', 'created_date', 'updated_by', 'updated_date'];
    const logKeys = ['log', 'logs', 'notification_logs'];

    const renderDetailFieldHTML = (rowOrig, gridCols) => {
      let row = { ...rowOrig };
      if (row.key && row.key.startsWith('spacer_')) {
        return `<div class="field-row spacer" style="grid-column: span 1; min-height: unset; box-sizing: border-box; padding: 0;"></div>`;
      }
      let fieldCfg = fieldsSource.find(f => f.key === row.key);
      if (fieldCfg) {
        fieldCfg = { ...fieldCfg };
        if (row.key === 'contract_id') {
          fieldCfg.key = 'contract_id';
          fieldCfg.label = 'Contract';
          fieldCfg.labelKey = 'col.contract';
          fieldCfg.optionsFrom = 'contract';
        }
      }
      let colCfg = mod.columns ? mod.columns.find(c => c.key === row.key) : null;
      if (colCfg) {
        colCfg = { ...colCfg };
        if (row.key === 'contract_id') {
          colCfg.key = 'contract_id';
          colCfg.label = 'Contract';
          colCfg.labelKey = 'col.contract';
          colCfg.optionsFrom = 'contract';
        }
      }
      const isExplicitDetailField = mod.detailFields && mod.detailFields.some(f => f.key === row.key);

      if ((fieldCfg && fieldCfg.hidden) || (colCfg && colCfg.hidden && !isExplicitDetailField) || !isColumnAllowed(moduleKey, row.key)) return '';

      let val = record[row.key];
      if (row.key === 'elements' && moduleKey === 'request') {
        const isEmpty = !val || (Array.isArray(val) && val.length === 0);
        if (isEmpty) {
          val = record.policy_elements || '';
        }
      }
      if (row.key === 'request_id') {
        val = window.getFormattedRequestCode(record);
      } else if (row.key === 'non_standard') {
        val = (record.approval_level && record.approval_level.toLowerCase() === 'non-standard') ? 'True' : 'False';
      } else if (moduleKey === 'payment' && row.key === 'value_in_vnd') {
        const v = parseFloat(record.value) || 0;
        const rate = parseFloat(record.exchange_rate) || 0;
        val = Math.round(v * rate);
      } else if (moduleKey === 'contract' && row.key === 'total_value') {
        const v = parseFloat(record.value_before_vat) || 0;
        const vat = parseFloat(record.vat_value) || 0;
        val = v + vat;
      } else {
        val = parseBufferVal(val);
        const virtualVal = typeof resolveVirtualColumn === 'function' ? resolveVirtualColumn(moduleKey, row.key, record) : undefined;
        if (virtualVal !== undefined) {
          val = virtualVal;
        } else {
          val = resolveLookupValue(moduleKey, row.key, val);
        }
      }

      if (row.key === 'approval_flow') {
        const colSpan = `grid-column: span ${gridCols};`;
        return `
          <div class="field-row" style="${colSpan} display: flex; flex-direction: column; gap: 4px; min-height: unset; justify-content: flex-start; box-sizing: border-box; padding: 0; width: 100%;">
            ${renderApprovalFlowWidget(record)}
          </div>
        `;
      }

      if (val instanceof Array) {
        val = val.map(v => typeof v === 'object' ? JSON.stringify(v) : v).join(', ');
      }

      let isFull = (fieldCfg && fieldCfg.full) || (colCfg && colCfg.full);
      const longKeys = ['description', 'comment', 'request_title', 'title', 'note', 'sow', 'address', 'bank_info', 'process_type_description', 'full_name', 'company_fullname', 'payment_description', 'account_infor', 'procedure_link', 'website', 'expense_name', 'counter_party', 'elements'];
      if (!isFull && (longKeys.includes(row.key) || (typeof val === 'string' && val.length > 60))) isFull = true;

      let labelRaw = row.label || row.key;
      let labelKey = (fieldCfg && fieldCfg.labelKey) || (colCfg && colCfg.labelKey) || ('col.' + row.key);
      // Dynamic label: counter_party in payment detail view
      if (row.key === 'counter_party' && moduleKey === 'payment') {
        const pType = Number(record.payment_type);
        if (pType === 60 || String(record.payment_type || '').toLowerCase() === 'incoming') {
          labelRaw = 'Payment From';
          labelKey = 'col.payment_from';
        } else {
          labelRaw = 'Payment To';
          labelKey = 'col.payment_to';
        }
      }
      const colLabel = (typeof t === 'function' ? t(labelKey, labelRaw) : labelRaw);

      // Proper Case: only apply to raw untranslated English labels to avoid corrupting translated languages (like Vietnamese)
      let displayLabel = colLabel.replace(/_/g, ' ');
      if (colLabel === labelRaw) {
        displayLabel = displayLabel.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
      }

      let valHTML = '';
      if (val === null || val === undefined || val === '' || (typeof val === 'object' && Object.keys(val).length === 0 && !(val instanceof Date))) {
        valHTML = `<span style="color: #94A3B8; font-style: italic;">—</span>`;
      } else if (row.key === 'rating') {
        let ratingObj = null;
        try {
          if (typeof val === 'string') {
            ratingObj = JSON.parse(val);
          } else if (val && typeof val === 'object') {
            ratingObj = val;
          }
        } catch (e) { }

        if (ratingObj && (ratingObj.point !== undefined || ratingObj.comment)) {
          const pt = parseInt(ratingObj.point) || 0;
          const comment = ratingObj.comment || '';
          let starsHTML = '';
          if (pt > 0) {
            starsHTML = `<div style="display:flex; align-items:center; gap:2px;">
              ${[1, 2, 3, 4, 5].map(i => `<span class="material-symbols-rounded" style="font-size:16px; color:${i <= pt ? '#F59E0B' : '#D1D5DB'}">${i <= pt ? 'star' : 'star_border'}</span>`).join('')}
              <span style="font-size:12px; font-weight:600; color:#4B5563; margin-left:4px;">${pt}/5</span>
            </div>`;
          }
          let commentHTML = '';
          if (comment) {
            commentHTML = `<div style="font-size:13px; color:#4B5563; font-style:italic; background:#F8FAFC; padding:8px 12px; border-radius:8px; border-left:3px solid #CBD5E1; margin-top:4px; max-width:100%; box-sizing:border-box;">"${escapeHTML(comment)}"</div>`;
          }
          valHTML = `<div style="display:flex; flex-direction:column; gap:4px;">
            ${starsHTML}
            ${commentHTML}
          </div>`;
        } else {
          valHTML = `<span style="color: #94A3B8; font-style: italic;">—</span>`;
        }
      } else if ((fieldCfg && fieldCfg.type === 'file') || row.key === 'file') {
        let fileList = [];
        if (val) {
          try {
            if (String(val).startsWith('[')) {
              fileList = JSON.parse(val);
            } else {
              fileList = String(val).split(',').map(s => s.trim()).filter(Boolean);
            }
          } catch (e) {
            fileList = [val];
          }
        }
        valHTML = `<div style="display:flex; flex-direction:column; gap:6px;">` + fileList.map(fileUrl => {
          const lowerVal = String(fileUrl).toLowerCase();
          if (lowerVal.match(/[.](jpeg|jpg|gif|png|webp|svg)/) || lowerVal.includes('data:image')) {
            return `<a href="${escapeHTML(fileUrl)}" target="_blank" style="display:inline-block;"><img src="${escapeHTML(fileUrl)}" style="max-width:200px; max-height:200px; border-radius:8px; border:1px solid #E2E8F0;" /></a>`;
          } else {
            const cleanFileName = formatFileNameDisplay(fileUrl);
            return `<a href="${escapeHTML(fileUrl)}" target="_blank" download="${escapeHTML(cleanFileName)}" style="display:inline-flex; align-items:center; gap:6px; color:#2563EB; font-weight:600; text-decoration:none;"><span class="material-symbols-rounded" style="font-size:16px;">attach_file</span> ${escapeHTML(cleanFileName)}</a>`;
          }
        }).join('') + `</div>`;
      } else if (row.key === 'changes') {
        let formattedChanges = '';
        try {
          const changesObj = typeof val === 'string' ? JSON.parse(val) : val;
          if (changesObj && typeof changesObj === 'object') {
            formattedChanges = Object.entries(changesObj)
              .map(([field, fieldVal]) => {
                let valHtml = '';
                if (fieldVal && typeof fieldVal === 'object' && 'old' in fieldVal && 'new' in fieldVal) {
                  const oldVal = fieldVal.old === null || fieldVal.old === undefined ? 'null' : (typeof fieldVal.old === 'object' ? JSON.stringify(fieldVal.old) : String(fieldVal.old));
                  const newVal = fieldVal.new === null || fieldVal.new === undefined ? 'null' : (typeof fieldVal.new === 'object' ? JSON.stringify(fieldVal.new) : String(fieldVal.new));
                  if (fieldVal.old === null || fieldVal.old === undefined) {
                    valHtml = `<span style="color:var(--accent); font-weight:500;">${escapeHTML(newVal)}</span>`;
                  } else {
                    valHtml = `<span style="text-decoration: line-through; color:var(--text-muted); opacity:0.7;">${escapeHTML(oldVal)}</span> ➔ <span style="color:var(--accent); font-weight:500;">${escapeHTML(newVal)}</span>`;
                  }
                } else {
                  valHtml = escapeHTML(typeof fieldVal === 'object' ? JSON.stringify(fieldVal) : String(fieldVal));
                }
                return `<div style="margin-bottom: 2px;"><strong>${escapeHTML(field)}</strong>: ${valHtml}</div>`;
              })
              .join('');
          } else {
            formattedChanges = escapeHTML(String(val));
          }
        } catch (e) {
          formattedChanges = escapeHTML(String(val));
        }
        valHTML = `<div style="font-size:12px; line-height:1.4; white-space:normal; width:100%;">${formattedChanges || '<span style="color: #94A3B8; font-style: italic;">No changes</span>'}</div>`;
      } else if (typeof val === 'object') {
        valHTML = `<pre style="font-size:11px; white-space:pre-wrap; margin:0; background:#F8FAFC; padding:8px; border-radius:6px; border:1px solid #E2E8F0; width:100%;">${escapeHTML(JSON.stringify(val, null, 2))}</pre>`;
      } else if (typeof val === 'string' && val.trim().toLowerCase().includes('data:image') && val.trim().toLowerCase().includes('base64')) {
        valHTML = `<img src="${val.trim()}" style="max-width:150px; max-height:150px; border-radius:8px; border:1px solid #E2E8F0;" />`;
      } else {
        const k = String(row.key).toLowerCase();
        const l = String(row.label || '').toLowerCase();
        let displayVal = String(val);

        if (fieldCfg && fieldCfg.type === 'password') {
          displayVal = '••••••••';
        } else if (['due_date', 'payment_date', 'start_date', 'end_date', 'purchase_date', 'contract_signed_date', 'transaction_date', 'invoice_date'].includes(row.key)) {
          displayVal = formatDateMON(val) || '—';
        } else if (k.endsWith('_date') || l.includes('date') || (typeof val === 'string' && val.match(/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}/))) {
          displayVal = formatDateTime(val) || '—';
        } else if (isNumericFieldKey(row.key, fieldCfg ? fieldCfg.type : (colCfg ? colCfg.type : null))) {
          if (k.includes('rate')) {
            displayVal = formatExchangeRate(val);
          } else {
            if (moduleKey === 'finance' && (val === 0 || val === '0' || parseFloat(val) === 0 || val === '')) {
              displayVal = '';
            } else {
              displayVal = formatNumber(val);
            }
          }
        }
        if (displayVal === '[object Object]' || displayVal === '{}') {
          displayVal = '—';
        }

        let linkIcon = '';
        if (moduleKey === 'finance_logs' && row.key === 'reference_id') {
          const source = record.source || 'Payment';
          const refId = record.reference_id || '';
          let targetModule = '';
          if (source === 'Contract') targetModule = 'contract';
          else if (source === 'Payment') targetModule = 'payment';
          else if (source === 'Invoice') targetModule = 'invoice';
          if (targetModule && refId) {
            linkIcon = `<span class="material-symbols-rounded" style="cursor:pointer; color:#2563EB; font-size:16px; margin-left:6px; vertical-align:middle; transition: opacity 0.2s;" onmouseover="this.style.opacity=0.8" onmouseout="this.style.opacity=1" onclick="openDetailView('${targetModule}', '${refId}')" title="View Details">chevron_right</span>`;
            if (typeof selectCache !== 'undefined' && selectCache[targetModule]) {
              const match = selectCache[targetModule].find(x => {
                const pk = MODULES[targetModule].pk;
                return String(x[pk]) === String(refId);
              });
              if (match) {
                displayVal = MODULES[targetModule].displayName ? MODULES[targetModule].displayName(match) : refId;
              }
            }
          }
        } else if (fieldCfg && fieldCfg.optionsFrom && record[row.key] && fieldCfg.optionsFrom !== 'employee' && fieldCfg.optionsFrom !== 'employee_active' && fieldCfg.optionsFrom !== 'helpdesk_policy') {
          const rawId = record[row.key];
          linkIcon = `<span class="material-symbols-rounded" style="cursor:pointer; color:#2563EB; font-size:16px; margin-left:6px; vertical-align:middle; transition: opacity 0.2s;" onmouseover="this.style.opacity=0.8" onmouseout="this.style.opacity=1" onclick="openDetailView('${fieldCfg.optionsFrom}', '${rawId}')" title="View Details">chevron_right</span>`;
        }

        if (k.includes('status') || k === 'approval_status') {
          valHTML = `<span style="display:inline-flex; align-items:center; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:600; ${getBadgeStyles(val)}">${escapeHTML(t_val(displayVal))}</span>${linkIcon}`;
        } else {
          valHTML = `${escapeHTML(t_val(displayVal))}${linkIcon}`;
        }
      }

      const colSpan = isFull ? `grid-column: span ${gridCols};` : 'grid-column: span 1;';
      return `
        <div class="field-row" style="${colSpan} display: flex; flex-direction: column; gap: 4px; min-height: unset; justify-content: flex-start; box-sizing: border-box; padding: 0;">
          <div style="font-size: 13px; font-weight: 500; color: #6B7280; line-height: 1.3;">${escapeHTML(displayLabel)}</div>
          <div style="font-size: 14px; font-weight: 400; color: #111827; word-break: break-word; line-height: 1.4;">${valHTML}</div>
        </div>
      `;
    };

    // Segment detail fields by section
    const detailSections = [];
    let currentDetailSection = { name: 'General', fields: [] };
    detailSections.push(currentDetailSection);

    for (const row of rows) {
      if (auditKeys.includes(row.key) || logKeys.includes(row.key)) continue;

      if (row.type === 'section') {
        currentDetailSection = { name: row.label, fields: [] };
        detailSections.push(currentDetailSection);
      } else {
        currentDetailSection.fields.push(row);
      }
    }

    const activeDetailSections = detailSections.filter(s => s.fields.length > 0);
    const useDetailTabs = false;

    if (useDetailTabs) {
      // Tab Header
      html += `<div class="form-tabs-header" style="margin-bottom:16px; border-bottom: 2px solid #E5E7EB; width: 100%;">`;
      activeDetailSections.forEach((sec, idx) => {
        const secLabel = (typeof t === 'function' ? t('section.' + sec.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), sec.name) : sec.name).toUpperCase();
        const activeClass = idx === 0 ? ' active' : '';
        const tabId = `detail-left-tab-${moduleKey}-${idx}`;
        html += `<button type="button" class="form-tab-btn detail-left-tab-btn${activeClass}" data-tab-id="${tabId}" onclick="switchDetailLeftTab(this, '${tabId}')">${secLabel}</button>`;
      });
      html += `</div>`;

      // Tab panes
      activeDetailSections.forEach((sec, idx) => {
        const activeClass = idx === 0 ? ' active' : '';
        const tabId = `detail-left-tab-${moduleKey}-${idx}`;
        let currentGridCols = 2;
        const secLower = sec.name.toLowerCase();
        if (secLower.includes('approval')) {
          currentGridCols = 3;
        } else if (secLower.includes('process')) {
          currentGridCols = 2;
        } else if (secLower.includes('detail')) {
          currentGridCols = 1;
        }

        html += `<div class="form-tab-pane detail-left-tab-pane${activeClass}" id="${tabId}" style="width: 100%;">`;
        html += `
          <div class="section-card" style="border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; background: #FFFFFF; display: flex; flex-direction: column; width: 100%; box-sizing: border-box; margin-bottom: 0; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
            <div style="display: grid; grid-template-columns: repeat(${currentGridCols}, 1fr); gap: 16px 20px; width: 100%;">
        `;
        for (const row of sec.fields) {
          html += renderDetailFieldHTML(row, currentGridCols);
        }
        html += `
            </div>
          </div>
        </div>`;
      });
    } else {
      // Standard vertical layout
      let inSectionCard = false;
      let sectionCounter = 0;
      let currentGridCols = 2;

      for (const row of rows) {
        if (auditKeys.includes(row.key) || logKeys.includes(row.key)) continue;

        if (row.type === 'section') {
          if (inSectionCard) {
            html += `
                </div>
              </div>
            `;
            inSectionCard = false;
          }

          sectionCounter++;
          let sectionNameText = typeof t === 'function' ? t('section.' + row.label.toLowerCase().replace(/[^a-z0-9]/g, '_'), row.label) : row.label;
          if (row.label.toLowerCase() === 'approval status') {
            let displayLvl = record.approval_level;
            if (displayLvl === 'Standard') {
              displayLvl = record.policy_approval_level || 'Tier 0';
            } else if (displayLvl === 'Non-Standard') {
              displayLvl = 'Tier 3';
            }
            if (displayLvl) {
              let formattedLvl = String(displayLvl);
              if (/^\d+$/.test(formattedLvl)) {
                formattedLvl = `Tier ${formattedLvl}`;
              }
              sectionNameText += ` (${formattedLvl})`;
            }
          }
          const sectionName = sectionNameText.toUpperCase();

          currentGridCols = 2;
          const secLower = sectionName.toLowerCase();
          if (secLower.includes('approval')) {
            currentGridCols = 3;
          } else if (secLower.includes('process')) {
            currentGridCols = 2;
          } else if (secLower.includes('detail')) {
            currentGridCols = 1;
          }

          html += `
            <!-- SECTION TITLE ABOVE CARD -->
            <div style="font-size: 14px; font-weight: 600; color: #374151; margin: 0 0 12px 0; display: flex; align-items: center; gap: 6px; text-transform: uppercase; letter-spacing: 0.3px;">
              <span>${sectionCounter}. ${escapeHTML(sectionName)}</span>
            </div>
            <!-- SECTION VALUE CARD CONTAINER -->
            <div class="section-card" style="border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; background: #FFFFFF; display: flex; flex-direction: column; width: 100%; box-sizing: border-box; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
              <div style="display: grid; grid-template-columns: repeat(${currentGridCols}, 1fr); gap: 16px 20px; width: 100%;">
          `;
          inSectionCard = true;
        } else {
          if (!inSectionCard) {
            sectionCounter++;
            html += `
              <!-- SECTION CARD (Fallback) -->
              <div class="section-card" style="border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; background: #FFFFFF; display: flex; flex-direction: column; width: 100%; box-sizing: border-box; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px 20px; width: 100%;">
            `;
            inSectionCard = true;
            currentGridCols = 2;
          }

          html += renderDetailFieldHTML(row, currentGridCols);
        }
      }

      if (inSectionCard) {
        html += `
            </div>
          </div>
        `;
      }
    }

    const isReqMod = ['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey) && !(record && record.is_support);
    if (isReqMod) {
      html += `
        <!-- SECTION TITLE ABOVE CARD -->
        <div style="font-size: 14px; font-weight: 600; color: #374151; margin: 0 0 12px 0; display: flex; align-items: center; gap: 6px; text-transform: uppercase; letter-spacing: 0.3px;">
          <span>${typeof t === 'function' ? t('section.finance_information', '4. THÔNG TIN TÀI CHÍNH') : '4. FINANCE INFORMATION'}</span>
        </div>
        <!-- SECTION VALUE CARD CONTAINER -->
        <div class="section-card" style="border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; background: #FFFFFF; display: flex; flex-direction: column; width: 100%; box-sizing: border-box; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
          <div id="inline-finance-summary"><div style="color:#9CA3AF; font-size:12px;">Loading...</div></div>
        </div>
        </div> <!-- Close detail-left -->
      `;
    } else {
      if (moduleKey === 'cms_tenant_info') {
        html += `
          <!-- SECTION TITLE ABOVE CARD -->
          <div style="font-size: 14px; font-weight: 600; color: #374151; margin: 24px 0 12px 0; display: flex; align-items: center; gap: 6px; text-transform: uppercase; letter-spacing: 0.3px;">
            <span>${t('seat.user_seats_title', 'Danh sách người dùng login (User Seats)')}</span>
          </div>
          <!-- SECTION VALUE CARD CONTAINER -->
          <div class="section-card" style="border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; background: #FFFFFF; display: flex; flex-direction: column; width: 100%; box-sizing: border-box; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
            <div id="tenant-user-seats-container" style="overflow-x: auto; width: 100%;">
              <div style="color:#9CA3AF; font-size:12px; padding: 8px 0;">Loading...</div>
            </div>
          </div>
        `;

        setTimeout(async () => {
          try {
            const res = await apiGet('/employees/tenant-seats');
            const container = document.getElementById('tenant-user-seats-container');
            if (!container) return;

            if (!res.data || res.data.length === 0) {
              container.innerHTML = `<div style="color:#9CA3AF; font-style:italic; font-size:13px; padding: 8px 0;">${t('seat.no_active_users', 'Chưa có người dùng hoạt động đăng ký')}</div>`;
              return;
            }

            let tableHtml = `
              <table style="width:100%; border-collapse:collapse; font-size:13px; text-align:left;">
                <thead>
                  <tr style="border-bottom:2px solid #E5E7EB; color:#4B5563; font-weight:600;">
                    <th style="padding:10px 8px;">Email</th>
                    <th style="padding:10px 8px;">Username</th>
                    <th style="padding:10px 8px;">Tên đầy đủ</th>
                    <th style="padding:10px 8px;">Trạng thái</th>
                    <th style="padding:10px 8px;">Đăng nhập cuối</th>
                    <th style="padding:10px 8px; text-align:center;">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
            `;

            res.data.forEach(u => {
              const lastLogin = u.last_login_at ? formatDateTime(u.last_login_at) : t('seat.no_login_yet', 'Chưa login');
              const statusLabel = u.is_active ? t('seat.status_active', 'Bật') : t('seat.status_inactive', 'Tắt');
              const badgeStyles = u.is_active
                ? 'background: #ECFDF5; color: #10B981; border: 1px solid rgba(16, 185, 129, 0.2);'
                : 'background: #FEF2F2; color: #EF4444; border: 1px solid rgba(239, 68, 68, 0.2);';

              tableHtml += `
                <tr style="border-bottom:1px solid #F3F4F6;">
                  <td style="padding:10px 8px;"><code>${escapeHTML(u.email || 'N/A')}</code></td>
                  <td style="padding:10px 8px;"><code>${escapeHTML(u.username || 'N/A')}</code></td>
                  <td style="padding:10px 8px;">${escapeHTML(u.full_name || 'N/A')}</td>
                  <td style="padding:10px 8px;">
                    <span style="display:inline-flex; align-items:center; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600; ${badgeStyles}">${escapeHTML(statusLabel)}</span>
                  </td>
                  <td style="padding:10px 8px;">${lastLogin}</td>
                  <td style="padding:10px 8px; text-align:center;">
                    <button class="btn btn-outline btn-sm" style="background:#FEF2F2; color:#EF4444; border:1px solid #FCA5A5; font-size:11px; padding:2px 8px;" onclick="window.releaseTenantUserSeat('${escapeHTML(u.email || u.username)}')">
                      ${t('seat.release_action', 'Giải phóng')}
                    </button>
                  </td>
                </tr>
              `;
            });

            tableHtml += `
                </tbody>
              </table>
            `;
            container.innerHTML = tableHtml;
          } catch (err) {
            console.error('Failed to load user seats:', err);
            const container = document.getElementById('tenant-user-seats-container');
            if (container) {
              container.innerHTML = `<div style="color:#EF4444; font-size:12px;">Failed to load user seats: ${escapeHTML(err.message)}</div>`;
            }
          }
        }, 50);
      }
      html += `</div> <!-- Close detail-left -->`;
    }

    // Right Column (Tabs)
    if (allChildren.length > 0) {
      html += `
        <div class="detail-right" style="flex: 1; display: flex; flex-direction: column; min-width: 0; overflow: hidden; height: 100%;">
          <div class="detail-right-card" style="background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 8px; padding: 24px; display: flex; flex-direction: column; box-shadow: 0 1px 3px rgba(0,0,0,0.04); flex: 1; min-height: 0;">
            
            <!-- Tab Header (TerAX Design) -->
            <div style="display: flex; gap: 0; margin-bottom: 16px; border-bottom: 2px solid #E5E7EB; padding-bottom: 0; flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; width: 100%; align-items: stretch; scrollbar-width: none;" id="detail-tabs-header">
          `;

      allChildren.forEach((childKey, idx) => {
        if (childKey === 'target_records') {
          const tabLabel = typeof t === 'function' ? t('target_table.records_tab', 'Target Records') : 'Target Records';
          html += `
            <button class="detail-tab ${idx === 0 ? 'active' : ''}" onclick="switchTab(this, '${childKey}')" id="tab-btn-${childKey}" style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap;">
              ${tabLabel} <span id="tab-count-${childKey}" style="font-size:11px; font-weight:700; color:#F97316;"></span>
            </button>
          `;
          return;
        }
        if (childKey === 'finance') {
          html += `
            <button class="detail-tab" onclick="switchTab(this, 'finance')" id="tab-btn-finance" style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap;">Finance</button>
          `;
          return;
        }
        if (childKey === 'finance_splits') {
          const label = typeof t === 'function' ? t('col.finance_splits', 'Allocations') : 'Allocations';
          html += `
            <button class="detail-tab ${idx === 0 ? 'active' : ''}" onclick="switchTab(this, '${childKey}')" id="tab-btn-${childKey}" style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap;">
              ${label} <span id="tab-count-${childKey}" style="font-size:11px; font-weight:700; color:#F97316;"></span>
            </button>
          `;
          return;
        }
        const childMod = MODULES[childKey];
        if (!childMod) return;
        let label = typeof t === 'function' ? t('module.' + childKey + '.title', childMod.label) : childMod.label;
        if (childKey === 'assigned_task') {
          label = typeof t === 'function' ? t('module.assigned_task.tab_title', 'Assign task') : 'Assign task';
        }
        html += `
          <button class="detail-tab ${idx === 0 ? 'active' : ''}" onclick="switchTab(this, '${childKey}')" id="tab-btn-${childKey}" style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap;">
            ${label} <span id="tab-count-${childKey}" style="font-size:11px; font-weight:700; color:#F97316;"></span>
          </button>
        `;
      });

      html += `
            </div> <!-- Close detail-tabs-header -->
            
            <!-- Tab Content -->
            <div class="detail-right-content" id="detail-tabs-content" style="position:relative; overflow:hidden; flex:1; display:flex; flex-direction:column; min-height:0;">
      `;

      for (const childKey of allChildren) {
        if (childKey === 'target_records') {
          const displayStyle = childKey === allChildren[0] ? 'flex' : 'none';
          const loadingText = typeof t === 'function' ? t('target_table.loading_records', 'Loading target records...') : 'Loading target records...';
          html += `
            <div class="tab-pane" id="tab-pane-target_records" style="display:${displayStyle}; flex-direction:column; height:100%; width:100%; min-height:0; overflow-y:auto; padding: 4px;">
              <div id="target-table-actual-records-container" style="flex:1; width:100%;">
                <div style="padding:20px; text-align:center; color:#94A3B8; font-size:12px;">${loadingText}</div>
              </div>
            </div>
          `;
          continue;
        }
        // Finance summary pane — rendered separately
        if (childKey === 'finance') {
          const displayStyle = allChildren[0] === 'finance' ? 'flex' : 'none';
          html += `
            <div class="tab-pane" id="tab-pane-finance" style="display:${displayStyle}; flex-direction:column; height:100%; width:100%; min-height:0; overflow-y:auto;">
              <div id="finance-summary-content" style="padding:4px; flex:1;">
                <div style="padding:40px 20px; text-align:center; color:#94A3B8; font-size:12px;">
                  <span class="material-symbols-rounded" style="font-size:32px; opacity:0.4; display:block; margin-bottom:8px;">account_balance_wallet</span>
                  Click tab to load finance summary
                </div>
              </div>
            </div>
          `;
          continue;
        }

        if (childKey === 'finance_splits') {
          const displayStyle = childKey === allChildren[0] ? 'flex' : 'none';
          html += `
            <div class="tab-pane" id="tab-pane-finance_splits" style="display:${displayStyle}; flex-direction:column; height:100%; width:100%; min-height:0; overflow-y:auto;">
              <div id="child-table-container-finance_splits" style="flex:1; width:100%;">
                <div style="padding:20px; text-align:center; color:#94A3B8;">Loading allocations...</div>
              </div>
            </div>
          `;
          continue;
        }
        const childMod = MODULES[childKey];
        if (!childMod) continue;
        const isComment = childKey === 'comment' || childKey === 'ticket_comment';

        let foreignKey = ['my_request', 'my_approval', 'my_task', 'my_team', 'request'].includes(moduleKey) ? ((childKey === 'assigned_task' || childKey === 'request_rating') ? 'request_id' : 'request') : (moduleKey === 'contract' ? 'contract_id' : moduleKey);
        if (moduleKey === 'assigned_task') foreignKey = 'task_id';
        if (moduleKey === 'finance' && childKey === 'finance_logs') foreignKey = 'finance_id';
        if (childKey === 'ticket_comment') foreignKey = 'ticket';
        if ((moduleKey === 'employee' || moduleKey === 'employee_active') && childKey === 'request') foreignKey = 'requester';
        if ((moduleKey === 'employee' || moduleKey === 'employee_active') && childKey === 'asset') foreignKey = 'current_owner';

        if ((moduleKey === 'employee' || moduleKey === 'employee_active') && childKey === 'payment') foreignKey = 'employee';
        let foreignVal = pkVal;
        if ((moduleKey === 'my_company' || moduleKey === 'company') && childMod && childMod.fields) {
          const compField = childMod.fields.find(f => f.optionsFrom === 'my_company' || f.optionsFrom === 'company' || f.key === 'my_company' || f.key === 'company_id' || f.key === 'company_entity');
          if (compField) {
            foreignKey = compField.key;
            if (compField.optionValue && record && record[compField.optionValue] !== undefined && record[compField.optionValue] !== null) {
              foreignVal = record[compField.optionValue];
            }
          }
        }
        const initialObj = { [foreignKey]: foreignVal };
        if (moduleKey === 'my_company' || moduleKey === 'company') {
          initialObj._lock_company = true;
        }
        if (moduleKey === 'contract') {
          initialObj.source = 'Contract';
          if (record && record.request) {
            initialObj.request = record.request;
          }
        }
        const initialDataStr = encodeURI(JSON.stringify(initialObj));
        const displayStyle = childKey === allChildren[0] ? 'flex' : 'none';
        const hideAddInMyApprovalChildren = moduleKey === 'my_approval'
          && ['payment', 'invoice', 'mtr', 'service', 'asset', 'target_table'].includes(childKey);
        const hideAddInEmployeeChildren = (moduleKey === 'employee' || moduleKey === 'employee_active')
          && ['asset', 'service', 'payment', 'target_table'].includes(childKey);
        let showChildAddButton = !hideAddInMyApprovalChildren
          && !hideAddInEmployeeChildren
          && isChildTableActionAllowed(childKey, 'add', moduleKey);
        if (moduleKey === 'contract' && childKey === 'invoice' && record && String(record.type).toLowerCase() === 'selling') {
          showChildAddButton = false;
        }

        html += `
          <div class="tab-pane" id="tab-pane-${childKey}" style="display:${displayStyle}; flex-direction:column; height:100%; width:100%; min-height:0;">
            ${!isComment ? `
             <div style="padding: 0 0 12px 0; display:flex; justify-content:space-between; align-items:center; flex-shrink:0; gap:12px; flex-wrap:wrap; width:100%;">
                <div style="display:flex; align-items:center; gap:8px; flex:1; max-width:180px; min-width:140px;">
                  <div style="position:relative; width:100%;">
                    <span class="material-symbols-rounded" style="position:absolute; left:10px; top:50%; transform:translateY(-50%); font-size:16px; color:#94A3B8; pointer-events:none;">search</span>
                    <input type="text" id="child-search-${childKey}" class="form-input" placeholder="${typeof t === 'function' ? t('table.search_placeholder', 'Search...') : 'Search...'}" oninput="filterChildTableSearch('${childKey}', '${moduleKey}', '${pkVal}', this.value)" style="padding: 6px 12px 6px 32px; width:100%; border-radius:6px; border:1px solid #E2E8F0; height:32px; font-size:12px; color:#1E293B; background:#FFF; box-sizing:border-box; outline:none;" />
                  </div>
                </div>
                <div style="display:flex; gap:12px; align-items:center; flex-wrap:nowrap; flex-shrink:0;">
                  <span id="child-sum-${childKey}" style="font-size:11px; color:#64748B; font-weight:400;"></span>
                  ${showChildAddButton ? `
                    <button style="background:#F97316; border:none; color:#fff; font-weight:600; font-size:12px; padding:6px 14px; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; gap:4px; transition:background 0.2s;" onmouseover="this.style.background='#EA580C'" onmouseout="this.style.background='#F97316'" onclick="${childKey === 'assigned_task' ? `openAddAssignedTaskFromChild('${pkVal}', '${moduleKey}')` : `openAddModal('${childKey}', JSON.parse(decodeURI('${initialDataStr}')))`}"><span class="material-symbols-rounded" style="font-size:15px;">add</span> ${t('table.add', 'Add')}</button>
                  ` : ''}
                </div>
             </div>` : `<span id="child-sum-${childKey}" style="display:none;"></span>`}
            <div id="child-table-container-${childKey}" style="margin:0; flex:1; overflow-y:auto; overflow-x:auto; display:flex; flex-direction:column; min-height:0;">
               <div style="padding:20px; text-align:center; color:#94A3B8; font-size:12px;">Loading...</div>
            </div>
          </div>
        `;
      }

      html += `
            </div> <!-- Close detail-tabs-content -->
          </div> <!-- Close detail-right-card -->
        </div> <!-- Close detail-right -->
      `;
    }

    html += `
      </div> <!-- Close detail-layout -->
    </div> <!-- Close view -->
    `;

    return html;
  }
}

window.switchTab = function (btnOrKey, childKey) {
  let btn = null;
  let key = childKey;
  if (typeof btnOrKey === 'string') {
    key = btnOrKey;
  } else {
    btn = btnOrKey;
  }

  const container = btn ? (btn.closest('.detail-view-2') || document) : (document.getElementById('content') || document);
  container.querySelectorAll('.detail-tab').forEach(el => el.classList.remove('active'));
  container.querySelectorAll('.tab-pane').forEach(el => el.style.display = 'none');

  const tabBtn = container.querySelector('#tab-btn-' + key) || (btn && btn.id === 'tab-btn-' + key ? btn : null);
  if (tabBtn) tabBtn.classList.add('active');

  const tabPane = container.querySelector('#tab-pane-' + key);
  if (tabPane) tabPane.style.display = 'flex';

  // Finance tab: lazy load on first click
  if (key === 'finance') {
    const contentEl = container.querySelector('#finance-summary-content');
    if (contentEl && contentEl.querySelector('.finance-loaded')) return; // already loaded

    // Resolve moduleKey and pkVal from the tab's pane dataset.hash to prevent cross-tab state contamination
    const pane = btn ? btn.closest('.main > .content, .main > [id^="pane-"]') : document.getElementById('content');
    const hash = pane ? (pane.dataset.hash || '') : '';
    const [path] = hash.split('&');
    const [resolvedModule, resolvedPkVal] = path.split('/');

    if (resolvedModule && resolvedPkVal) {
      loadFinanceSummary(resolvedModule, resolvedPkVal, contentEl);
    } else if (typeof currentRecord !== 'undefined' && currentRecord && typeof currentModule !== 'undefined' && currentModule) {
      const mod = MODULES[currentModule];
      if (mod && mod.pk) {
        const pkVal = currentRecord[mod.pk];
        if (pkVal) loadFinanceSummary(currentModule, pkVal, contentEl);
      }
    }
  }
};

// ============================================================
// FINANCE SUMMARY TAB
// ============================================================
async function loadFinanceSummary(parentModuleKey, pkVal, targetId) {
  let container;
  if (targetId && typeof targetId !== 'string') {
    container = targetId;
  } else {
    const contentPane = document.getElementById('content');
    const tid = targetId || 'finance-summary-content';
    container = contentPane ? contentPane.querySelector('#' + tid) : document.getElementById(tid);
  }
  if (!container) return;

  container.innerHTML = `<div style="color:#9CA3AF; font-size:12px; padding:8px 0;">Loading...</div>`;

  const fkCol = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(parentModuleKey) ? 'request' : parentModuleKey;
  const payMod = MODULES['payment'];

  try {
    const payRes = payMod ? await apiGet(`${payMod.endpoint}?${fkCol}=${pkVal}&summary=false`) : { data: [] };
    const payments = (payRes && (payRes.data || payRes)) || [];

    const baseCurrency = (typeof window.getActiveBaseCurrency === 'function') ? window.getActiveBaseCurrency() : 'VND';
    const curr = baseCurrency === 'VND' ? 'đ' : baseCurrency;
    const fmtVal = (v) => `${curr} ${formatNumber(v)}`;

    // Stat cell: small gray label + value (matching detail-value sizing)
    const cell = (label, value) =>
      `<div style="margin-bottom:12px;">
        <div style="font-size:10px; color:#9CA3AF; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:2px; font-weight:500;">${label}</div>
        <div style="font-size:13px; color:#111827; font-weight:400;">${value}</div>
      </div>`;

    // Sub-section (Payment) with just a label above the 2-col grid
    const twoColSection = (title, leftHTML, rightHTML) => {
      const hasRight = rightHTML && rightHTML.trim();
      return `<div style="padding:8px 0 4px 0;">
        <div style="font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; color:#6B7280; margin-bottom:10px; padding-bottom:6px; border-bottom:1px solid #F3F4F6;">${title}</div>
        <div style="display:grid; grid-template-columns:${hasRight ? '1fr 1px 1fr' : '1fr'}; align-items:start; margin-bottom:12px;">
          <div style="padding-right:${hasRight ? '16px' : '0'};">${leftHTML}</div>
          ${hasRight ? `<div style="background:#E5E7EB; align-self:stretch;"></div><div style="padding-left:16px;">${rightHTML}</div>` : ''}
        </div>
      </div>`;
    };

    // ─── PAYMENT: dynamic types, prefer Outgoing | Incoming order ───
    const normalizePayType = (typ) => {
      const num = Number(typ);
      if (num === 61 || String(typ).toLowerCase() === 'outgoing') return 'Outgoing';
      if (num === 60 || String(typ).toLowerCase() === 'incoming') return 'Incoming';
      return String(typ || 'N/A');
    };

    const getPayTypeLabel = (typKey) => {
      if (typKey === 'Outgoing') return typeof t === 'function' ? t('val.outgoing', 'Khoản chi') : 'Outgoing';
      if (typKey === 'Incoming') return typeof t === 'function' ? t('val.incoming', 'Khoản thu') : 'Incoming';
      return typKey;
    };

    const rawPayTypes = [...new Set(payments.map(r => normalizePayType(r.payment_type)))];
    const knownPayOrder = ['Outgoing', 'Incoming'];
    const payTypes = [
      ...knownPayOrder.filter(t => rawPayTypes.includes(t)),
      ...rawPayTypes.filter(t => !knownPayOrder.includes(t))
    ];

    const buildPayCol = (typKey) => {
      const typeLabel = getPayTypeLabel(typKey);
      const recs = payments.filter(r => normalizePayType(r.payment_type) === typKey);
      const total = recs.reduce((s, r) => s + (parseFloat(r.value_in_vnd) || 0), 0);
      const paid = recs.filter(r => Number(r.payment_status) === 32 || String(r.payment_status || '').toLowerCase() === 'paid')
        .reduce((s, r) => s + (parseFloat(r.value_in_vnd) || 0), 0);
      const pending = total - paid;
      const ratio = total > 0 ? Math.round(paid / total * 100) : 0;

      const numLabel = typeof t === 'function'
        ? t('finance.number_of_payments', 'Số lượng {type}').replace('{type}', typeLabel)
        : `Number of ${typKey} Payment`;
      const valLabel = typeof t === 'function'
        ? t('finance.total_value', 'Giá trị {type} ({curr})').replace('{type}', typeLabel).replace('{curr}', baseCurrency)
        : `${typKey} Value (${baseCurrency})`;
      const paidLabel = typeof t === 'function'
        ? t('finance.paid_value', 'Giá trị {type} đã thanh toán').replace('{type}', typeLabel)
        : `Paid ${typKey} Value`;
      const ratioLabel = typeof t === 'function'
        ? t('finance.paid_ratio', 'Tỷ lệ {type} đã thanh toán').replace('{type}', typeLabel)
        : `${typKey} Paid Ratio`;
      const pendingLabel = typeof t === 'function'
        ? t('finance.pending_value', 'Giá trị {type} còn lại').replace('{type}', typeLabel)
        : `Pending ${typKey} Payment`;

      return `
        ${cell(numLabel, recs.length)}
        ${cell(valLabel, fmtVal(total))}
        ${cell(paidLabel, fmtVal(paid))}
        ${cell(ratioLabel, ratio + '%')}
        ${cell(pendingLabel, fmtVal(pending))}
      `;
    };

    // Build payment section (1 or 2 columns dynamically)
    const sectionTitle = typeof t === 'function' ? t('col.payment', 'Thanh toán') : 'Payment';
    let paySectionHTML = '';
    if (payments.length === 0) {
      const noRecordsText = typeof t === 'function' ? t('finance.no_payments', 'Chưa có bản ghi thanh toán.') : 'No payment records.';
      paySectionHTML = `<div style="color:#9CA3AF; font-size:12px; padding:4px 0;">${noRecordsText}</div>`;
    } else if (payTypes.length === 1) {
      paySectionHTML = twoColSection(sectionTitle, buildPayCol(payTypes[0]), '');
    } else {
      paySectionHTML = twoColSection(sectionTitle, buildPayCol(payTypes[0]), buildPayCol(payTypes[1]));
    }

    container.innerHTML = `<div class="finance-loaded">
      ${paySectionHTML}
    </div>`;

  } catch (err) {
    console.error('[Finance Summary] Error:', err);
    container.innerHTML = `<div style="color:#6B7280; font-size:12px;">Failed to load finance data.</div>`;
  }
}

window.switchMobileDetailTab = function (tab) {
  const activePane = document.getElementById('content');
  if (!activePane) return;
  const infoBtn = activePane.querySelector('#mob-tab-info');
  const relatedBtn = activePane.querySelector('#mob-tab-related');
  const layout = activePane.querySelector('.detail-layout');

  if (tab === 'info') {
    if (infoBtn) {
      infoBtn.classList.add('active');
      infoBtn.style.background = 'rgba(255, 255, 255, 0.15)';
      infoBtn.style.color = '#fff';
    }
    if (relatedBtn) {
      relatedBtn.classList.remove('active');
      relatedBtn.style.background = 'transparent';
      relatedBtn.style.color = 'rgba(255, 255, 255, 0.6)';
    }
    if (layout) layout.classList.remove('show-related');
  } else if (tab === 'related') {
    if (relatedBtn) {
      relatedBtn.classList.add('active');
      relatedBtn.style.background = 'rgba(255, 255, 255, 0.15)';
      relatedBtn.style.color = '#fff';
    }
    if (infoBtn) {
      infoBtn.classList.remove('active');
      infoBtn.style.background = 'transparent';
      infoBtn.style.color = 'rgba(255, 255, 255, 0.6)';
    }
    if (layout) layout.classList.add('show-related');
  }
};

function renderChildCardHTML(childKey, row, displayName, pkVal, visibleCols, mod) {
  let statusClass = '';
  if (childKey !== 'request') {
    let statusVal = row.payment_status || row.invoice_status || row.account_status || row.status || null;
    if (statusVal) {
      const s = String(statusVal).toLowerCase();
      if (['active', 'approved', 'completed', 'open', 'paid', 'issued'].includes(s)) {
        statusClass = 'status-success';
      } else if (['inactive', 'cancelled', 'rejected', 'closed', 'void', 'resigned', 'failed', 'failured', 'không được sử dụng', 'hết hiệu lực'].includes(s)) {
        statusClass = 'status-failure';
      } else if (['pending', 'processing', 'draft', 'not started yet', 'pending confirmation', 'submitted for payment', 'ready for payment', 'pending payment', 'collection working'].includes(s)) {
        statusClass = 'status-warning';
      }
    }
  }

  // Filter out status from fields since card background/accent represents it (Task 4)
  const displayFields = visibleCols.filter(c => {
    const k = c.key.toLowerCase();
    return !['status', 'payment_status', 'invoice_status', 'account_status'].includes(k);
  });

  const isProfile = ['employee', 'contact', 'company', 'department'].includes(childKey);
  const isFinancial = ['payment', 'invoice', 'mtr'].includes(childKey);
  const isAssetOrService = ['asset', 'service'].includes(childKey);

  const getFieldVal = (col) => {
    let val = parseBufferVal(row[col.key]);
    const virtualVal = resolveVirtualColumn(childKey, col.key, row);
    if (virtualVal !== undefined) val = virtualVal;
    val = resolveLookupValue(childKey, col.key, val);
    if (val === null || val === undefined) return '';
    const l = String(col.label).toLowerCase();
    const k = String(col.key).toLowerCase();
    if ((col.key === 'point' || col.key === 'rating_point') && (childKey === 'request_rating' || childKey === 'rating')) {
      const pointVal = parseInt(val) || 0;
      let starsHTML = '';
      for (let i = 1; i <= 5; i++) {
        const starColor = i <= pointVal ? '#EAB308' : '#D1D5DB';
        starsHTML += `<span class="material-symbols-rounded" style="font-size:16px; color:${starColor}; vertical-align:middle; line-height:1;">star</span>`;
      }
      return `${starsHTML} <span style="font-size:11px; color:var(--text-muted); font-weight:600; margin-left:4px; vertical-align:middle;">(${pointVal})</span>`;
    }
    if (['due_date', 'payment_date', 'start_date', 'end_date', 'purchase_date', 'contract_signed_date', 'transaction_date', 'invoice_date'].includes(col.key)) {
      return formatDateMON(val);
    } else if (l.includes('date') || k.endsWith('_date')) {
      return formatDateTime(val);
    } else if ((k.includes('amount') || k.includes('price') || k.includes('cost') || k.includes('total') || k.includes('budget') || k.includes('tax') || k.includes('value') || k.includes('balance')) && !k.includes('type')) {
      return formatNumber(val);
    }
    return val;
  };

  if (isProfile) {
    let avatarHTML = '';
    let email = row.email || '';
    let phone = row.phone || row.mobile_no || '';
    let subtitle = '';

    if (childKey === 'employee') {
      const avatarUrl = row.avatar;
      const initials = (row.full_name || 'E').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      avatarHTML = avatarUrl
        ? `<img src="${avatarUrl}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid #fff;box-shadow:var(--shadow-sm);" />`
        : `<div style="width:40px;height:40px;border-radius:50%;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;box-shadow:var(--shadow-sm);">${initials}</div>`;
      subtitle = row.position || 'Employee';
    } else if (childKey === 'contact') {
      const initials = (row.name || 'C').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      avatarHTML = `<div style="width:40px;height:40px;border-radius:50%;background:rgba(79, 142, 247, 0.1);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;border:1px solid rgba(79, 142, 247, 0.2);">${initials}</div>`;
      subtitle = row.title || 'Contact';
    } else if (childKey === 'company') {
      const logoUrl = row.logo;
      avatarHTML = logoUrl
        ? `<img src="${logoUrl}" style="width:40px;height:40px;border-radius:8px;object-fit:contain;background:#fff;padding:2px;border:1px solid var(--border-light);" />`
        : `<div style="width:40px;height:40px;border-radius:8px;background:var(--bg-hover);color:var(--text-muted);display:flex;align-items:center;justify-content:center;border:1px solid var(--border);"><span class="material-symbols-rounded" style="font-size:18px;">corporate_fare</span></div>`;
      subtitle = row.type || 'Company';
    } else if (childKey === 'department') {
      avatarHTML = `<div style="width:40px;height:40px;border-radius:8px;background:rgba(249, 115, 22, 0.1);color:#f97316;display:flex;align-items:center;justify-content:center;border:1px solid rgba(249, 115, 22, 0.2);"><span class="material-symbols-rounded" style="font-size:18px;">account_tree</span></div>`;
      subtitle = row.company_shortname || 'Department';
    }

    return `
      <div class="modern-card profile-card ${statusClass}" onclick="window.location.hash = '${childKey}/${pkVal}'" style="background:var(--bg-card); border:1px solid var(--border); border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:12px; cursor:pointer; transition:all 0.2s; box-shadow:var(--shadow-sm);" onmouseover="this.style.borderColor='var(--accent)'; this.style.transform='translateY(-2px)';" onmouseout="this.style.borderColor='var(--border)'; this.style.transform='none';">
         <div style="display:flex; gap:12px; align-items:center; border-bottom:1px solid var(--border-light); padding-bottom:10px;">
           ${avatarHTML}
           <div style="display:flex; flex-direction:column; min-width:0; flex:1;">
             <span style="font-weight:600; color:var(--text-primary); font-size:12.5px; word-break:break-word; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;" title="${escapeHTML(String(displayName))}">${escapeHTML(String(displayName))}</span>
             <span style="font-size:10px; color:var(--text-muted);">${escapeHTML(subtitle)}</span>
           </div>
           <span class="material-symbols-rounded" style="color:var(--text-muted); font-size:16px; margin-left:auto; flex-shrink:0;">open_in_new</span>
         </div>
         <div style="display:flex; flex-direction:column; gap:6px; flex:1;">
           ${displayFields.map(c => {
      const val = getFieldVal(c);
      if (val === '') return '';
      return `
               <div style="display:flex; justify-content:space-between; font-size:11px; padding: 2px 0;">
                 <span style="color:var(--text-muted); font-weight:500;">${escapeHTML(c.label)}</span>
                 <span style="color:var(--text-primary); font-weight:600; text-align:right;">${escapeHTML(String(val))}</span>
               </div>
             `;
    }).join('')}
         </div>
         ${(email || phone) ? `
         <div style="display:flex; gap:8px; border-top:1px dashed var(--border-light); padding-top:10px; margin-top:4px;" onclick="event.stopPropagation()">
           ${email ? `<a href="mailto:${email}" class="btn btn-outline btn-sm" style="flex:1; justify-content:center; text-decoration:none; display:flex; align-items:center; gap:4px; font-size:9.5px; padding:4px 8px;"><span class="material-symbols-rounded" style="font-size:13px;">mail</span> Email</a>` : ''}
           ${phone ? `<a href="tel:${phone}" class="btn btn-outline btn-sm" style="flex:1; justify-content:center; text-decoration:none; display:flex; align-items:center; gap:4px; font-size:9.5px; padding:4px 8px;"><span class="material-symbols-rounded" style="font-size:13px;">phone</span> Call</a>` : ''}
         </div>` : ''}
      </div>
    `;

  } else if (isFinancial) {
    let amountVal = '';
    let currencyVal = row.currency || 'VND';
    let typeVal = '';

    if (childKey === 'payment') {
      amountVal = getFieldVal(mod.columns.find(c => c.key === 'value'));
      typeVal = row.payment_type || 'Payment';
    } else if (childKey === 'invoice') {
      amountVal = getFieldVal(mod.columns.find(c => c.key === 'value_before_vat'));
      typeVal = row.invoice_type || 'Invoice';
    } else if (childKey === 'mtr') {
      amountVal = getFieldVal(mod.columns.find(c => c.key === 'amount'));
      typeVal = row.transaction_type || 'Transfer';
    }

    return `
      <div class="modern-card financial-card ${statusClass}" onclick="window.location.hash = '${childKey}/${pkVal}'" style="background:var(--bg-card); border:1px solid var(--border); border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:12px; cursor:pointer; transition:all 0.2s; box-shadow:var(--shadow-sm);" onmouseover="this.style.borderColor='var(--accent)'; this.style.transform='translateY(-2px)';" onmouseout="this.style.borderColor='var(--border)'; this.style.transform='none';">
         <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid var(--border-light); padding-bottom:10px;">
           <div style="display:flex; flex-direction:column; min-width:0; flex:1;">
             <span style="font-weight:600; color:var(--text-primary); font-size:12.5px; word-break:break-word; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;" title="${escapeHTML(String(displayName))}">${escapeHTML(String(displayName))}</span>
             <span class="badge badge-blue" style="width:fit-content; margin-top:4px; font-size:9px; padding:2px 6px;">${escapeHTML(typeVal)}</span>
           </div>
           <div style="display:flex; flex-direction:column; align-items:flex-end; margin-left:8px;">
             <span style="font-size:14px; font-weight:700; color:var(--accent-orange);">${escapeHTML(amountVal)}</span>
             <span style="font-size:8px; color:var(--text-muted); font-weight:700; text-transform:uppercase;">${escapeHTML(currencyVal)}</span>
           </div>
         </div>
         <div style="display:flex; flex-direction:column; gap:6px;">
           ${displayFields.filter(c => !['value', 'value_before_vat', 'amount', 'currency'].includes(c.key)).map(c => {
      const val = getFieldVal(c);
      if (val === '') return '';
      return `
               <div style="display:flex; justify-content:space-between; font-size:11px; padding: 2px 0;">
                 <span style="color:var(--text-muted); font-weight:500;">${escapeHTML(c.label)}</span>
                 <span style="color:var(--text-primary); font-weight:600; text-align:right; max-width:180px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(String(val))}">${escapeHTML(String(val))}</span>
               </div>
             `;
    }).join('')}
         </div>
      </div>
    `;

  } else if (isAssetOrService) {
    let mainIcon = childKey === 'asset' ? 'inventory_2' : 'settings_suggest';
    let subInfo = '';

    if (childKey === 'asset') {
      subInfo = row.identity_number ? `SN: ${row.identity_number}` : (row.type || 'Asset');
    } else if (childKey === 'service') {
      subInfo = row.service_type || 'Service';
    }

    return `
      <div class="modern-card asset-card ${statusClass}" onclick="window.location.hash = '${childKey}/${pkVal}'" style="background:var(--bg-card); border:1px solid var(--border); border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:12px; cursor:pointer; transition:all 0.2s; box-shadow:var(--shadow-sm);" onmouseover="this.style.borderColor='var(--accent)'; this.style.transform='translateY(-2px)';" onmouseout="this.style.borderColor='var(--border)'; this.style.transform='none';">
         <div style="display:flex; gap:10px; align-items:center; border-bottom:1px solid var(--border-light); padding-bottom:10px;">
           <div style="width:32px;height:32px;border-radius:6px;background:rgba(99, 102, 241, 0.1);color:var(--accent);display:flex;align-items:center;justify-content:center;">
             <span class="material-symbols-rounded" style="font-size:16px;">${mainIcon}</span>
           </div>
           <div style="display:flex; flex-direction:column; min-width:0; flex:1;">
             <span style="font-weight:600; color:var(--text-primary); font-size:12.5px; word-break:break-word; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;" title="${escapeHTML(String(displayName))}">${escapeHTML(String(displayName))}</span>
             <span style="font-size:9px; color:var(--text-muted);">${escapeHTML(subInfo)}</span>
           </div>
           <span class="material-symbols-rounded" style="color:var(--text-muted); font-size:16px; flex-shrink:0;">open_in_new</span>
         </div>
         <div style="display:flex; flex-direction:column; gap:6px;">
           ${displayFields.map(c => {
      const val = getFieldVal(c);
      if (val === '') return '';
      return `
               <div style="display:flex; justify-content:space-between; font-size:11px; padding: 2px 0;">
                 <span style="color:var(--text-muted); font-weight:500;">${escapeHTML(c.label)}</span>
                 <span style="color:var(--text-primary); font-weight:600; text-align:right;">${escapeHTML(String(val))}</span>
               </div>
             `;
    }).join('')}
         </div>
      </div>
    `;

  } else {
    return `
      <div class="modern-card default-card ${statusClass}" onclick="window.location.hash = '${childKey}/${pkVal}'" style="background:var(--bg-card); border:1px solid var(--border); border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:12px; cursor:pointer; transition:all 0.2s; box-shadow:var(--shadow-sm);" onmouseover="this.style.borderColor='var(--accent)'; this.style.transform='translateY(-2px)';" onmouseout="this.style.borderColor='var(--border)'; this.style.transform='none';">
         <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-light); padding-bottom:8px;">
           <span style="font-weight:600; color:var(--text-primary); font-size:13px;">${escapeHTML(String(displayName))}</span>
           <span class="material-symbols-rounded" style="color:var(--text-muted); font-size:16px;">open_in_new</span>
         </div>
         <div style="display:flex; flex-direction:column; gap:8px;">
         ${displayFields.map(c => {
      const val = getFieldVal(c);
      if (val === '') return '';
      return `
              <div style="display:flex; flex-direction:column; align-items:flex-start; padding: 4px 0; border-bottom: 1px dashed rgba(0,0,0,0.05); gap:2px;">
                <span style="font-size:8px; color:var(--text-muted); opacity:0.6; line-height:1; font-weight:700; text-transform:uppercase;">${escapeHTML(c.label)}</span>
                <div style="text-align:left; word-break:break-word; font-size:12px; color:var(--text-primary); font-weight:500;">${escapeHTML(String(val))}</div>
              </div>
            `;
    }).join('')}
         </div>
      </div>
    `;
  }
}

window.filterChildTableSearch = function (childKey, parentKey, parentPkVal, query) {
  const hashModule = window.location.hash.replace('#', '').split('/')[0];
  if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(hashModule) && parentKey === 'request') {
    parentKey = hashModule;
  }
  const cacheKey = `${parentKey}_${parentPkVal}_${childKey}`;
  const allData = (window.childTableRawData && window.childTableRawData[cacheKey]) ? window.childTableRawData[cacheKey] : [];
  const q = (query || '').toLowerCase().trim();
  let filteredData = allData;
  if (q) {
    filteredData = allData.filter(row => {
      return Object.values(row).some(val => val !== null && val !== undefined && String(val).toLowerCase().includes(q));
    });
  }
  loadChildTable(childKey, parentKey, parentPkVal, filteredData);
};

const REQUEST_CHILD_RELOAD_MODULES = ['request', 'service', 'payment', 'asset', 'comment', 'contract'];

function getActiveHashModule() {
  return (window.location.hash || '').replace('#', '').split('/')[0] || currentModule;
}

function normalizeRequestParentKey(parentKey) {
  return ['my_request', 'my_approval', 'my_task', 'my_team'].includes(parentKey) ? 'my_request' : parentKey;
}

function getChildSortTime(row) {
  const candidates = [
    row.sr_created_date,
    row.created_date,
    row.comment_date,
    row.updated_date,
    row.payment_date,
    row.due_date,
    row.purchase_date,
    row.start_date,
    row.end_date,
    row.contract_signed_date
  ];
  for (const value of candidates) {
    if (!value) continue;
    const time = new Date(value).getTime();
    if (!Number.isNaN(time)) return time;
  }
  return 0;
}

function sortChildRowsNewestFirst(childKey, rows) {
  if (!REQUEST_CHILD_RELOAD_MODULES.includes(childKey) || !Array.isArray(rows)) return rows;
  return rows.sort((a, b) => getChildSortTime(b) - getChildSortTime(a));
}

function markReportPanesDirty(moduleKeys = []) {
  const keys = new Set(['request', 'my_request', 'my_approval', 'my_task', 'my_team', ...moduleKeys]);
  window.reportReloadNeeded = window.reportReloadNeeded || {};
  keys.forEach(key => {
    window.reportReloadNeeded[key] = true;
    const pane = document.getElementById('pane-' + key);
    if (pane) pane.dataset.dirty = 'true';
  });
}

function clearChildTableCache(childKey, parentKey, parentPkVal) {
  if (!window.childTableRawData || !childKey || !parentPkVal) return;
  const keys = [
    `${parentKey}_${parentPkVal}_${childKey}`,
    `${normalizeRequestParentKey(parentKey)}_${parentPkVal}_${childKey}`,
    `request_${parentPkVal}_${childKey}`,
    `my_request_${parentPkVal}_${childKey}`,
    `my_task_${parentPkVal}_${childKey}`,
    `my_approval_${parentPkVal}_${childKey}`,
    `my_team_${parentPkVal}_${childKey}`
  ];
  keys.forEach(key => delete window.childTableRawData[key]);
}

async function loadChildTable(childKey, parentKey, parentPkVal, customData) {
  const hashModule = window.location.hash.replace('#', '').split('/')[0];
  if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(hashModule) && parentKey === 'request') {
    parentKey = hashModule;
  }
  const normalizedParentKey = normalizeRequestParentKey(parentKey);
  const mod = MODULES[childKey];
  const targetPath = parentPkVal ? `${parentKey}/${parentPkVal}` : parentKey;
  const targetPaneId = 'pane-' + targetPath.replace(/[^a-zA-Z0-9_-]/g, '-');
  let contentPane = document.getElementById(targetPaneId);
  if (!contentPane) {
    const activePane = document.getElementById('content');
    if (activePane) {
      const activeHash = activePane.dataset.hash || '';
      const activePath = activeHash.split('&')[0];
      if (activePath === targetPath) {
        contentPane = activePane;
      }
    }
  }
  if (!contentPane) {
    contentPane = document.getElementById('content');
  }
  if (!contentPane) return;
  const container = contentPane.querySelector(`#child-table-container-${childKey}`);
  if (!container) return;

  if (childKey === 'finance_splits' || childKey === 'finance_logs') {
    getSelectOptions('contract').catch(() => { });
    getSelectOptions('payment').catch(() => { });
    getSelectOptions('invoice').catch(() => { });
  }

  if (childKey === 'finance_splits') {
    try {
      let sourceName = 'Payment';
      if (parentKey === 'contract') sourceName = 'Contract';
      else if (parentKey === 'invoice') sourceName = 'Invoice';
      else if (parentKey === 'payment') sourceName = 'Payment';

      let logs = [];
      try {
        const logsRes = await apiGet(`/table/finance_logs?payment_id=${encodeURIComponent(parentPkVal)}&source=${sourceName}&summary=false&limit=1000`);
        logs = logsRes.data && Array.isArray(logsRes.data) ? logsRes.data : (Array.isArray(logsRes) ? logsRes : []);
        logs = logs.filter(s => !s.deleted_at);
      } catch (e) {
        console.warn('Failed to fetch finance logs for payment splits:', e);
        logs = [];
      }

      // Prefetch finance categories in the background so we don't block the UI rendering if it hangs
      if (!selectCache['finance'] || selectCache['finance'].length === 0) {
        getSelectOptions('finance').then(() => {
          const cont = contentPane.querySelector(`#child-table-container-${childKey}`);
          if (cont) {
            logs.forEach(s => {
              const el = cont.querySelector(`.finance-account-link-${s.finance_log_id}`);
              if (el) {
                const accText = window.resolveFinanceAccountLabel ? window.resolveFinanceAccountLabel(s.finance_id) : s.finance_id;
                el.textContent = accText;
              }
            });
          }
        }).catch(e => console.warn('Failed to prefetch finance for splits:', e));
      }

      console.log('[DEBUG ALLOCATIONS]', { parentPkVal, logs, containerExists: !!container });
      let html = '';
      if (logs.length === 0) {
        html = `
          <div style="text-align:center; padding:32px 16px; color:var(--text-muted);">
            <span class="material-symbols-rounded" style="font-size:29px; opacity:0.5; margin-bottom:8px;">receipt_long</span>
            <div>${typeof t === 'function' ? t('detail.no_allocations', 'No allocations yet.') : 'No allocations yet.'}</div>
          </div>
        `;
      } else {
        const colAccount = typeof t === 'function' ? t('col.finance_account', 'Finance Account') : 'Finance Account';
        const colTxDate = typeof t === 'function' ? t('col.transaction_date', 'Transaction Date') : 'Transaction Date';
        const colNature = typeof t === 'function' ? t('col.nature', 'Nature') : 'Nature';
        const colValue = typeof t === 'function' ? t('col.value', 'Value') : 'Value';

        html = `
          <div style="padding: 16px; overflow-x: auto;">
            <table class="data-table" style="width: 100%; border-collapse: collapse;">
              <thead>
                <tr class="header-row" style="border-bottom: 2px solid #E2E8F0; text-align: left;">
                  <th style="padding: 10px 14px; font-weight: 600; color: #475569;">${escapeHTML(colAccount)}</th>
                  <th style="padding: 10px 14px; font-weight: 600; color: #475569; width: 150px;">${escapeHTML(colTxDate)}</th>
                  <th style="padding: 10px 14px; font-weight: 600; color: #475569; width: 120px;">${escapeHTML(colNature)}</th>
                  <th style="padding: 10px 14px; font-weight: 600; color: #475569; width: 180px; text-align: right;">${escapeHTML(colValue)}</th>
                </tr>
              </thead>
              <tbody>
                ${logs.map(s => {
          const accText = window.resolveFinanceAccountLabel ? window.resolveFinanceAccountLabel(s.finance_id) : s.finance_id;
          const natureBadge = s.nature === 'Debit'
            ? '<span style="color:#047857; background:#D1FAE5; padding:2px 8px; border-radius:4px; font-weight:600; font-size:11px;">Debit</span>'
            : '<span style="color:#B91C1C; background:#FEE2E2; padding:2px 8px; border-radius:4px; font-weight:600; font-size:11px;">Credit</span>';
          const valStr = Number(s.value || 0).toLocaleString();
          const txDateStr = s.transaction_date ? new Date(s.transaction_date).toLocaleDateString() : '';
          const linkHTML = s.finance_log_id
            ? `<a href="#finance_logs/${s.finance_log_id}" class="finance-account-link-${s.finance_log_id}" style="color: var(--primary); font-weight: 600; text-decoration: none; hover: text-decoration: underline;">${escapeHTML(accText)}</a>`
            : `<span class="finance-account-link-${s.finance_log_id}">${escapeHTML(accText)}</span>`;
          return `
                    <tr style="border-bottom: 1px solid #E2E8F0;">
                      <td style="padding: 12px 14px; color: #1E293B; font-weight: 500;">${linkHTML}</td>
                      <td style="padding: 12px 14px; color: #475569;">${escapeHTML(txDateStr)}</td>
                      <td style="padding: 12px 14px;">${natureBadge}</td>
                      <td style="padding: 12px 14px; text-align: right; font-weight: 700; color: #0F172A;">${valStr}</td>
                    </tr>
                  `;
        }).join('')}
              </tbody>
            </table>
          </div>
        `;
      }

      container.innerHTML = html;

      const count = logs.length;
      const tabBtn = contentPane.querySelector(`#tab-btn-${childKey}`);
      if (tabBtn) {
        const countBadge = contentPane.querySelector(`#tab-count-${childKey}`);
        if (countBadge) {
          countBadge.textContent = count > 0 ? count : '';
        } else {
          const originalLabel = typeof t === 'function' ? t('col.finance_splits', 'Allocations') : 'Allocations';
          tabBtn.innerHTML = `${originalLabel} <span style="font-size:10px;opacity:0.8;background:rgba(255,255,255,0.15);padding:1px 5px;border-radius:10px;margin-left:4px;">${count}</span>`;
        }
      }

      const sumSpan = contentPane.querySelector(`#child-sum-${childKey}`);
      if (sumSpan) {
        const countText = typeof t === 'function' ? t('detail.total_accounts', 'Total accounts') : 'Total accounts';
        sumSpan.innerHTML = `<span style="font-size:11px; color:#64748B; font-weight:400; white-space:nowrap; flex-shrink:0;">${escapeHTML(countText)}: <span style="color:#111827; font-weight:700;">${count}</span></span>`;
      }
    } catch (err) {
      console.error('Error loading finance splits:', err);
      container.innerHTML = `<div style="padding:20px;text-align:center;color:#ef4444;font-size:12px;">Failed to load records: ${err.message}</div>`;
    }
    return;
  }



  if (childKey === 'logs') {
    if (!selectCache['employee']) {
      getSelectOptions('employee').then(opts => {
        const cont = contentPane.querySelector(`#child-table-container-${childKey}`);
        if (cont && opts.length > 0) {
          loadChildTable(childKey, parentKey, parentPkVal, customData);
        }
      }).catch(() => { });
    }

    console.log('[DEBUG LOGS] loadChildTable logs called. currentRecord:', currentRecord);
    const activityLog = typeof currentRecord !== 'undefined' && currentRecord ? (currentRecord.logs || currentRecord.log) : '';
    console.log('[DEBUG LOGS] activityLog:', activityLog);
    const notificationLogs = typeof currentRecord !== 'undefined' && currentRecord ? currentRecord.notification_logs : null;
    console.log('[DEBUG LOGS] notificationLogs:', notificationLogs);

    let combinedEntries = [];

    // Helper function to safely parse logs
    function parseLogs(logText) {
      if (!logText) return [];
      if (Array.isArray(logText)) {
        return logText.map(item => {
          if (item && typeof item === 'object') {
            return { type: 'json', content: item };
          } else {
            return { type: 'text', content: String(item) };
          }
        });
      }
      if (typeof logText === 'string') {
        const trimmed = logText.trim();
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
          try {
            const parsedArray = JSON.parse(trimmed);
            if (Array.isArray(parsedArray)) {
              return parsedArray.map(item => {
                if (item && typeof item === 'object') {
                  return { type: 'json', content: item };
                } else {
                  return { type: 'text', content: String(item) };
                }
              });
            }
          } catch (e) { }
        }
      }

      const entries = [];
      let i = 0;
      const len = logText.length;

      while (i < len) {
        const startIdx = logText.indexOf('{', i);
        if (startIdx === -1) {
          const plainText = logText.substring(i).trim();
          if (plainText) {
            entries.push({ type: 'text', content: plainText });
          }
          break;
        }

        const plainText = logText.substring(i, startIdx).trim();
        if (plainText) {
          entries.push({ type: 'text', content: plainText });
        }

        let braceCount = 0;
        let inString = false;
        let escape = false;
        let endIdx = -1;

        for (let j = startIdx; j < len; j++) {
          const char = logText[j];
          if (escape) {
            escape = false;
            continue;
          }
          if (char === '\\') {
            escape = true;
            continue;
          }
          if (char === '"') {
            inString = !inString;
            continue;
          }
          if (!inString) {
            if (char === '{') {
              braceCount++;
            } else if (char === '}') {
              braceCount--;
              if (braceCount === 0) {
                endIdx = j;
                break;
              }
            }
          }
        }

        if (endIdx !== -1) {
          const jsonStr = logText.substring(startIdx, endIdx + 1);
          try {
            const parsed = JSON.parse(jsonStr);
            entries.push({ type: 'json', content: parsed });
            i = endIdx + 1;
          } catch (e) {
            entries.push({ type: 'text', content: logText.substring(startIdx, startIdx + 1) });
            i = startIdx + 1;
          }
        } else {
          const plainText = logText.substring(startIdx).trim();
          if (plainText) {
            entries.push({ type: 'text', content: plainText });
          }
          break;
        }
      }
      return entries;
    }

    // Helper function to parse log date robustly
    function parseLogDate(dateStr) {
      if (!dateStr) return new Date();
      let d = new Date(dateStr);
      if (!isNaN(d.getTime())) return d;

      // Try parsing MM/DD/YYYY HH24:MI:SS or DD/MM/YYYY HH24:MI:SS manually
      const parts = dateStr.split(' ');
      if (parts.length === 2) {
        const dateParts = parts[0].split('/');
        const timeParts = parts[1].split(':');
        if (dateParts.length === 3 && timeParts.length === 3) {
          const m = parseInt(dateParts[0], 10) - 1;
          const dd = parseInt(dateParts[1], 10);
          const y = parseInt(dateParts[2], 10);
          const hh = parseInt(timeParts[0], 10);
          const mm = parseInt(timeParts[1], 10);
          const ss = parseInt(timeParts[2], 10);
          d = new Date(y, m, dd, hh, mm, ss);
          if (!isNaN(d.getTime())) return d;
        }
      }
      return new Date();
    }

    if (activityLog) {
      try {
        const parsedEntries = parseLogs(activityLog);
        parsedEntries.forEach(entry => {
          if (entry.type === 'json') {
            const parsed = entry.content;

            // Show only short action summary; full JSON only in expand detail
            const actionText = parsed.action || 'System activity';

            let detailsHtml = '';
            const changesObj = parsed.changes;
            if (changesObj && typeof changesObj === 'object' && !Array.isArray(changesObj)) {
              const changeDetails = Object.entries(changesObj)
                .filter(([k, v]) => k !== 'approval_flow') // hide complex approval_flow internal updates
                .map(([k, v]) => {
                  let valHtml = '';
                  if (v && typeof v === 'object' && 'old' in v && 'new' in v) {
                    const oldVal = v.old === null || v.old === undefined ? 'null' : String(v.old);
                    const newVal = v.new === null || v.new === undefined ? 'null' : String(v.new);
                    if (v.old === null || v.old === undefined) {
                      valHtml = `<span style="color:var(--accent); font-weight:500;">${escapeHTML(newVal)}</span>`;
                    } else {
                      valHtml = `<span style="text-decoration: line-through; color:var(--text-muted); opacity:0.7;">${escapeHTML(oldVal)}</span> ➔ <span style="color:var(--accent); font-weight:500;">${escapeHTML(newVal)}</span>`;
                    }
                  } else {
                    valHtml = `<span style="color:var(--text-primary);">${escapeHTML(typeof v === 'object' ? JSON.stringify(v) : String(v))}</span>`;
                  }
                  return `<div style="margin-bottom: 4px;">↳ <span style="color:var(--text-muted);">${k}:</span> ${valHtml}</div>`;
                })
                .join('');
              if (changeDetails) {
                detailsHtml = `<div style="margin-top:4px;">${changeDetails}</div>`;
              }
            } else if (Array.isArray(changesObj)) {
              const changeDetails = changesObj.map(ch => {
                let str = String(ch);
                str = str.replace(/^([a-z0-9_]+)(?=:)/i, (match) => typeof t === 'function' ? t('col.' + match, match) : match);
                return str.split(/( -> |: )/).map(part => {
                  if (part === ' -> ' || part === ': ') return part;
                  return typeof t_val === 'function' ? t_val(part) : part;
                }).join('');
              }).map(chText => `<div style="margin-bottom: 4px;">↳ ${escapeHTML(chText)}</div>`).join('');
              if (changeDetails) {
                detailsHtml = `<div style="margin-top:4px;">${changeDetails}</div>`;
              }
            }

            combinedEntries.push({
              time: parseLogDate(parsed.timestamp || parsed.sent_at),
              timestampStr: parsed.timestamp || parsed.sent_at || '',
              type: 'activity',
              user: resolveEmployeeName(parsed.user || parsed.by || 'System'),
              action: actionText,
              detailsHtml: detailsHtml
            });
          } else {
            combinedEntries.push({
              time: new Date(),
              timestampStr: '',
              type: 'activity',
              user: 'System',
              action: entry.content,
              detailsHtml: ''
            });
          }
        });
      } catch (e) {
        console.error("Error parsing activityLog", e);
      }
    }

    if (notificationLogs) {
      try {
        const notifs = typeof notificationLogs === 'string' ? JSON.parse(notificationLogs) : notificationLogs;
        if (Array.isArray(notifs)) {
          notifs.forEach(n => {
            combinedEntries.push({
              time: new Date(n.sent_at),
              timestampStr: n.sent_at,
              type: 'notification',
              recipients: n.recipients || [],
              title: n.title,
              body: n.body
            });
          });
        }
      } catch (e) {
        console.error("Error parsing notificationLogs", e);
      }
    }

    combinedEntries.sort((a, b) => b.time - a.time);

    let html = `
      <style>
        .log-timeline {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 10px;
        }
        .log-card {
          background: var(--bg-card);
          border: 1px solid var(--border-light);
          border-radius: 8px;
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          font-size:12px;
        }
        .log-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size:10px;
          color: var(--text-muted);
          border-bottom: 1px dashed var(--border-light);
          padding-bottom: 4px;
        }
      </style>
      <div class="log-timeline">
    `;

    if (combinedEntries.length === 0) {
      html += `
        <div style="text-align:center; padding:32px 16px; color:var(--text-muted);">
          <span class="material-symbols-rounded" style="font-size:29px; opacity:0.5; margin-bottom:8px;">history</span>
          <div>${typeof t === 'function' ? t('detail.no_records', 'No records found.') : 'No records found.'}</div>
        </div>
      `;
    } else {
      combinedEntries.forEach((entry, idx) => {
        const formattedTime = formatDateTime(entry.timestampStr || entry.time.toISOString());
        const entryId = `log-entry-${idx}`;
        if (entry.type === 'activity') {
          const hasDetails = !!entry.detailsHtml;
          const isLong = hasDetails;
          const shortAction = entry.action;
          const displayDetails = entry.detailsHtml || '';
          html += `
            <div class="log-card" ${isLong ? `onclick="(function(el){var b=document.getElementById('${entryId}');var shown=b.style.display!=='none';b.style.display=shown?'none':'block';el.querySelector('.log-expand-icon').textContent=shown?'expand_more':'expand_less';})(this)" style="cursor:pointer;"` : ''}>
              <div class="log-header">
                <span style="display:flex;align-items:center;gap:5px;"><span class="material-symbols-rounded" style="font-size:13px;">settings</span> SYSTEM ACTIVITY</span>
                <div style="display:flex;align-items:center;gap:4px;">
                  <span>${escapeHTML(formattedTime)}</span>
                  ${isLong ? '<span class="material-symbols-rounded log-expand-icon" style="font-size:14px;">expand_more</span>' : ''}
                </div>
              </div>
              <div>
                <strong style="color: var(--accent);">${escapeHTML(entry.user || 'System')}</strong>: 
                <span style="color: var(--text-primary);">${escapeHTML(shortAction)}</span>
              </div>
              ${isLong ? `<div id="${entryId}" style="display:none;margin-top:6px;padding:6px 8px;background:rgba(255,255,255,0.04);border-radius:6px;font-size:11px;color:var(--text-secondary);white-space:normal;word-break:break-word;">${displayDetails}</div>` : ''}
            </div>
          `;
        } else {
          const recips = (entry.recipients || []).join(', ');
          const isLongBody = entry.body && entry.body.length > 25;
          const shortBody = isLongBody ? entry.body.slice(0, 25) + '…' : entry.body;
          html += `
            <div class="log-card" ${isLongBody ? `onclick="(function(el){var b=document.getElementById('${entryId}');var shown=b.style.display!=='none';b.style.display=shown?'none':'block';el.querySelector('.log-expand-icon').textContent=shown?'expand_more':'expand_less';})(this)" style="cursor:pointer;"` : ''}>
              <div class="log-header">
                <span style="display:flex;align-items:center;gap:5px;"><span class="material-symbols-rounded" style="font-size:13px;">mail</span> NOTIFICATION</span>
                <div style="display:flex;align-items:center;gap:4px;">
                  <span>${escapeHTML(formattedTime)}</span>
                  ${isLongBody ? '<span class="material-symbols-rounded log-expand-icon" style="font-size:14px;">expand_more</span>' : ''}
                </div>
              </div>
              <div>
                <span style="color: var(--text-muted); font-size:10px;">To</span> <strong style="color: var(--text-primary); font-size:11px;">${escapeHTML(recips)}</strong>
              </div>
              <div style="font-weight:600;color:var(--text-primary);font-size:11px;">${escapeHTML(entry.title)}</div>
              <div style="color:var(--text-secondary);font-style:italic;font-size:10px;padding-left:8px;border-left:2px solid var(--accent);">${escapeHTML(shortBody)}</div>
              ${isLongBody ? `<div id="${entryId}" style="display:none;margin-top:6px;padding:6px 8px;background:rgba(255,255,255,0.04);border-radius:6px;font-size:11px;color:var(--text-secondary);white-space:pre-wrap;word-break:break-word;">${escapeHTML(entry.body)}</div>` : ''}
            </div>
          `;
        }
      });
    }

    html += `</div>`;

    container.innerHTML = html;

    const tabBtn = contentPane.querySelector(`#tab-btn-${childKey}`);
    if (tabBtn) {
      const countBadge = contentPane.querySelector(`#tab-count-${childKey}`);
      if (countBadge) {
        countBadge.textContent = combinedEntries.length > 0 ? combinedEntries.length : '';
      } else {
        const originalLabel = typeof t === 'function' ? t('module.' + childKey + '.title', mod.label) : mod.label;
        tabBtn.innerHTML = `${originalLabel} <span style="font-size:10px;opacity:0.8;background:rgba(255,255,255,0.15);padding:1px 5px;border-radius:10px;margin-left:4px;">${combinedEntries.length}</span>`;
      }
    }

    const sumSpan = contentPane.querySelector(`#child-sum-${childKey}`);
    if (sumSpan) {
      sumSpan.innerHTML = `<span style="opacity:0.7;font-weight:normal;font-size:12px;">(${combinedEntries.length} records)</span>`;
    }
    return;
  }

  // Determine the foreign key column to filter by
  let fkCol = parentKey === 'contract' ? 'contract_id' : parentKey;
  if (parentKey === 'request' && childKey === 'assigned_task') {
    fkCol = 'request_id';
  }
  let fkVal = parentPkVal;
  if (parentKey === 'my_company') {
    if (childKey === 'account') {
      fkCol = 'company_entity';
      fkVal = parentPkVal;
    } else if (childKey === 'my_location') {
      fkCol = 'my_company';
    } else if (childKey === 'policy') {
      fkCol = 'company_id';
      fkVal = parentPkVal;
    } else {
      fkCol = 'company_id';
    }
  }
  else if (parentKey === 'payment') {
    if (childKey === 'mtr') {
      fkCol = 'transaction_id';
      fkVal = (typeof currentRecord !== 'undefined' && currentRecord) ? currentRecord.transaction_id : null;
    }
  }
  else if (parentKey === 'department') fkCol = 'department_id';
  else if (parentKey === 'company') fkCol = 'company_id';
  else if (parentKey === 'finance') fkCol = 'finance_id';
  else if (parentKey === 'policy' || parentKey === 'opportunity_list') fkCol = 'request_type';
  else if (parentKey === 'assigned_task') {
    fkCol = 'task_id';
  }
  else if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(parentKey)) {
    fkCol = (childKey === 'assigned_task' || childKey === 'request_rating') ? 'request_id' : 'request';
  }
  else if (parentKey === 'employee' || parentKey === 'employee_active') {
    if (childKey === 'request') fkCol = 'employee_related';
    else if (childKey === 'payment') fkCol = 'employee_related';
    else if (childKey === 'asset') fkCol = 'employee_related';
    else if (childKey === 'service') fkCol = 'employee_related';
  }
  else if (parentKey === 'ticket' || parentKey === 'support' || childKey === 'ticket_comment') {
    fkCol = 'ticket';
  }

  try {
    let data = [];
    let empOpts = [];

    let lastRes = null;
    const cacheKey = `${parentKey}_${parentPkVal}_${childKey}`;
    if (customData && Array.isArray(customData)) {
      data = sortChildRowsNewestFirst(childKey, [...customData]);
      empOpts = selectCache['employee'] || [];
    } else {
      if (parentKey === 'payment' && childKey === 'mtr' && (!fkVal || fkVal === 'null')) {
        data = [];
      } else if (childKey === 'opportunity_list' && parentPkVal === 'VIRTUAL_OPPORTUNITY') {
        const res = await apiGet('/policies');
        lastRes = res;
        const allPol = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
        data = allPol.filter(r => (r.policy_name || '').toUpperCase().startsWith('OPPORTUNITY') && String(r.policy_id) !== 'VIRTUAL_OPPORTUNITY');
      } else if (childKey === 'comment' || childKey === 'ticket_comment') {
        // Fetch comment data; use employee cache if warm (instant), else render immediately
        // with email fallback and silently re-render names when employee data arrives
        let queryCol = fkCol;
        if (childKey === 'ticket_comment') queryCol = 'ticket';
        const url = (queryCol && fkVal)
          ? `${mod.endpoint}?${queryCol}=${fkVal}&slice=${normalizedParentKey}&summary=false&limit=1000`
          : `${mod.endpoint}?slice=${normalizedParentKey}&summary=false&limit=1000`;
        const res = await apiGet(url);
        lastRes = res;
        data = sortChildRowsNewestFirst(childKey, res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []));
        // Use cached employees immediately if available
        empOpts = selectCache['employee'] || [];
        // Kick off employee fetch in background if not cached
        if (!selectCache['employee']) {
          getSelectOptions('employee').then(opts => {
            empOpts = opts;
            // Re-render comment names once employees arrive (if container still exists)
            const cont = contentPane.querySelector(`#child-table-container-${childKey}`);
            if (cont && opts.length > 0) {
              loadChildTable(childKey, parentKey, parentPkVal);
            }
          }).catch(() => { });
        }
      } else {
        const url = (fkCol && fkVal)
          ? `${mod.endpoint}?${fkCol}=${fkVal}&slice=${normalizedParentKey}&summary=false&limit=1000`
          : `${mod.endpoint}?slice=${normalizedParentKey}&summary=false&limit=1000`;
        const res = await apiGet(url);
        lastRes = res;
        data = sortChildRowsNewestFirst(childKey, res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []));
      }
      window.childTableRawData = window.childTableRawData || {};
      window.childTableRawData[cacheKey] = data;
    }

    // Block rendering until lookups are prefetched to avoid showing raw IDs
    if (!customData) {
      await prefetchLookups(childKey, data).catch(e => console.warn('Prefetch warn:', e));
    }

    // Update count in tab header button and sum span
    const count = (lastRes && lastRes.meta && typeof lastRes.meta.total !== 'undefined' && !customData) ? lastRes.meta.total : data.length;
    if (!customData) {
      const tabBtn = contentPane.querySelector(`#tab-btn-${childKey}`);
      if (tabBtn) {
        // For Detail View 2: update the dedicated count badge span
        const countBadge = contentPane.querySelector(`#tab-count-${childKey}`);
        if (countBadge) {
          countBadge.textContent = count > 0 ? count : '';
        } else {
          const originalLabel = typeof t === 'function' ? t('module.' + childKey + '.title', mod.label) : mod.label;
          tabBtn.innerHTML = `${originalLabel} <span style="font-size:10px;opacity:0.8;background:rgba(255,255,255,0.15);padding:1px 5px;border-radius:10px;margin-left:4px;">${count}</span>`;
        }
      }
    }

    const sumSpan = contentPane.querySelector(`#child-sum-${childKey}`);
    if (sumSpan) {
      sumSpan.innerHTML = '';
    }

    if (childKey === 'contract' && data.length > 0) {
      const groups = {};
      for (const item of data) {
        const type = item.type || 'Unknown';
        const valBefore = parseFloat(item.value_before_vat) || 0;
        const vat = parseFloat(item.vat_value) || 0;
        const total = valBefore + vat;
        const cur = item.currency || 'VND';

        if (!groups[type]) groups[type] = { count: 0, sum: 0, cur };
        groups[type].count++;
        groups[type].sum += total;
      }

      let htmlParts = [];
      for (const [type, info] of Object.entries(groups)) {
        const isSelling = Number(type) === 69 || String(type).toLowerCase() === 'selling';
        const isBuying = Number(type) === 70 || String(type).toLowerCase() === 'buying';
        const color = isSelling ? '#047857' : (isBuying ? '#B91C1C' : '#475569');
        const typeDisplay = typeof t_val === 'function' ? t_val(type) : type;
        htmlParts.push(`<span style="white-space:nowrap; flex-shrink:0;">${typeDisplay}: <span style="color:${color}; font-weight:700;">${formatNumber(info.sum)} ${info.cur}</span> (${info.count} contracts)</span>`);
      }

      if (sumSpan && htmlParts.length > 0) {
        sumSpan.innerHTML = `<div style="display:flex; gap:8px; font-size:11px; color:#64748B; align-items:center; flex-wrap:nowrap;">${htmlParts.join('<span style="border-left: 1px solid #CBD5E1; height:10px; flex-shrink:0;"></span>')}</div>`;
      }
    }

    if (childKey === 'payment' && data.length > 0) {
      const groups = {};
      for (const item of data) {
        const type = item.payment_type || 'Unknown';
        const total = parseFloat(item.total_value) || parseFloat(item.value) || 0;
        const cur = item.currency || 'VND';

        if (!groups[type]) groups[type] = { count: 0, sum: 0, cur };
        groups[type].count++;
        groups[type].sum += total;
      }

      let htmlParts = [];
      for (const [type, info] of Object.entries(groups)) {
        const color = type === 'Incoming' ? '#047857' : (type === 'Outgoing' ? '#B91C1C' : '#475569');
        htmlParts.push(`<span style="white-space:nowrap; flex-shrink:0;">${type}: <span style="color:${color}; font-weight:700;">${formatNumber(info.sum)} ${info.cur}</span> (${info.count} payments)</span>`);
      }

      if (sumSpan && htmlParts.length > 0) {
        sumSpan.innerHTML = `<div style="display:flex; gap:8px; font-size:11px; color:#64748B; align-items:center; flex-wrap:nowrap;">${htmlParts.join('<span style="border-left: 1px solid #CBD5E1; height:10px; flex-shrink:0;"></span>')}</div>`;
      }
    }

    // Calculate sum for financial tables — always use base currency columns
    if (['invoice', 'mtr'].includes(childKey)) {
      let sumCol = '';
      if (childKey === 'invoice') sumCol = 'value_in_vnd';   // value in base currency
      else if (childKey === 'mtr') sumCol = 'amount';

      if (sumCol && data.length > 0) {
        const total = data.reduce((acc, curr) => acc + (parseFloat(curr[sumCol]) || 0), 0);
        if (sumSpan) {
          sumSpan.innerHTML = `<span style="font-size:11px; color:#64748B; font-weight:400; white-space:nowrap; flex-shrink:0;">Total: <span style="color:#111827; font-weight:700;">${formatNumber(total)}</span></span>`;
        }
      }
    }

    // (Legacy grid fallback)
    const childTbody = contentPane.querySelector(`#tbody-${childKey}`);
    if (childTbody) {
      childTbody.innerHTML = buildTableRows(childKey, data);
    }

    if (childKey !== 'comment' && childKey !== 'ticket_comment' && data.length === 0) {
      const activeContainer = contentPane.querySelector(`#child-table-container-${childKey}`);
      if (activeContainer) activeContainer.innerHTML = `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:11px;">${typeof t === 'function' ? t('detail.no_related', 'No related records found.') : 'No related records found.'}</div>`;
      return;
    }

    if (childKey === 'comment' || childKey === 'ticket_comment') {
      const activeContainer = contentPane.querySelector(`#child-table-container-${childKey}`) || container;
      if (activeContainer) {
        if (window.innerWidth <= 900) {
          activeContainer.style.setProperty('overflow', 'visible', 'important');
          activeContainer.style.display = 'block';
          activeContainer.style.removeProperty('flex-direction');
          activeContainer.style.removeProperty('height');
        } else {
          activeContainer.style.setProperty('overflow', 'hidden', 'important');
          activeContainer.style.setProperty('display', 'flex', 'important');
          activeContainer.style.setProperty('flex-direction', 'column', 'important');
          activeContainer.style.setProperty('height', '100%', 'important');
        }
      }
      window.inlineEmpOpts = empOpts;
      contentPane.selectedInlineTags = [];

      const empMap = {};
      empOpts.forEach(o => {
        if (o.email) empMap[o.email.toLowerCase()] = o.full_name || o.email.split('@')[0];
        if (o.employee_id) empMap[o.employee_id.toLowerCase()] = o.full_name || o.employee_id;
      });

      sortChildRowsNewestFirst(childKey, data);

      let html = `
        <style>
        .modern-tag-chip {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 4px 10px;
            border-radius: 16px;
            background: rgba(2, 132, 199, 0.1);
            color: #0284c7;
            font-size:10px;
            font-weight: 600;
            margin: 2px;
            border: 1px solid rgba(2, 132, 199, 0.2);
        }
        .modern-tag-chip .remove-btn {
            cursor: pointer;
            font-size:13px;
            font-weight: bold;
            opacity: 0.6;
            transition: opacity 0.2s;
        }
        .modern-tag-chip .remove-btn:hover {
            opacity: 1;
        }
        .tag-dropdown-item {
            padding: 8px 12px;
            cursor: pointer;
            font-size:11px;
            transition: background 0.2s;
            color: var(--text-primary);
            border-bottom: 1px solid var(--border-light);
        }
        .tag-dropdown-item:last-child {
            border-bottom: none;
        }
        .tag-dropdown-item:hover {
            background: var(--bg-hover);
        }
        .btn-send-modern {
            padding: 6px 14px;
            border-radius: 8px;
            font-size:10px;
            font-weight: 600;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            gap: 6px;
        }
        .btn-send-modern:hover {
            transform: translateY(-1px);
        }
        .btn-send-modern:active {
            transform: scale(0.98);
        }
        .tag-search-input {
            width: 100%; height: 40px; border-radius: 8px; 
            padding: 8px 12px; font-size:13px; 
            border: 1px solid #E5E7EB; 
            background: #FFFFFF; 
            color: #111827; outline: none; 
            transition: all 0.2s ease;
            box-sizing: border-box;
        }
        .tag-search-input:focus {
            border-color: var(--accent);
        }
        .inline-comment-box {
            padding: 12px; 
            background: var(--bg-card); 
            border-top: 1px solid var(--border);
            border-radius: 0 0 12px 12px;
            box-shadow: 0 -4px 15px rgba(0,0,0,0.03);
            position: sticky;
            bottom: 0;
            z-index: 20;
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        </style>
        <div class="comments-wrapper" style="display:flex; flex-direction:column; position:relative; background: var(--bg-default); width:100%; height:100%;">
      `;

      html += '<div class="comments-stream" style="padding: 12px; display:flex; flex-direction:column; gap:8px; flex:1; overflow-y:auto;">';
      if (data.length === 0) {
        html += `<div style="padding:40px 20px; text-align:center; color:var(--text-muted); font-size:11px; flex:1; display:flex; flex-direction:column; justify-content:center; align-items:center;">
           <span class="material-symbols-rounded" style="font-size:29px; opacity:0.5; margin-bottom:8px;">forum</span>
           <div>${typeof t === 'function' ? t('detail.no_related', 'No related records found.') : 'No related records found.'}</div>
         </div>`;
      } else {
        data.forEach(cmt => {
          const createdByKey = (cmt.created_by || '').toLowerCase();
          const commentByKey = (cmt.comment_by || '').toLowerCase();
          const empObj = empOpts.find(o =>
            (o.email && o.email.toLowerCase() === createdByKey) ||
            (o.employee_id && o.employee_id.toLowerCase() === createdByKey) ||
            (o.email && o.email.toLowerCase() === commentByKey) ||
            (o.employee_id && o.employee_id.toLowerCase() === commentByKey)
          );
          const authorName = empObj ? empObj.full_name : (empMap[createdByKey] || cmt.created_by || 'System');
          const authorInitial = authorName.substring(0, 1).toUpperCase();
          const date = formatDateTime(cmt.comment_date || cmt.created_date) || '';
          const content = escapeHTML(cmt.comment || '');
          let attachmentsHtml = '';
          if (cmt.file || cmt.link) {
            attachmentsHtml += `<div style="margin-top:10px; display:flex; flex-direction:column; gap:6px;">`;
            if (cmt.file) {
              let fileList = [];
              try {
                if (String(cmt.file).startsWith('[')) {
                  fileList = JSON.parse(cmt.file);
                } else {
                  fileList = String(cmt.file).split(',').map(s => s.trim()).filter(Boolean);
                }
              } catch (e) {
                fileList = [cmt.file];
              }
              fileList.forEach(fileStr => {
                const isImg = fileStr.startsWith('data:image') || /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i.test(fileStr);
                if (isImg) {
                  attachmentsHtml += `<div style="border:1px solid var(--border); border-radius:6px; overflow:hidden; display:inline-block; max-width:100%; cursor:pointer;" onclick="const m=document.createElement('div');m.style.position='fixed';m.style.inset='0';m.style.background='rgba(0,0,0,0.8)';m.style.zIndex='9999';m.style.display='flex';m.style.alignItems='center';m.style.justifyContent='center';m.onclick=()=>m.remove();const i=document.createElement('img');i.src='${fileStr}';i.style.maxWidth='90%';i.style.maxHeight='90%';i.style.borderRadius='8px';m.appendChild(i);document.body.appendChild(m);"><img src="${fileStr}" style="width:100%; height:auto; display:block; max-height:200px; object-fit:contain;" title="Click to enlarge" /></div>`;
                } else {
                  const rawName = formatFileNameDisplay(fileStr);
                  const downloadFileName = escapeHTML(rawName);
                  attachmentsHtml += `<a href="${fileStr}" target="_blank" download="${downloadFileName}" style="display:inline-flex; align-items:center; gap:6px; padding:6px 12px; background:var(--bg-hover); border:1px solid var(--border); border-radius:6px; font-size:11px; color:var(--text); text-decoration:none;"><span class="material-symbols-rounded" style="font-size:14px;">attach_file</span> ${downloadFileName}</a>`;
                }
              });
            }
            if (cmt.link) {
              attachmentsHtml += `<a href="${cmt.link}" target="_blank" style="display:inline-flex; align-items:center; gap:6px; padding:6px 12px; background:var(--bg-hover); border:1px solid var(--border); border-radius:6px; font-size:10px; color:var(--accent); text-decoration:none; word-break:break-all;"><span class="material-symbols-rounded" style="font-size:13px;">link</span> ${escapeHTML(cmt.link)}</a>`;
            }
            attachmentsHtml += `</div>`;
          }

          let toTags = '';
          if (cmt.tag) {
            const toArr = Array.isArray(cmt.tag) ? cmt.tag : (typeof cmt.tag === 'string' ? cmt.tag.split(',') : []);
            if (toArr.length > 0) {
              const tagHtml = toArr.map(email => {
                const cleanEmail = email.trim();
                const dispName = empMap[cleanEmail.toLowerCase()] || cleanEmail.split('@')[0];
                return `<span style="display:inline-block; padding:2px 8px; background:rgba(2, 132, 199, 0.1); color:#0284c7; border-radius:12px; font-size:8px; font-weight:700; margin-right:4px;">@${escapeHTML(dispName)}</span>`;
              }).join('');
              toTags = `<div style="margin-bottom:8px; display:flex; align-items:center; flex-wrap:wrap;">${tagHtml}</div>`;
            }
          }

          const isMyComment = (typeof authUser !== 'undefined' && (
            (authUser.email && authUser.email.toLowerCase() === (cmt.created_by || '').toLowerCase()) ||
            (authUser.employee_id && authUser.employee_id.toLowerCase() === (cmt.created_by || '').toLowerCase()) ||
            (authUser.email && authUser.email.toLowerCase() === (cmt.comment_by || '').toLowerCase()) ||
            (authUser.employee_id && authUser.employee_id.toLowerCase() === (cmt.comment_by || '').toLowerCase())
          ));

          const formattedDate = formatDateTime(cmt.comment_date || cmt.created_date) || date;

          const requesterEmail = currentRecord ? (currentRecord.requester || currentRecord.sr_creater || currentRecord.created_by) : null;
          const isDevComment = (childKey === 'ticket_comment') && (
            (cmt.created_by === 'IT support' || cmt.comment_by === 'IT support') ||
            (cmt.logs && cmt.logs.origin === 'helpdesk') ||
            (requesterEmail && cmt.created_by !== requesterEmail && cmt.comment_by !== requesterEmail)
          );
          const displayAuthorInitial = (authorName === 'IT support') ? 'IT' : authorInitial;
          const cardBg = (childKey === 'ticket_comment') ? (isDevComment ? '#FFEDD5' : '#F8FAFC') : '#FFFFFF';
          const cardBorder = (childKey === 'ticket_comment') ? (isDevComment ? '#FDBA74' : '#E2E8F0') : '#E5E7EB';
          const cardAlign = (childKey === 'ticket_comment') ? (isDevComment ? 'flex-end' : 'flex-start') : 'flex-start';
          const cardWidth = (childKey === 'ticket_comment') ? 'fit-content' : '100%';
          const cardMinWidth = (childKey === 'ticket_comment') ? '320px' : 'none';
          const cardMaxWidth = (childKey === 'ticket_comment') ? '85%' : '100%';
          const cardPadding = (childKey === 'ticket_comment') ? '12px 16px' : '16px';
          const cardShadow = (childKey === 'ticket_comment') ? '0 1px 2px rgba(0,0,0,0.04)' : 'none';

          const authorEmail = empObj ? empObj.email : (cmt.created_by && cmt.created_by.includes('@') ? cmt.created_by : '');
          const replyTagVal = authorEmail || cmt.comment_by || cmt.created_by || authorName;

          html += `
              <div class="comment-card ${isMyComment ? 'my-comment' : ''}" data-comment-id="${cmt.comment_id}" style="margin-bottom:8px; background:${cardBg}; padding:${cardPadding}; border-radius:12px; border:1px solid ${cardBorder}; box-shadow:${cardShadow}; max-width:${cardMaxWidth}; align-self:${cardAlign}; width:${cardWidth}; min-width:${cardMinWidth};">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; gap:20px;">
                  <div style="display:flex; align-items:center; gap:10px;">
                    <div style="width:32px; height:32px; border-radius:50%; background:#F97316; color:#fff; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:700; flex-shrink:0; letter-spacing:0.5px;">${displayAuthorInitial}</div>
                    <div style="display:flex; flex-direction:column; gap:1px;">
                      <span style="font-size:13px; font-weight:600; color:#111827; line-height:1.3;">${escapeHTML(authorName)}</span>
                      <span style="font-size:11px; color:#9CA3AF; font-weight:400;">${formattedDate}</span>
                    </div>
                  </div>
                  <div style="display:flex; gap:4px; margin-top:2px;">
                    <button style="padding:3px 6px; border:none; background:transparent; cursor:pointer; color:#9CA3AF; border-radius:4px; transition:color 0.2s;" onmouseover="this.style.color='#6B7280'" onmouseout="this.style.color='#9CA3AF'" onclick="window.replyToComment(this, '${escapeHTML(replyTagVal)}', '${cmt.comment_id}', '${parentKey}', '${parentPkVal}')" title="${t('btn.reply', 'Reply')}"><span class="material-symbols-rounded" style="font-size:16px;">reply</span></button>
                    ${isMyComment ? `<button style="padding:3px 6px; border:none; background:transparent; cursor:pointer; color:#9CA3AF; border-radius:4px; transition:color 0.2s;" onmouseover="this.style.color='#EF4444'" onmouseout="this.style.color='#9CA3AF'" onclick="confirmDelete('${childKey}', '${cmt.comment_id}', t('msg.this_comment', 'this comment'))" title="${t('btn.delete', 'Delete')}"><span class="material-symbols-rounded" style="font-size:16px;">delete</span></button>` : ''}
                  </div>
                </div>
                ${toTags}
                <div style="font-size:13px; color:#374151; line-height:1.6; white-space:pre-wrap; padding-left:42px;">${content}</div>
                ${attachmentsHtml}
              </div>
            `;
        });
      }
      html += '</div>'; // End comments-stream

      // Render the sticky comment form at the bottom
      html += `
        <div class="inline-comment-box" style="padding: 16px; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); position: sticky; bottom: 0; z-index: 20; display: flex; flex-direction: column; gap: 12px; margin-top: 12px;">
           <!-- Tag Section -->
           <div style="display:flex; flex-direction:column; position:relative; gap:6px; margin-bottom: 2px;">
              <div style="display:flex; align-items:center; gap:6px; color:#475569; font-size:12px; font-weight:600;">
                 <span class="material-symbols-rounded" style="font-size:15px; color:#9CA3AF;">sell</span>
                 <span>${typeof t === 'function' ? t('msg.tag_people', 'Tag People') : 'Tag People'}</span>
              </div>
              
              <!-- Chips container -->
              <div id="selected-tags-chips" style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom: 2px;"></div>
              
              <div style="position:relative; width:100%;">
                <input type="text" id="tag-search-input" class="tag-search-input" placeholder="Type name or email to tag..." oninput="window.filterInlineTags(this)" onfocus="window.filterInlineTags(this)">
                <!-- Dropdown menu -->
                <div id="tag-search-dropdown" style="display:none; position:absolute; left:0; right:0; bottom:100%; margin-bottom:4px; max-height:150px; overflow-y:auto; background:#FFFFFF; border:1px solid #E5E7EB; border-radius:6px; box-shadow:0 4px 6px -1px rgba(0,0,0,0.1); z-index:100;"></div>
              </div>
           </div>

           <!-- Textarea -->
           <textarea id="inline-comment-text" style="width:100%; min-height:96px; padding:12px; resize:none; font-size:13px; border-radius:8px; border:1px solid #E5E7EB; background:#FFFFFF; color:#111827; font-family:inherit; outline:none; transition:border-color 0.2s; line-height:1.5; box-sizing:border-box;" placeholder="${t('msg.write_comment', 'Write a comment...')}" onfocusin="this.style.borderColor='#F97316'" onfocusout="this.style.borderColor='#E5E7EB'"></textarea>
           
           <!-- Actions Row -->
           <div style="display:flex; gap:8px; align-items:center; justify-content:space-between; flex-wrap:wrap;">
              <div style="display:flex; gap:8px; align-items:center;">
                 <input type="file" id="inline-comment-file" style="display:none;" onchange="window.handleInlineFileChange(this)">
                 <button onclick="this.closest('.inline-comment-box').querySelector('#inline-comment-file').click()" style="display:inline-flex; align-items:center; gap:5px; padding:8px 16px; height:40px; border:1px solid #E5E7EB; border-radius:8px; background:#FFFFFF; color:#475569; font-size:13px; font-weight:500; cursor:pointer; font-family:inherit; transition:all 0.2s; white-space:nowrap; box-sizing:border-box;" onmouseover="this.style.borderColor='#F97316'; this.style.color='#F97316';" onmouseout="this.style.borderColor='#E5E7EB'; this.style.color='#475569';"><span class="material-symbols-rounded" style="font-size:15px;">attach_file</span>${t('btn.attach_file', 'Attach File')}</button>
                 <input type="hidden" id="inline-comment-file-b64">
                 <span id="inline-file-name" style="font-size:11px; color:#9CA3AF; max-width:100px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></span>
                 <button onclick="const r=this.closest('.inline-comment-box').querySelector('#inline-link-row'); r.style.display = r.style.display==='none'?'flex':'none';" style="display:inline-flex; align-items:center; gap:5px; padding:8px 16px; height:40px; border:1px solid #E5E7EB; border-radius:8px; background:#FFFFFF; color:#475569; font-size:13px; font-weight:500; cursor:pointer; font-family:inherit; transition:all 0.2s; white-space:nowrap; box-sizing:border-box;" onmouseover="this.style.borderColor='#F97316'; this.style.color='#F97316';" onmouseout="this.style.borderColor='#E5E7EB'; this.style.color='#475569';"><span class="material-symbols-rounded" style="font-size:15px;">link</span>Attached Link</button>
              </div>
              <button onclick="window.submitInlineComment(this, '${parentKey}', '${parentPkVal}', '${childKey}')" style="display:inline-flex; align-items:center; gap:6px; padding:8px 20px; height:40px; border:none; border-radius:8px; background:#F97316; color:#FFFFFF; font-size:14px; font-weight:600; cursor:pointer; font-family:inherit; transition:background 0.2s; flex-shrink:0; box-sizing:border-box;" onmouseover="this.style.background='#EA580C'" onmouseout="this.style.background='#F97316'">${typeof t === 'function' ? t('btn.send', 'Send') : 'Send'} <span class="material-symbols-rounded" style="font-size:15px;">send</span></button>
           </div>
           <!-- Link input row (hidden by default) -->
           <div id="inline-link-row" style="display:none; align-items:center; gap:8px;">
             <span class="material-symbols-rounded" style="font-size:15px; color:#9CA3AF;">link</span>
             <input type="text" id="inline-comment-link" style="flex:1; height:34px; border:1px solid #E5E7EB; border-radius:6px; padding:4px 12px; font-size:12px; background:#FFFFFF; color:#111827; font-family:inherit; outline:none;" placeholder="🔗 ${t('msg.attached_link', 'Paste a link...')}">
           </div>
        </div>
      `;
      html += '</div>'; // End flex container
      const activeContainerComment = contentPane.querySelector(`#child-table-container-${childKey}`) || container;
      if (activeContainerComment) {
        activeContainerComment.innerHTML = html;
        const box = activeContainerComment.querySelector('.inline-comment-box');
        if (box) box.selectedInlineTags = [];
        setTimeout(() => {
          const stream = activeContainerComment.querySelector('.comments-stream');
          if (stream) stream.scrollTop = stream.scrollHeight;
        }, 50);
      }

      // Handlers are defined globally
    } else {
      const isDetail2 = ['my_request', 'my_approval', 'my_task', 'my_team', 'payment', 'asset', 'account', 'service', 'employee', 'request', 'contract'].includes(parentKey);
      let html = '';
      if (data.length === 0) {
        html = isDetail2 ? `
             <div style="text-align:center; padding:32px 16px; background:#F8FAFC; border-radius:12px; border:1px dashed #E2E8F0; margin:8px 0;">
               <span class="material-symbols-rounded" style="font-size:29px; color:#94A3B8; margin-bottom:8px; opacity:0.6;">receipt_long</span>
               <div style="font-size:12px; color:#64748B;">${t('detail.no_records', 'No records found.')}</div>
             </div>
           ` : `
             <div style="text-align:center; padding:32px 16px; background:var(--bg-hover); border-radius:12px; border:1px dashed var(--border-light); margin:8px 0;">
               <span class="material-symbols-rounded" style="font-size:29px; color:var(--text-muted); margin-bottom:8px; opacity:0.6;">receipt_long</span>
               <div style="font-size:12px; color:var(--text-secondary);">${t('detail.no_records', 'No records found.')}</div>
             </div>
           `;
      } else {
        let cols = mod.columns.filter(c => !c.hidden);
        if (childKey === 'mtr' && parentKey === 'account') {
          cols = [
            { key: 'transaction_date', label: 'Transaction Date' },
            { key: 'description', label: 'Description' },
            { key: 'transaction_type', label: 'Transaction Type' },
            { key: 'amount', label: 'Amount' },
            { key: 'exchange_rate', label: 'Exchange Rate' },
            { key: 'currency', label: 'Currency' },
            { key: 'status', label: 'Status', badge: true },
            { key: 'note', label: 'Note' }
          ];
        }

        if (['request', 'my_request', 'my_approval', 'my_task', 'my_team', 'contract'].includes(parentKey)) {
          cols = cols.filter(c => c.key !== 'request');
        }

        if (isDetail2) {
          html = `
                 <style>
                   .child-table-row:hover {
                     background-color: #F8FAFC !important;
                   }
                 </style>
                 <div class="table-responsive" style="margin: 0; overflow-x: auto; width:100%; border: none; border-radius: 0; background: transparent; box-shadow: none;">
                   <table class="table modern-table" style="width: 100%; min-width: max-content; border-collapse: collapse; margin: 0;">
                     <thead>
                       <tr style="border-bottom: 1px solid #E2E8F0; background: #F8FAFC;">
                         ${(
              ['payment', 'contract', 'invoice'].includes(childKey) ||
              (childKey === 'mtr' && parentKey === 'account') ||
              (['request', 'my_request', 'my_approval', 'my_task', 'my_team', 'my_company'].includes(parentKey) && isChildTableActionAllowed(childKey, 'add', parentKey))
            ) ? `<th style="padding: 12px 14px; text-align: center; font-size:11px; font-weight: 600; text-transform: uppercase; color: #64748B; letter-spacing: 0.5px; white-space: nowrap; width: 50px;">${t('col.actions', 'Actions')}</th>` : ''}
                         ${cols.map(c => `<th style="padding: 12px 14px; text-align: left; font-size:11px; font-weight: 600; text-transform: uppercase; color: #64748B; letter-spacing: 0.5px; white-space: nowrap;">${escapeHTML(t(c.labelKey || ('col.' + c.key), c.label))}</th>`).join('')}
                       </tr>
                     </thead>
                     <tbody>
                       ${data.map(row => {
              const pkVal = row[mod.pk];
              const resolvedRow = { ...row };
              if (childKey === 'contract') {
                resolvedRow.total_value = (parseFloat(row.value_before_vat) || 0) + (parseFloat(row.vat_value) || 0);
              }
              cols.forEach(c => {
                const virtualVal = typeof resolveVirtualColumn === 'function' ? resolveVirtualColumn(childKey, c.key, row) : undefined;
                if (virtualVal !== undefined) {
                  resolvedRow[c.key] = virtualVal;
                } else {
                  resolvedRow[c.key] = resolveLookupValue(childKey, c.key, resolvedRow[c.key]);
                }
              });

              const rowClickTarget = childKey === 'opportunity_list' ? 'policy' : childKey;
              return `
                           <tr onclick="window.location.hash = '${rowClickTarget}/${pkVal}'" style="cursor: pointer; border-bottom: 1px solid #F1F5F9; transition: background 0.15s;" class="child-table-row">
                             ${['payment', 'contract', 'invoice'].includes(childKey) ? `
                                <td style="padding: 6px 14px; text-align: center;" onclick="event.stopPropagation();">
                                  <button type="button" class="row-action-menu-btn" title="Quick actions" onclick="toggleRowActionMenu('${childKey}', '${pkVal}', this, event)">
                                    <span class="material-symbols-rounded" style="font-size:18px; pointer-events:none; color: #64748B;">more_vert</span>
                                  </button>
                                </td>
                              ` : (childKey === 'mtr' && parentKey === 'account') ? `
                               <td style="padding: 6px 14px; text-align: center;" onclick="event.stopPropagation();">
                                 <button type="button" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); duplicateRecord('mtr', '${pkVal}')" title="Copy / Duplicate" style="display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 1px solid #E5E7EB; border-radius: 6px; background: #FFFFFF; color: #475569; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.borderColor='var(--accent)'; this.style.color='var(--accent)'" onmouseout="this.style.borderColor='#E5E7EB'; this.style.color='#475569'">
                                   <span class="material-symbols-rounded" style="font-size: 16px;">content_copy</span>
                                 </button>
                               </td>
                             ` : (['request', 'my_request', 'my_approval', 'my_task', 'my_team', 'my_company'].includes(parentKey) && isChildTableActionAllowed(childKey, 'add', parentKey) && childKey !== 'assigned_task') ? `
                               <td style="padding: 6px 14px; text-align: center; white-space: nowrap;" onclick="event.stopPropagation();">
                                 <button type="button" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); duplicateRecord('${childKey}', '${pkVal}')" title="Copy / Duplicate" style="display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 1px solid #E5E7EB; border-radius: 6px; background: #FFFFFF; color: #475569; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.borderColor='var(--accent)'; this.style.color='var(--accent)'" onmouseout="this.style.borderColor='#E5E7EB'; this.style.color='#475569'">
                                   <span class="material-symbols-rounded" style="font-size: 16px;">content_copy</span>
                                 </button>
                               </td>
                             ` : ''}
                             ${cols.map((c, colIdx) => {
                let val = resolvedRow[c.key];
                if (val === null || val === undefined) val = '';
                const k = String(c.key).toLowerCase();
                const l = String(c.label).toLowerCase();
                let displayVal = String(val);

                if (['due_date', 'payment_date', 'start_date', 'end_date', 'purchase_date', 'contract_signed_date', 'transaction_date', 'invoice_date'].includes(c.key)) {
                  displayVal = formatDateMON(val);
                } else if (c.key === 'log_time' || c.key === 'created_date' || c.key === 'updated_date') {
                  displayVal = formatDateTime(val);
                } else if (k.endsWith('_date') || l.includes('date') || (typeof val === 'string' && val.match(/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}/))) {
                  displayVal = formatDateTime(val);
                } else if (k.includes('rate')) {
                  displayVal = formatExchangeRate(val);
                } else if ((k.includes('amount') || k.includes('price') || k.includes('cost') || k.includes('total') || k.includes('budget') || k.includes('tax') || k.includes('value') || k.includes('balance')) && !k.includes('type')) {
                  displayVal = formatNumber(val);
                }

                if ((c.key === 'point' || c.key === 'rating_point') && (childKey === 'request_rating' || childKey === 'rating')) {
                  const pointVal = parseInt(val) || 0;
                  let starsHTML = '';
                  for (let i = 1; i <= 5; i++) {
                    const starColor = i <= pointVal ? '#EAB308' : '#D1D5DB';
                    starsHTML += `<span class="material-symbols-rounded" style="font-size:16px; color:${starColor}; vertical-align:middle; line-height:1;">star</span>`;
                  }
                  const cellContent = `${starsHTML} <span style="font-size:11px; color:#64748B; font-weight:600; margin-left:4px; vertical-align:middle;">(${pointVal})</span>`;
                  return `<td style="padding: 12px 14px; font-size: 13px; color: #334155; white-space: nowrap;">${cellContent}</td>`;
                }

                let cellContentHTML = '';
                if ((c.badge || ['status', 'payment_status', 'invoice_status', 'sr_status', 'process_status', 'account_status', 'payment_type'].includes(c.key)) && val !== undefined && val !== null && val !== '') {
                  const translatedVal = (typeof t_val === 'function') ? t_val(val) : String(val);
                  const customColor = row[c.key + '_color'] || null;
                  const valLower = String(translatedVal).toLowerCase().trim();
                  let cls = 'badge-blue';
                  let style = '';
                  if (customColor) {
                    style = `background: ${customColor}15; color: ${customColor}; border: 1px solid ${customColor}33;`;
                  } else {
                    cls = ['active', 'approved', 'completed', 'open', 'true', 'yes', 'hoạt động', 'đã duyệt', 'hoàn thành', 'đã thanh toán', 'đã phát hành', 'khoản thu', 'incoming'].includes(valLower) ? 'badge-active' :
                      ['inactive', 'resigned', 'rejected', 'cancelled', 'canceled', 'closed', 'false', 'no', 'void', 'ngừng hoạt động', 'từ chối', 'đã hủy', 'khoản chi', 'outgoing'].includes(valLower) ? 'badge-inactive' : 'badge-blue';
                  }
                  cellContentHTML = `<span class="badge ${cls}" style="font-size: 11px; padding: 4px 8px; border-radius: 6px; ${style}">${escapeHTML(translatedVal)}</span>`;
                } else {
                  const display = displayVal.length > 80 ? displayVal.substring(0, 78) + '…' : displayVal;
                  cellContentHTML = escapeHTML(display);
                }

                if (colIdx === 0) {
                  cellContentHTML = `<span style="font-weight: 600; color: #1E293B;">${cellContentHTML}</span>`;
                }

                return `<td style="padding: 12px 14px; font-size: 13px; color: #334155; white-space: nowrap;" title="${escapeHTML(displayVal)}">${cellContentHTML}</td>`;
              }).join('')}
                           </tr>
                         `;
            }).join('')}
                     </tbody>
                   </table>
                 </div>
               `;
        } else {
          html = `
                 <style>
                   .child-table-row:hover {
                     background-color: var(--bg-hover) !important;
                   }
                 </style>
                 <div class="table-responsive" style="margin: 8px 0; overflow-x: auto; width:100%; border: 1px solid var(--border); border-radius: 12px; background: var(--bg-card);">
                   <table class="table modern-table" style="width: 100%; border-collapse: collapse; margin: 0;">
                     <thead>
                       <tr style="border-bottom: 1px solid var(--border);">
                         ${cols.map(c => `<th style="padding: 10px 14px; text-align: left; font-size:10px; font-weight: 600; text-transform: uppercase; color: var(--text-muted); letter-spacing: 0.5px; white-space: nowrap;">${escapeHTML(t('col.' + c.key, c.label))}</th>`).join('')}
                       </tr>
                     </thead>
                     <tbody>
                       ${data.map(row => {
            const pkVal = row[mod.pk];
            const resolvedRow = { ...row };
            if (childKey === 'contract') {
              resolvedRow.total_value = (parseFloat(row.value_before_vat) || 0) + (parseFloat(row.vat_value) || 0);
            }
            cols.forEach(c => {
              const virtualVal = typeof resolveVirtualColumn === 'function' ? resolveVirtualColumn(childKey, c.key, row) : undefined;
              if (virtualVal !== undefined) {
                resolvedRow[c.key] = virtualVal;
              } else {
                resolvedRow[c.key] = resolveLookupValue(childKey, c.key, row[c.key]);
              }
            });

            const rowClickTarget = childKey === 'opportunity_list' ? 'policy' : childKey;

            return `
                           <tr onclick="window.location.hash = '${rowClickTarget}/${pkVal}'" style="cursor: pointer; border-bottom: 1px solid var(--border-light); transition: background 0.15s;" class="child-table-row">

                             ${cols.map(c => {
              let val = resolvedRow[c.key];
              if (val === null || val === undefined) val = '';
              const k = String(c.key).toLowerCase();
              const l = String(c.label).toLowerCase();
              let displayVal = String(val);

              if (c.key === 'log_time' || c.key === 'created_date' || c.key === 'updated_date') {
                displayVal = formatDateTime(val);
              } else if (k.endsWith('_date') || l.includes('date') || (typeof val === 'string' && val.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/))) {
                displayVal = formatDateTime(val);
              } else if (k.includes('rate')) {
                displayVal = formatExchangeRate(val);
              } else if ((k.includes('amount') || k.includes('price') || k.includes('cost') || k.includes('total') || k.includes('budget') || k.includes('tax') || k.includes('value') || k.includes('balance')) && !k.includes('type')) {
                displayVal = formatNumber(val);
              }

              if ((c.badge || ['status', 'payment_status', 'invoice_status', 'sr_status', 'process_status', 'account_status', 'payment_type'].includes(c.key)) && val !== undefined && val !== null && val !== '') {
                const translatedVal = (typeof t_val === 'function') ? t_val(val) : String(val);
                const customColor = row[c.key + '_color'] || null;
                const valLower = String(translatedVal).toLowerCase().trim();
                let cls = 'badge-blue';
                let style = '';
                if (customColor) {
                  style = `background: ${customColor}15; color: ${customColor}; border: 1px solid ${customColor}33;`;
                } else {
                  cls = ['active', 'approved', 'completed', 'open', 'true', 'yes', 'hoạt động', 'đã duyệt', 'hoàn thành', 'đã thanh toán', 'đã phát hành', 'khoản thu', 'incoming'].includes(valLower) ? 'badge-active' :
                    ['inactive', 'resigned', 'rejected', 'cancelled', 'canceled', 'closed', 'false', 'no', 'void', 'ngừng hoạt động', 'từ chối', 'đã hủy', 'khoản chi', 'outgoing'].includes(valLower) ? 'badge-inactive' : 'badge-blue';
                }
                return `<td style="padding: 10px 14px; font-size:12px; white-space: nowrap;"><span class="badge ${cls}" style="${style}">${escapeHTML(translatedVal)}</span></td>`;
              }

              const display = displayVal.length > 80 ? displayVal.substring(0, 78) + '…' : displayVal;
              return `<td style="padding: 10px 14px; font-size:12px; color: var(--text-primary); white-space: nowrap;" title="${escapeHTML(displayVal)}">${escapeHTML(display)}</td>`;
            }).join('')}
                           </tr>
                         `;
          }).join('')}
                     </tbody>
                   </table>
                 </div>
               `;
        }
      }
      const activeContainer = contentPane.querySelector(`#child-table-container-${childKey}`) || container;
      if (activeContainer) {
        activeContainer.innerHTML = html;
        applyChildTablePagination(activeContainer, childKey);
      }
    }
  } catch (err) {
    const activeContainer = contentPane.querySelector(`#child-table-container-${childKey}`) || container;
    if (activeContainer) activeContainer.innerHTML = `<div style="padding:20px;text-align:center;color:#ef4444;font-size:12px;">${t('detail.failed_load', 'Failed to load records:')} ${err.message}</div>`;
  }
}

// ============================================================
// GLOBAL INLINE COMMENT HANDLERS (Multi-tab Safe & Context-aware)
// ============================================================
window.addInlineTag = function (el, email, fullName) {
  const commentBox = el.closest('.inline-comment-box');
  if (!commentBox) return;
  if (!commentBox.selectedInlineTags) commentBox.selectedInlineTags = [];
  if (!commentBox.selectedInlineTags.includes(email)) {
    commentBox.selectedInlineTags.push(email);
    window.renderSelectedTags(commentBox);
  }
  const searchInput = commentBox.querySelector('#tag-search-input');
  if (searchInput) searchInput.value = '';
  const dropdown = commentBox.querySelector('#tag-search-dropdown');
  if (dropdown) dropdown.style.display = 'none';
};

window.removeInlineTag = function (el, email) {
  const commentBox = el.closest('.inline-comment-box');
  if (!commentBox) return;
  if (!commentBox.selectedInlineTags) commentBox.selectedInlineTags = [];
  commentBox.selectedInlineTags = commentBox.selectedInlineTags.filter(e => e !== email);
  window.renderSelectedTags(commentBox);
};

window.renderSelectedTags = function (commentBox) {
  if (!commentBox) return;
  const container = commentBox.querySelector('#selected-tags-chips');
  if (!container) return;

  if (!commentBox.selectedInlineTags || commentBox.selectedInlineTags.length === 0) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = commentBox.selectedInlineTags.map(email => {
    const name = (window.inlineEmpOpts || []).find(o => o.email === email)?.full_name || email.split('@')[0];
    return `
      <span class="modern-tag-chip">
        @${escapeHTML(name)}
        <span class="remove-btn" onclick="window.removeInlineTag(this, '${escapeHTML(email)}')">&times;</span>
      </span>
    `;
  }).join('');
};

window.filterInlineTags = function (inputEl) {
  const query = inputEl.value;
  const commentBox = inputEl.closest('.inline-comment-box');
  if (!commentBox) return;
  const dropdown = commentBox.querySelector('#tag-search-dropdown');
  if (!dropdown) return;

  if (!query) {
    dropdown.style.display = 'none';
    return;
  }

  const filtered = (window.inlineEmpOpts || []).filter(o =>
    (o.full_name || '').toLowerCase().includes(query.toLowerCase()) ||
    (o.email || '').toLowerCase().includes(query.toLowerCase())
  ).slice(0, 8);

  if (filtered.length === 0) {
    dropdown.innerHTML = '<div style="padding:8px 12px; font-size:11px; color:var(--text-muted);">No matching employees</div>';
  } else {
    dropdown.innerHTML = filtered.map(o => `
      <div class="tag-dropdown-item" onclick="window.addInlineTag(this, '${escapeHTML(o.email)}', '${escapeHTML(o.full_name || '')}')">
        <strong>${escapeHTML(o.full_name || '')}</strong> <span style="opacity:0.7; font-size:10px;">(${escapeHTML(o.email)})</span>
      </div>
    `).join('');
  }
  dropdown.style.display = 'block';
};

window.submitInlineComment = async function (btn, parentKey, parentPkVal, childKey = 'comment') {
  const commentBox = btn.closest('.inline-comment-box');
  if (!commentBox) return;

  if (commentBox._isSubmitting) return;
  commentBox._isSubmitting = true;
  btn.disabled = true;
  const origOpacity = btn.style.opacity;
  btn.style.opacity = '0.5';

  const textEl = commentBox.querySelector('#inline-comment-text');
  const linkEl = commentBox.querySelector('#inline-comment-link');
  const fileEl = commentBox.querySelector('#inline-comment-file-b64');
  const nameEl = commentBox.querySelector('#inline-file-name');

  if (nameEl && nameEl.textContent.includes('Uploading')) {
    showToast(typeof t === 'function' ? t('msg.file_uploading', 'File is still uploading, please wait a moment...') : 'File is still uploading, please wait a moment...', 'warning');
    commentBox._isSubmitting = false;
    btn.disabled = false;
    btn.style.opacity = origOpacity;
    return;
  }

  const text = textEl ? textEl.value : '';
  const link = linkEl ? linkEl.value : '';
  const file = fileEl ? fileEl.value : '';

  const tags = commentBox.selectedInlineTags || [];

  if (!text && !file && !link) {
    showToast(typeof t === 'function' ? t('toast.empty_comment', 'Please enter a comment or attach a file/link') : 'Please enter a comment or attach a file/link', 'error');
    commentBox._isSubmitting = false;
    btn.disabled = false;
    btn.style.opacity = origOpacity;
    return;
  }

  let dbCol = parentKey;
  if (['my_request', 'my_approval', 'my_task', 'my_team', 'request'].includes(parentKey)) dbCol = 'request';
  else if (parentKey === 'support' || parentKey === 'ticket') dbCol = 'ticket';

  const body = {
    [dbCol]: parentPkVal,
    comment: text,
    link: link,
    file: file,
    tag: tags.join(',')
  };

  try {
    await apiPost('/table/' + childKey, body);
    showToast(typeof t === 'function' ? t('toast.comment_sent', 'Comment sent!') : 'Comment sent!', 'success');
    if (textEl) textEl.value = '';
    if (linkEl) linkEl.value = '';
    if (fileEl) fileEl.value = '';
    if (nameEl) nameEl.textContent = '';
    commentBox.selectedInlineTags = [];
    window.renderSelectedTags(commentBox);

    // Reload the child table in the correct pane
    clearChildTableCache(childKey, parentKey, parentPkVal);
    markReportPanesDirty([childKey, getActiveHashModule()]);
    loadChildTable(childKey, parentKey, parentPkVal);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    commentBox._isSubmitting = false;
    btn.disabled = false;
    btn.style.opacity = origOpacity;
  }
};

function renderGmailProgressHTML(fileName, fileSizeMB, pct, isUploaded = false, error = null) {
  const isComplete = pct >= 100 || isUploaded;
  const barColor = error ? '#ef4444' : (isComplete ? '#10b981' : '#f97316');
  const pctText = error ? 'Failed' : (isComplete ? '100% (Completed)' : `${pct}%`);
  const statusIcon = error ? 'error' : (isComplete ? 'check_circle' : 'upload');

  return `
    <div class="gmail-attachment-card" style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:8px 12px; margin-top:6px; display:flex; flex-direction:column; gap:6px; box-shadow:0 1px 2px rgba(0,0,0,0.03);">
      <div style="display:flex; align-items:center; gap:8px;">
        <span class="material-symbols-rounded" style="font-size:18px; color:${barColor};">${statusIcon}</span>
        <div style="display:flex; flex-direction:column; flex:1; min-width:0;">
          <span style="font-size:12px; font-weight:600; color:#1E293B; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(fileName)}</span>
          <span style="font-size:10px; color:#64748B;">${fileSizeMB ? fileSizeMB + ' MB' : ''}</span>
        </div>
        <span style="font-size:11px; font-weight:700; color:${barColor}; min-width:40px; text-align:right;">${pctText}</span>
        <button onclick="window.removeInlineAttachment(this)" style="background:none; border:none; font-size:16px; color:#94A3B8; cursor:pointer; padding:0 4px; line-height:1;" title="Remove file">×</button>
      </div>
      <div style="height:5px; background:#E2E8F0; border-radius:3px; overflow:hidden; position:relative;">
        <div style="height:100%; width:${pct}%; background:${barColor}; border-radius:3px; transition:width 0.2s ease-out;"></div>
      </div>
    </div>
  `;
}

window.removeInlineAttachment = function (btn) {
  const commentBox = btn.closest('.inline-comment-box');
  if (!commentBox) return;
  const input = commentBox.querySelector('#inline-comment-file');
  const b64Input = commentBox.querySelector('#inline-comment-file-b64');
  const progressContainer = commentBox.querySelector('#inline-file-progress');
  const sendBtn = commentBox.querySelector('button[onclick*="submitInlineComment"]');

  if (input) input.value = '';
  if (b64Input) b64Input.value = '';
  if (progressContainer) progressContainer.innerHTML = '';
  if (sendBtn) sendBtn.disabled = false;
};

window.handleInlineFileChange = function (input) {
  const file = input.files[0];
  const commentBox = input.closest('.inline-comment-box');
  if (!commentBox) return;

  let progressContainer = commentBox.querySelector('#inline-file-progress');
  if (!progressContainer) {
    progressContainer = document.createElement('div');
    progressContainer.id = 'inline-file-progress';
    const actionRow = commentBox.querySelector('button[onclick*="submitInlineComment"]').closest('div');
    actionRow.parentNode.insertBefore(progressContainer, actionRow.nextSibling);
  }

  const b64Input = commentBox.querySelector('#inline-comment-file-b64');
  const sendBtn = commentBox.querySelector('button[onclick*="submitInlineComment"]');

  if (file) {
    if (file.size > 10 * 1024 * 1024) {
      showToast(typeof t === 'function' ? t('toast.file_too_large', 'File too large! Max size is 10MB.') : 'File too large! Max size is 10MB.', 'error');
      input.value = '';
      if (progressContainer) progressContainer.innerHTML = '';
      if (b64Input) b64Input.value = '';
      return;
    }

    const fileSizeMB = (file.size / 1024 / 1024).toFixed(2);
    progressContainer.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 0);
    if (sendBtn) sendBtn.disabled = true;

    if (file.size > 200 * 1024) {
      uploadBinaryFile(file, pct => {
        if (progressContainer) progressContainer.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, pct);
      })
        .then(url => {
          if (b64Input) b64Input.value = url;
          if (progressContainer) progressContainer.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 100, true);
          if (sendBtn) sendBtn.disabled = false;
        })
        .catch(err => {
          console.error('Inline chunked upload failed:', err);
          showToast('File upload failed: ' + err.message, 'error');
          if (progressContainer) progressContainer.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 0, false, err.message);
          if (sendBtn) sendBtn.disabled = false;
        });
    } else {
      const reader = new FileReader();
      reader.onload = function (e) {
        if (b64Input) b64Input.value = e.target.result;
        if (progressContainer) progressContainer.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 100, true);
        if (sendBtn) sendBtn.disabled = false;
      };
      reader.readAsDataURL(file);
    }
  } else {
    if (progressContainer) progressContainer.innerHTML = '';
    if (b64Input) b64Input.value = '';
  }
};

async function uploadBinaryFile(file, onProgress) {
  const token = localStorage.getItem('crc_token');
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const CHUNK_SIZE = 750 * 1024; // 750 KB per chunk (guaranteed 100% under 1MB limit!)
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  const uploadId = Date.now() + '_' + Math.floor(Math.random() * 10000);
  let finalUrl = null;

  for (let i = 0; i < totalChunks; i++) {
    const start = i * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const chunk = file.slice(start, end);

    if (typeof onProgress === 'function') {
      const pct = Math.round(((i + 1) / totalChunks) * 100);
      onProgress(pct);
    }

    const res = await fetch(`/api/upload-chunk?name=${encodeURIComponent(file.name)}&uploadId=${uploadId}&chunkIndex=${i}&totalChunks=${totalChunks}`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/octet-stream'
      },
      body: chunk
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || `Chunk ${i + 1}/${totalChunks} upload failed`);
    }
    if (json.url) finalUrl = json.url;
  }

  return finalUrl;
}

function processInlineNonImage(file, dataUrl, b64Input, nameSpan) {
  if (file && file.size > 200 * 1024) {
    if (nameSpan) nameSpan.textContent = file.name + ' (Uploading 0%)...';
    uploadBinaryFile(file, pct => {
      if (nameSpan) nameSpan.textContent = `${file.name} (Uploading ${pct}%)...`;
    })
      .then(url => {
        if (b64Input) b64Input.value = url;
        if (nameSpan) nameSpan.textContent = file.name + ' (Uploaded)';
      })
      .catch(err => {
        console.error('Inline chunked binary upload failed:', err);
        if (b64Input) b64Input.value = dataUrl;
        if (nameSpan) nameSpan.textContent = file.name;
      });
  } else {
    if (b64Input) b64Input.value = dataUrl;
    if (nameSpan) nameSpan.textContent = file.name;
  }
}

window.replyToComment = function (btn, authorEmail, commentId, pKey, pPkVal) {
  const wrapper = btn.closest('.comments-wrapper');
  if (!wrapper) return;
  const commentBox = wrapper.querySelector('.inline-comment-box');
  const text = commentBox ? commentBox.querySelector('#inline-comment-text') : null;
  if (text) {
    const mention = `@${authorEmail.split('@')[0]} `;
    if (!text.value.includes(mention)) {
      text.value = mention + text.value;
    }
    text.focus();
  }
  if (authorEmail && authorEmail.includes('@') && commentBox) {
    window.addInlineTag(commentBox, authorEmail, authorEmail.split('@')[0]);
  }
};

if (!window.hasTagClickOutsideListener) {
  window.hasTagClickOutsideListener = true;
  document.addEventListener('click', (e) => {
    document.querySelectorAll('.inline-comment-box').forEach(box => {
      const dropdown = box.querySelector('#tag-search-dropdown');
      const input = box.querySelector('#tag-search-input');
      if (dropdown && e.target !== dropdown && e.target !== input && !dropdown.contains(e.target)) {
        dropdown.style.display = 'none';
      }
    });
  });
}

// ============================================================
// DUPLICATE RECORD (main + child)
// ============================================================
window.duplicateRecord = async function (moduleKey, pkVal) {
  const mod = MODULES[moduleKey];
  try {
    const endpointPath = getRecordEndpoint(moduleKey, pkVal);
    const record = await apiGet(endpointPath);
    // Strip PK and audit fields so user gets a clean copy
    const excluded = [mod.pk, 'created_by', 'created_date', 'updated_by', 'updated_date'];
    const initialData = {};
    for (const [k, v] of Object.entries(record)) {
      if (!excluded.includes(k)) initialData[k] = v;
    }
    await openAddModal(moduleKey, initialData);
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.duplicateChildRecord = async function (childKey, parentKey, parentPkVal, initialParentData = {}) {
  const mod = MODULES[childKey];
  try {
    // Find the most recently created child record to use as template
    const fkMappings = {
      request: 'request', my_request: 'request', my_approval: 'request', my_task: 'request', my_team: 'request',
      my_company: 'my_company', payment: 'payment', employee: 'requester', company: 'company'
    };
    const fkCol = fkMappings[parentKey] || parentKey;
    const url = `${mod.endpoint}?${fkCol}=${parentPkVal}&slice=${parentKey}&summary=false&limit=1`;
    const res = await apiGet(url);
    const data = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);

    let initialData = { ...initialParentData };
    if (data.length > 0) {
      const template = data[0];
      const excluded = [mod.pk, 'created_by', 'created_date', 'updated_by', 'updated_date'];
      for (const [k, v] of Object.entries(template)) {
        if (!excluded.includes(k)) initialData[k] = v;
      }
    }

    await openAddModal(childKey, initialData);
  } catch (err) {
    showToast(err.message, 'error');
  }
};

async function handleOperationProgramCompanyChange() {
  const companySelect = document.getElementById('f-company_id');
  const deptSelect = document.getElementById('f-department_id');
  if (!companySelect || !deptSelect) return;

  const companyId = companySelect.value;
  const currentDeptId = deptSelect.value;

  // Pre-warm departments cache if empty
  if (!selectCache['department'] || selectCache['department'].length === 0) {
    try {
      await getSelectOptions('department');
    } catch (e) {
      console.warn('Failed to pre-warm departments:', e);
    }
  }

  const allDepts = selectCache['department'] || [];
  const filteredDepts = allDepts.filter(d => !companyId || String(d.company_id) === String(companyId));

  let isCurrentDeptValid = false;
  let optionsHTML = '<option value="">— Select —</option>';
  filteredDepts.forEach(d => {
    const isSelected = String(d.department_id) === String(currentDeptId);
    if (isSelected) isCurrentDeptValid = true;
    optionsHTML += `<option value="${d.department_id}" ${isSelected ? 'selected' : ''}>${escapeHTML(d.department_label || d.department_name)}</option>`;
  });

  if (!isCurrentDeptValid && currentDeptId) {
    deptSelect.value = '';
    deptSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }

  deptSelect.innerHTML = optionsHTML;
  deptSelect.dispatchEvent(new Event('change', { bubbles: true }));
}

window.handleContractTypeChange = async function (typeSelect) {
  if (!typeSelect) return;
  const typeVal = typeSelect.value;
  const isSelling = Number(typeVal) === 69 || String(typeVal).toLowerCase() === 'selling';
  const isBuying = Number(typeVal) === 70 || String(typeVal).toLowerCase() === 'buying';
  const opSelect = document.getElementById('f-operation_program_id');
  if (!opSelect) return;

  const currentVal = opSelect.value;

  opSelect.innerHTML = '<option value="">— Select —</option>';

  try {
    const ops = await getSelectOptions('operation_program');
    const filteredOps = ops.filter(op => {
      if (!op.payment_type) return false;
      if (isSelling) {
        return op.payment_type.includes('Contract - Selling') || op.payment_type.includes('Selling');
      } else if (isBuying) {
        return op.payment_type.includes('Contract - Buying') || op.payment_type.includes('Buying');
      }
      return op.payment_type.includes('Contract');
    });
    filteredOps.forEach(op => {
      const opt = document.createElement('option');
      opt.value = op.oper_id;
      opt.textContent = MODULES.operation_program.displayName(op);
      opSelect.appendChild(opt);
    });

    if (filteredOps.some(op => String(op.oper_id) === String(currentVal))) {
      opSelect.value = currentVal;
    } else {
      opSelect.value = '';
    }
    opSelect.dispatchEvent(new Event('change', { bubbles: true }));
  } catch (e) {
    console.error('Failed to update filtered operation programs:', e);
  }
};

async function openAddModal(moduleKey, initialData = null) {
  const mod = MODULES[moduleKey];
  const isRequestForm = ['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey);
  document.getElementById('form-modal').classList.toggle('request-form-modal', isRequestForm);

  if (!initialData) initialData = {};

  // Auto-inject and lock company field when adding child records under My Company or Company
  if (initialData._lock_company || (window.location.hash && (window.location.hash.startsWith('#my_company/') || window.location.hash.startsWith('#company/')))) {
    initialData._lock_company = true;
    if (mod && mod.fields) {
      const compField = mod.fields.find(f => f.optionsFrom === 'my_company' || f.optionsFrom === 'company' || f.key === 'company_id' || f.key === 'my_company' || f.key === 'company_entity');
      if (compField) {
        let valToSet = initialData[compField.key] || initialData.my_company || initialData.company_id || initialData.company_entity;
        if (compField.optionValue === 'company_shortname' && valToSet && !isNaN(valToSet)) {
          const companies = selectCache['my_company'] || [];
          const matched = companies.find(c => String(c.my_company_id) === String(valToSet));
          if (matched && matched.company_shortname) {
            valToSet = matched.company_shortname;
          }
        }
        if (valToSet) {
          initialData[compField.key] = valToSet;
        }
      }
    }
  }



  // Auto-inject company_id defaults for request module
  if (['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
    // Always pre-warm my_company cache so the dropdown renders correctly
    if (!selectCache['my_company'] || !selectCache['my_company'].isFullList) {
      await getSelectOptions('my_company').catch(() => { });
    }
    if (!initialData.company_id && authUser && authUser.company_id) {
      try {
        const companies = await getSelectOptions('my_company');
        const comp = companies.find(c => String(c.my_company_id) === String(authUser.company_id));
        if (comp) {
          initialData.company_id = comp.my_company_id;
        }
      } catch (err) {
        console.warn('Error setting default request company:', err);
      }
    }
  }

  // Auto-inject my_company and currency defaults for payment module
  if (moduleKey === 'payment') {
    if (!initialData.my_company && authUser && authUser.company_id) {
      try {
        const companies = await getSelectOptions('my_company');
        const comp = companies.find(c => String(c.my_company_id) === String(authUser.company_id));
        if (comp) {
          initialData.my_company = comp.my_company_id;
        }
      } catch (err) {
        console.warn('Error setting default payment company:', err);
      }
    }
    if (!initialData.currency && initialData.my_company) {
      try {
        const companies = await getSelectOptions('my_company');
        const comp = companies.find(c => String(c.my_company_id) === String(initialData.my_company) || c.company_shortname === initialData.my_company);
        if (comp && comp.base_currency) {
          initialData.currency = comp.base_currency;
        }
      } catch (err) {
        console.warn('Error setting default payment currency:', err);
      }
    }
  }

  // Auto-inject my_company and status defaults for service module
  if (moduleKey === 'service') {
    if (!initialData.status) {
      initialData.status = 'Active';
    }
    if (!initialData.my_company && authUser && authUser.company_id) {
      try {
        const companies = await getSelectOptions('my_company');
        const comp = companies.find(c => String(c.my_company_id) === String(authUser.company_id));
        if (comp) {
          initialData.my_company = comp.my_company_id;
        }
      } catch (err) {
        console.warn('Error setting default service company:', err);
      }
    }
  }

  // Auto-inject default currency for asset module based on company
  if (moduleKey === 'asset') {
    if (!initialData.currency) {
      try {
        let compShortname = null;
        if (initialData.request) {
          const reqs = await getSelectOptions('request');
          const req = reqs.find(r => r.request_id === initialData.request);
          if (req) {
            compShortname = req.company_id;
          }
        }
        if (!compShortname && authUser && authUser.company_id) {
          const companies = await getSelectOptions('my_company');
          const comp = companies.find(c => String(c.my_company_id) === String(authUser.company_id));
          if (comp) {
            compShortname = comp.my_company_id;
          }
        }
        if (compShortname) {
          const companies = await getSelectOptions('my_company');
          const comp = companies.find(c => String(c.my_company_id) === String(compShortname) || c.company_shortname === compShortname);
          if (comp && comp.base_currency) {
            initialData.currency = comp.base_currency;
          }
        }
      } catch (err) {
        console.warn('Error setting default asset currency:', err);
      }
    }
  }

  if (moduleKey === 'support') {
    document.getElementById('form-modal-title').textContent = 'New Support Ticket';
  } else {
    document.getElementById('form-modal-title').textContent = `${t('form.add_title', 'Add')} ${getModuleMeta(moduleKey).title}`;
  }
  const body = await buildFormHTML(moduleKey, initialData);
  document.getElementById('form-modal-body').innerHTML = body;
  initializeSearchableDropdowns(document.getElementById('form-modal-body'));
  if (moduleKey === 'operation_program') {
    await initFinanceMappingsEditor();
    const companySelect = document.getElementById('f-company_id');
    if (companySelect) {
      companySelect.addEventListener('change', handleOperationProgramCompanyChange);
      await handleOperationProgramCompanyChange();
    }
  }
  if (moduleKey === 'employee') {
    const companySelect = document.getElementById('f-company_id');
    if (companySelect) {
      companySelect.addEventListener('change', handleEmployeeCompanyChange);
      await handleEmployeeCompanyChange();
    }
  }
  if (moduleKey === 'my_location') {
    const inputs = ['f-location_code', 'f-type', 'f-my_company'];
    inputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', handleLocationFormChange);
        el.addEventListener('change', handleLocationFormChange);
      }
    });
    handleLocationFormChange();
  }
  if (moduleKey === 'my_company') {
    initCompanyFormLabel();
  }
  if (moduleKey === 'account') {
    initAccountFormLabel();
  }
  if (moduleKey === 'department') {
    initDepartmentFormLabel();
  }
  if (moduleKey === 'contract') {
    const typeSelect = document.getElementById('f-type');
    if (typeSelect) {
      await handleContractTypeChange(typeSelect);
    }
  }

  // Set custom footer buttons
  setFormModalButtons(moduleKey, null);

  submitCallback = () => submitAdd(moduleKey);
  openModal('form-modal');
  const tableSelect = document.getElementById('f-table_name');
  initFormRealtimeValidation(moduleKey);
  initFormNumericFormatting(moduleKey);

  if (['request', 'my_request', 'my_approval', 'my_task', 'my_team', 'support'].includes(moduleKey)) {
    await handleRequestCompanyChange();
    await handleRequestTypeChange(moduleKey === 'support' ? 'ticket_type' : 'request_type');
    await initProcessDescriptionAndVisibility();
  }

  // Cập nhật label base currency ngay khi form asset mở
  if (moduleKey === 'asset') {
    setTimeout(() => updateAssetBaseCurrencyLabel(), 50);
  }
}



async function openEditModal(moduleKey, pkVal) {
  if (shouldHideRequestEditDeleteActions(moduleKey)) {
    return;
  }

  const mod = MODULES[moduleKey];
  const isRequestForm = ['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey);
  document.getElementById('form-modal').classList.toggle('request-form-modal', isRequestForm);
  document.getElementById('form-modal-title').textContent = `${t('form.edit_title', 'Edit Record')}`;

  // Fetch latest record
  const endpointPath = getRecordEndpoint(moduleKey, pkVal);

  let record;
  try {
    record = await apiGet(endpointPath);
  } catch (err) {
    showToast(err.message, 'error');
    return;
  }

  // Auto-inject company_id defaults for request module in edit mode - Disabled to keep REQUESTER and MY COMPANY independent
  /*
  if (['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
    if (record && !record.company_id && record.requester) {
      try {
        const emp = await apiGet(`/table/employee/${record.requester}?pk=email`);
        if (emp && emp.company_id) {
          const companies = await getSelectOptions('my_company');
          const comp = companies.find(c => String(c.my_company_id) === String(emp.company_id));
          if (comp) {
            record.company_id = comp.company_shortname;
          }
        }
      } catch (err) {
        console.warn('Could not resolve company for requester in edit:', err);
      }
    }
  }
  */

  if (window.location.hash && (window.location.hash.startsWith('#my_company/') || window.location.hash.startsWith('#company/'))) {
    if (record) record._lock_company = true;
  }

  const body = await buildFormHTML(moduleKey, record);
  document.getElementById('form-modal-body').innerHTML = body;
  initializeSearchableDropdowns(document.getElementById('form-modal-body'));
  if (moduleKey === 'operation_program') {
    await initFinanceMappingsEditor();
    const companySelect = document.getElementById('f-company_id');
    if (companySelect) {
      companySelect.addEventListener('change', handleOperationProgramCompanyChange);
      await handleOperationProgramCompanyChange();
    }
  }
  if (moduleKey === 'employee') {
    const companySelect = document.getElementById('f-company_id');
    if (companySelect) {
      companySelect.addEventListener('change', handleEmployeeCompanyChange);
      await handleEmployeeCompanyChange();
    }
  }
  if (moduleKey === 'my_location') {
    const inputs = ['f-location_code', 'f-type', 'f-my_company'];
    inputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', handleLocationFormChange);
        el.addEventListener('change', handleLocationFormChange);
      }
    });
    handleLocationFormChange();
  }
  if (moduleKey === 'my_company') {
    initCompanyFormLabel();
  }
  if (moduleKey === 'account') {
    initAccountFormLabel();
  }
  if (moduleKey === 'department') {
    initDepartmentFormLabel();
  }
  if (moduleKey === 'contract') {
    const typeSelect = document.getElementById('f-type');
    if (typeSelect) {
      await handleContractTypeChange(typeSelect);
    }
  }

  // Set custom footer buttons
  setFormModalButtons(moduleKey, pkVal);

  submitCallback = () => submitEdit(moduleKey, pkVal);
  openModal('form-modal');
  const tableSelect = document.getElementById('f-table_name');
  initFormRealtimeValidation(moduleKey);
  initFormNumericFormatting(moduleKey);

  if (['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
    await handleRequestCompanyChange();
    await initProcessDescriptionAndVisibility();
  }

  if (moduleKey === 'asset') {
    setTimeout(() => updateAssetBaseCurrencyLabel(), 50);
  }
}

async function renderFieldHTML(moduleKey, fieldOrig, record) {
  if (!fieldOrig || fieldOrig.section || !fieldOrig.key) return '';
  let field = { ...fieldOrig };
  const mod = MODULES[moduleKey];
  let html = '';
  let val = '';

  // Custom constraint for payment/invoice reference field when source is Contract
  if (field.key === 'request' && (moduleKey === 'payment' || moduleKey === 'invoice') && record && record.source === 'Contract') {
    field.key = 'contract_id';
    field.label = 'Contract';
    field.labelKey = 'col.contract';
    field.optionsFrom = 'contract';
  }

  const isEdit = record && mod && mod.pk && record[mod.pk] !== undefined && record[mod.pk] !== null && String(record[mod.pk]).trim() !== '' && String(record[mod.pk]).toLowerCase() !== 'auto-generated';

  if (record && record[field.key] !== null && record[field.key] !== undefined) {
    val = parseBufferVal(record[field.key]);
    if (field.type === 'date' && val) {
      try {
        if (typeof val === 'string' && val.match(/^\d{4}-\d{2}-\d{2}$/)) {
          val = val;
        } else {
          const d = new Date(val);
          if (!isNaN(d.getTime())) {
            const year = d.getUTCFullYear();
            const month = String(d.getUTCMonth() + 1).padStart(2, '0');
            const day = String(d.getUTCDate()).padStart(2, '0');
            val = `${year}-${month}-${day}`;
          }
        }
      } catch (e) { }
    }
  } else if (!isEdit && field.defaultValue !== undefined) {
    val = typeof field.defaultValue === 'function' ? field.defaultValue() : field.defaultValue;
  }

  if (typeof val === 'object' && val !== null && !field.arrayField && !(val instanceof Array)) {
    val = JSON.stringify(val, null, 2);
  }
  const isFull = field.full || ['description', 'payment_description', 'address', 'full_name', 'company_fullname', 'process_type_description', 'bank_info', 'sow', 'comment'].includes(field.key);
  const fullClass = isFull ? ' full' : '';
  let disabledAttr = '';
  const isUnderContract = record && record.contract_id && (field.key === 'request' || field.key === 'contract_id' || field.key === 'source');

  let contractObj = null;
  if (moduleKey === 'payment' && record && record.contract_id) {
    contractObj = (selectCache['contract'] || []).find(c => c.contract_id === record.contract_id);
    if (!contractObj) {
      try {
        contractObj = await apiGet(`/table/contract/${record.contract_id}`);
        if (contractObj) {
          if (!selectCache['contract']) selectCache['contract'] = [];
          selectCache['contract'].push(contractObj);
        }
      } catch (e) { }
    }
  }

  let isSellingContractPayment = false;
  let isPaymentTypeContract = false;
  if (contractObj) {
    const isSelling = Number(contractObj.type) === 69 || String(contractObj.type || '').toLowerCase() === 'selling';
    const isBuying = Number(contractObj.type) === 70 || String(contractObj.type || '').toLowerCase() === 'buying';
    if (field.key === 'operation_program_id') {
      if (isSelling) {
        isSellingContractPayment = true;
      }
      field.hidden = true;
    }
    if (field.key === 'payment_type') {
      isPaymentTypeContract = true;
      val = isBuying ? 61 : (isSelling ? 60 : val);
    }
  }

  const isProtected = (!isEdit && field.createReadonly) || (isEdit && field.editReadonly) || isUnderContract || isSellingContractPayment || isPaymentTypeContract || (record && record._lock_company && (field.key === 'company_id' || field.key === 'my_company' || field.key === 'company_entity' || field.optionsFrom === 'my_company' || field.optionsFrom === 'company'));
  if (isProtected) {
    if (isSellingContractPayment) {
      val = '';
    }
    if (field.type === 'select' || field.type === 'multiselect' || field.type === 'schema_table') {
      disabledAttr = 'disabled style="background:var(--bg-hover); opacity:0.8; pointer-events:none; cursor:not-allowed; background-image:none !important; padding-right:14px !important;"';
    } else if (field.type === 'segmented' || field.type === 'radio') {
      // segmented/radio handle disabled via data-disabled or disabled attr internally
      disabledAttr = '';
    } else {
      disabledAttr = 'readonly style="background:var(--bg-hover); opacity:0.8; pointer-events:none; cursor:not-allowed;"';
    }
  }

  if (!isColumnAllowed(moduleKey, field.key)) return '';

  if (!isEdit && field.createHidden) return '';

  if (field.hidden) {
    return `<input type="hidden" id="f-${field.key}" name="${field.key}" value="${escapeHTML(val || '')}" />`;
  }

  html += `<div class="form-field${fullClass}">`;
  let rawLabel = field.label || field.key;
  let labelKey = field.labelKey || ('col.' + field.key);
  // Dynamic label for counter_party based on payment_type
  if (field.key === 'counter_party' && moduleKey === 'payment') {
    const payTypeField = mod.fields.find(f => f.key === 'payment_type');
    const defaultPayType = payTypeField ? (typeof payTypeField.defaultValue === 'function' ? payTypeField.defaultValue() : payTypeField.defaultValue) : 61;
    const pTypeVal = (record && record.payment_type !== undefined) ? record.payment_type : defaultPayType;
    const isIncoming = Number(pTypeVal) === 60 || String(pTypeVal || '').toLowerCase() === 'incoming';
    if (isIncoming) {
      rawLabel = 'Payment From';
      labelKey = 'col.payment_from';
    } else {
      rawLabel = 'Payment To';
      labelKey = 'col.payment_to';
    }
  }
  const uppercaseLabel = (typeof t === 'function' ? t(labelKey, rawLabel) : rawLabel).toUpperCase();
  const requiredIndicator = field.required ? ' <span class="required-asterisk" style="color: #EF4444; font-weight: bold;">*</span>' : '';
  html += `<label class="form-label" for="f-${field.key}">${uppercaseLabel}${requiredIndicator}</label>`;

  if (field.type === 'textarea') {
    if (field.key === 'process_type_description') {
      html += `
        <div id="process-description-container" style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px; font-size: 13px; color: #334155; min-height: 60px; width: 100%;">
          <div id="process-description-text" style="white-space: pre-wrap; margin-bottom: 8px;">${escapeHTML(val || 'No description available.')}</div>
          <div id="process-description-attachments" style="display: flex; flex-direction: column; gap: 8px; border-top: 1px dashed #E2E8F0; padding-top: 8px; margin-top: 8px; display: none;">
            <!-- Links will be populated here -->
          </div>
        </div>
        <input type="hidden" id="f-process_type_description" name="process_type_description" value="${escapeHTML(val || '')}" />
      `;
    } else {
      html += `<textarea class="form-textarea" id="f-${field.key}" name="${field.key}" rows="3" ${disabledAttr}>${val}</textarea>`;
    }
  } else if (field.type === 'finance_splits') {
    html += `
      <div style="padding:12px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; font-size:13px; color:#475569; display:flex; align-items:center; gap:8px;">
        <span class="material-symbols-rounded" style="color:var(--primary,#2563EB); font-size:20px;">info</span>
        <span>Vui lòng sử dụng tính năng <strong>Split Payment</strong> trên thanh công cụ chi tiết để phân bổ tài chính.</span>
      </div>
      <input type="hidden" id="f-${field.key}" name="${field.key}" value="${escapeHTML(typeof val === 'string' ? val : JSON.stringify(val || []))}" />
    `;
  } else if (field.type === 'finance_mappings') {
    html += `
      <div id="finance-mappings-editor-container" class="finance-mappings-editor-container" style="width: 100%; border: 1px solid var(--border-light); border-radius: 8px; padding: 16px; background: var(--bg-card);">
        <div id="finance-mappings-rows" style="display:flex; flex-direction:column; gap:8px;"></div>
        <button type="button" class="btn btn-secondary" style="margin-top:12px; font-size:12px; display:inline-flex; align-items:center; gap:4px; padding:6px 12px; border-radius:6px;" onclick="addFinanceMappingRow()">
          <span class="material-symbols-rounded" style="font-size:16px;">add</span> Add Mapping Account
        </button>
        <input type="hidden" id="f-${field.key}" name="${field.key}" value="${escapeHTML(typeof val === 'string' ? val : JSON.stringify(val || []))}" />
      </div>
    `;
  } else if (field.type === 'target_record_multiselect') {
    let currentSelection = [];
    if (record && record[field.key]) {
      const rawVal = record[field.key];
      if (Array.isArray(rawVal)) {
        currentSelection = rawVal;
      } else if (typeof rawVal === 'string') {
        currentSelection = rawVal.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
      }
    }
    const checkboxes = currentSelection.map(val => {
      return `<input type="checkbox" name="multi-${field.key}" value="${escapeHTML(val)}" checked style="display: none;" />`;
    }).join('');
    const selStr = currentSelection.length ? escapeHTML(JSON.stringify(currentSelection)) : '[]';

    html += `
      <div class="searchable-multiselect-container target-record-multiselect" id="container-${field.key}" data-field-key="${field.key}" data-selected="${selStr}" style="position: relative; width: 100%;">
        <div class="checkbox-store" style="display: none;">${checkboxes}</div>
        <div class="multiselect-trigger" style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 40px; padding: 6px 12px; cursor: pointer; background: #ffffff; border: 1px solid #E5E7EB; border-radius: 8px; box-sizing: border-box;">
          <div class="selected-pills" style="display: flex; flex-wrap: wrap; gap: 6px;"></div>
          <input type="text" class="multiselect-search-input" placeholder="Search and select..." style="border: none; outline: none; background: transparent; flex: 1; min-width: 120px; font-size: 13px; padding: 0; margin: 0; height: 28px; color: #111827; font-family: inherit;" autocomplete="off" ${disabledAttr} />
          <span class="material-symbols-rounded" style="color: #6B7280; margin-left: auto; font-size: 20px; pointer-events: none;">arrow_drop_down</span>
        </div>
        <div class="multiselect-dropdown-list" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: #ffffff; border: 1px solid #c1c5cb; border-radius: 8px; margin-top: 4px; max-height: 200px; overflow-y: auto; z-index: 9999; box-shadow: 0 10px 25px -3px rgba(0, 0, 0, 0.15); box-sizing: border-box; text-align: left;">
        </div>
      </div>
    `;
  } else if (field.type === 'counter_party') {
    // Parse current value
    let currentType = 'company';
    let currentId = '';
    try {
      if (val) {
        const parsed = JSON.parse(val);
        if (parsed && parsed.type) {
          currentType = parsed.type;
          currentId = parsed.id;
        }
      }
    } catch (e) {
      currentType = 'company';
      currentId = String(val || '');
    }

    // Render widget immediately with empty selects; options populated async after DOM insert
    html += `
      <div style="display: flex; gap: 8px; width: 100%; align-items: center;">
        <select class="form-select" id="f-${field.key}-type" style="width: 120px !important; flex-shrink: 0 !important; padding-right: 20px !important; font-size: 12px !important;"
          onchange="handleCounterPartyTypeChange('${field.key}')" ${disabledAttr}>
          <option value="company" ${currentType === 'company' ? 'selected' : ''}>Company</option>
          <option value="employee" ${currentType === 'employee' ? 'selected' : ''}>Employee</option>
        </select>
        <select class="form-select" id="f-${field.key}-company-select"
          style="flex: 1 !important; width: auto !important; min-width: 0 !important; display: ${currentType === 'company' ? 'block' : 'none'} !important;"
          onchange="updateCounterPartyHiddenVal('${field.key}')" ${disabledAttr}>
          <option value="">— Loading... —</option>
        </select>
        <select class="form-select" id="f-${field.key}-employee-select"
          style="flex: 1 !important; width: auto !important; min-width: 0 !important; display: ${currentType === 'employee' ? 'block' : 'none'} !important;"
          onchange="updateCounterPartyHiddenVal('${field.key}')" ${disabledAttr}>
          <option value="">— Loading... —</option>
        </select>
        <input type="hidden" id="f-${field.key}" name="${field.key}" value="${escapeHTML(val || '')}" />
      </div>
    `;

    // Defer option population until after DOM insertion
    setTimeout(async () => {
      try {
        const compSel = document.getElementById(`f-${field.key}-company-select`);
        const empSel = document.getElementById(`f-${field.key}-employee-select`);
        if (!compSel || !empSel) return;

        const compOpts = (await getSelectOptions('company')) || [];
        const empOpts = (await getSelectOptions('employee')) || [];

        compSel.innerHTML = `<option value="">— Select Customer/Supplier —</option>` +
          compOpts.map(c => {
            const sel = currentType === 'company' && String(currentId) === String(c.company_id) ? 'selected' : '';
            return `<option value="${c.company_id}" ${sel}>${escapeHTML(window.formatCompanyLabel(c))}</option>`;
          }).join('');

        empSel.innerHTML = `<option value="">— Select Employee —</option>` +
          empOpts.map(e => {
            const sel = currentType === 'employee' && String(currentId) === String(e.email) ? 'selected' : '';
            return `<option value="${e.email}" ${sel}>${escapeHTML(e.full_name || e.email || '')}</option>`;
          }).join('');
      } catch (err) {
        console.error('[counter_party populate error]', err);
      }
    }, 50);
  } else if (field.key === 'sr_owner' || (field.type === 'multiselect' && field.optionsFrom)) {
    let opts = [];
    const optValKey = field.optionValue || (field.key === 'sr_owner' ? 'email' : 'id');
    const optLabelKey = field.optionLabel || (field.key === 'sr_owner' ? 'full_name' : 'name');
    const optionsFrom = field.optionsFrom || (field.key === 'sr_owner' ? 'employee' : null);

    if (optionsFrom) {
      opts = await getSelectOptions(optionsFrom);
    }

    let currentSelection = [];
    if (record) {
      const rawVal = record[field.key];
      if (Array.isArray(rawVal)) {
        const subKey = field.key.slice(0, -1);
        currentSelection = rawVal.map(x => String(x[subKey] || x.email || x));
      } else if (typeof rawVal === 'string') {
        currentSelection = rawVal.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
      }
    }

    const resolvedOptions = opts.map(o => {
      const val = typeof o === 'object' ? o[optValKey] : o;
      let lbl = typeof o === 'object' ? o[optLabelKey] : o;
      if (optionsFrom === 'employee' && typeof o === 'object') {
        lbl = formatEmployeeLabel(o);
      } else if (optionsFrom === 'request') {
        lbl = window.formatRequestLabel ? window.formatRequestLabel(o) : lbl;
      } else if (optionsFrom === 'my_company' || optionsFrom === 'company') {
        lbl = window.formatCompanyLabel ? window.formatCompanyLabel(o) : lbl;
      } else if (optionsFrom === 'policy' || optionsFrom === 'helpdesk_policy') {
        lbl = window.formatProcessLabel ? window.formatProcessLabel(o) : lbl;
      }
      return { value: String(val), label: String(lbl) };
    });

    const uniqueOpts = [];
    const seen = new Set();
    resolvedOptions.forEach(o => {
      const ov = o.value.trim();
      const ovLower = ov.toLowerCase();
      if (ov && !seen.has(ovLower)) {
        seen.add(ovLower);
        uniqueOpts.push(o);
      }
    });

    currentSelection.forEach(val => {
      const valLower = val.toLowerCase();
      if (!seen.has(valLower)) {
        seen.add(valLower);
        uniqueOpts.push({ value: val, label: val });
      }
    });

    const checkboxHTML = uniqueOpts.map(o => {
      const checked = currentSelection.some(sel => sel.toLowerCase() === o.value.toLowerCase()) ? 'checked' : '';
      return `<input type="checkbox" name="multi-${field.key}" value="${escapeHTML(o.value)}" ${checked} style="display: none;" />`;
    }).join('');

    const selStr = currentSelection.length ? escapeHTML(JSON.stringify(currentSelection)) : '[]';

    html += `
      <div class="searchable-multiselect-container" id="container-${field.key}" data-field-key="${field.key}" data-selected="${selStr}" data-options-from="${optionsFrom || ''}" data-val-key="${optValKey}" data-label-key="${optLabelKey}" style="position: relative; width: 100%;">
        <div class="checkbox-store" style="display: none;">${checkboxHTML}</div>
        <div class="multiselect-trigger" style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 40px; padding: 6px 12px; cursor: pointer; background: #ffffff; border: 1px solid #E5E7EB; border-radius: 8px; box-sizing: border-box;">
          <div class="selected-pills" style="display: flex; flex-wrap: wrap; gap: 6px;"></div>
          <input type="text" class="multiselect-search-input" placeholder="Search and select..." style="border: none; outline: none; background: transparent; flex: 1; min-width: 120px; font-size: 13px; padding: 0; margin: 0; height: 28px; color: #111827; font-family: inherit;" autocomplete="off" ${disabledAttr} />
          <span class="material-symbols-rounded" style="color: #6B7280; margin-left: auto; font-size: 20px; pointer-events: none;">arrow_drop_down</span>
        </div>
        <div class="multiselect-dropdown-list" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: #ffffff; border: 1px solid #c1c5cb; border-radius: 8px; margin-top: 4px; max-height: 200px; overflow-y: auto; z-index: 9999; box-shadow: 0 10px 25px -3px rgba(0, 0, 0, 0.15); box-sizing: border-box; text-align: left;">
        </div>
      </div>
    `;
  } else if (field.type === 'segmented') {
    // ── SEGMENTED CONTROL ── Single-choice, ≤4 options, replaces <select>
    const segId = `f-${field.key}`;
    const currentVal = String(val || (field.defaultValue !== undefined ? (typeof field.defaultValue === 'function' ? field.defaultValue() : field.defaultValue) : ''));
    const isDisabled = !!isProtected;
    const segOptions = field.options || [];
    const pillsHTML = segOptions.map(o => {
      const optionVal = typeof o === 'object' ? o.value : o;
      const optionLabel = typeof o === 'object' ? (typeof t_val === 'function' ? t_val(o.label) : o.label) : (typeof t_val === 'function' ? t_val(o) : o);
      const isActive = String(currentVal) === String(optionVal) ? 'active' : '';
      const disabledStyle = isDisabled ? 'pointer-events:none; opacity:0.6;' : '';
      return `<div class="segmented-option ${isActive}" data-value="${escapeHTML(optionVal)}" style="${disabledStyle}" onclick="if(!this.closest('.segmented-control').dataset.disabled){this.closest('.segmented-control').querySelectorAll('.segmented-option').forEach(el=>el.classList.remove('active'));this.classList.add('active');const input=this.closest('.segmented-control').querySelector('input[type=hidden]');input.value=this.dataset.value;input.dispatchEvent(new Event('change',{bubbles:true}));${field.onchange || ''}}">${escapeHTML(optionLabel)}</div>`;
    }).join('');
    html += `
      <div class="segmented-control" id="${segId}-control" ${isDisabled ? 'data-disabled="true"' : ''}>
        ${pillsHTML}
        <input type="hidden" id="${segId}" name="${field.key}" value="${escapeHTML(currentVal)}" />
      </div>
    `;
  } else if (field.type === 'radio') {
    // ── RADIO GROUP ── Single-choice with radio buttons styled as pills (e.g., Gender)
    const radioName = `radio-${field.key}`;
    const currentVal2 = String(val || '');
    const isDisabled2 = !!isProtected;
    const radioOptions = field.options || [];
    const radiosHTML = radioOptions.map((o, idx) => {
      const optionVal = typeof o === 'object' ? o.value : o;
      const optionLabel = typeof o === 'object' ? (typeof t_val === 'function' ? t_val(o.label) : o.label) : (typeof t_val === 'function' ? t_val(o) : o);
      const isChecked = String(currentVal2) === String(optionVal);
      const checkedAttr = isChecked ? 'checked' : '';
      const checkedClass = isChecked ? 'checked' : '';
      return `
        <label class="radio-option ${checkedClass}" onclick="this.classList.toggle('checked', true); this.closest('.radio-group').querySelectorAll('.radio-option').forEach(el=>{if(el!==this)el.classList.remove('checked')});">
          <input type="radio" name="${radioName}" id="f-${field.key}-${idx}" value="${escapeHTML(optionVal)}" ${checkedAttr} ${isDisabled2 ? 'disabled' : ''} onchange="document.getElementById('f-${field.key}').value=this.value;" />
          ${escapeHTML(optionLabel)}
        </label>
      `;
    }).join('');
    html += `
      <div class="radio-group" id="f-${field.key}-group">
        ${radiosHTML}
        <input type="hidden" id="f-${field.key}" name="${field.key}" value="${escapeHTML(currentVal2)}" />
      </div>
    `;
  } else if (field.type === 'select' && field.options) {
    const onChangeStr = field.onchange ? `onchange="${field.onchange}"` : '';
    html += `<select class="form-select" id="f-${field.key}" name="${field.key}" ${onChangeStr} ${disabledAttr}>
      <option value="">— Select —</option>
      ${field.options.map(o => {
      const optionVal = typeof o === 'object' ? o.value : o;
      const optionLabel = typeof o === 'object' ? (typeof t_val === 'function' ? t_val(o.label) : o.label) : (typeof t_val === 'function' ? t_val(o) : o);
      return `<option value="${optionVal}" ${String(val) === String(optionVal) ? 'selected' : ''}>${optionLabel}</option>`;
    }).join('')}
    </select>`;
  } else if (field.type === 'select' && field.optionsFrom) {
    let sourceKey = field.optionsFrom;
    let opts;
    if (sourceKey === 'request') {
      // Fetch only the current user's requests for dropdowns in child forms
      const MY_REQ_CACHE_KEY = 'my_request_dropdown';
      if (selectCache[MY_REQ_CACHE_KEY] && selectCache[MY_REQ_CACHE_KEY].isFullList) {
        opts = selectCache[MY_REQ_CACHE_KEY];
      } else {
        try {
          const res = await apiGet('/my-views/my-request?limit=1000000');
          const data = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
          data.isFullList = true;
          selectCache[MY_REQ_CACHE_KEY] = data;
          opts = data;
        } catch (e) {
          opts = [];
        }
      }
    } else {
      opts = await getSelectOptions(sourceKey);
    }
    const onChangeStr = field.onchange ? `onchange="${field.onchange}"` : '';

    if (false) {
      let selectedLabel = '';
      const optHTML = opts.map(o => {
        const ov = String(o[field.optionValue] || '');
        const ol = getFinanceOptionLabel(o) || String(o[field.optionLabel] || ov);
        const example = getFinanceOptionExample(o);
        if (String(val) === ov) selectedLabel = ol;
        return `
          <button type="button"
            class="finance-select-option"
            data-value="${escapeHTML(ov)}"
            data-label="${escapeHTML(ol)}"
            data-search="${escapeHTML(`${ol} ${example}`)}"
            onmousedown="event.preventDefault(); selectFinanceOption('${field.key}', this.dataset.value, this.dataset.label)"
            onmouseenter="showFinanceOptionTooltip(this, this.dataset.example)"
            onmouseleave="hideFinanceOptionTooltip()"
            data-example="${escapeHTML(example)}">
            ${escapeHTML(ol)}
          </button>
        `;
      }).join('');

      if (val && !selectedLabel) {
        selectedLabel = typeof resolveSelectDisplayVal === 'function'
          ? (resolveSelectDisplayVal(field.optionsFrom, val) || val)
          : val;
      }

      html += `
        <div class="finance-select-container" id="finance-select-${field.key}">
          <input type="hidden" id="f-${field.key}" name="${field.key}" value="${escapeHTML(val || '')}" ${onChangeStr} />
          <input class="form-input finance-select-search" type="text" value="${escapeHTML(selectedLabel || '')}" placeholder="Search account name..." autocomplete="off" ${disabledAttr}
            onfocus="const c=this.closest('.finance-select-container'); closeFinanceSelectDropdowns(c); c.classList.add('is-open'); c.querySelector('.finance-select-list').style.display='block'; showAllFinanceOptions('${field.key}')"
            oninput="const h=document.getElementById('f-${field.key}'); h.value=''; h.dispatchEvent(new Event('input',{bubbles:true})); const c=this.closest('.finance-select-container'); c.classList.add('is-open'); c.querySelector('.finance-select-list').style.display='block'; filterFinanceOptions('${field.key}')"
            onkeydown="if(event.key==='Escape'){this.closest('.finance-select-container').classList.remove('is-open'); this.closest('.finance-select-container').querySelector('.finance-select-list').style.display='none'; hideFinanceOptionTooltip();}" />
          <span class="material-symbols-rounded finance-select-caret">arrow_drop_down</span>
          <div class="finance-select-list" style="display:none;">
            <button type="button" class="finance-select-option is-empty"
              onmousedown="event.preventDefault(); selectFinanceOption('${field.key}', '', '')">— Select —</button>
            ${optHTML}
          </div>
        </div>
      `;
    }

    if (true) {
      let staticOptionsHTML = '';
      if (field.staticOptions) {
        staticOptionsHTML = field.staticOptions.map(o => {
          const ov = typeof o === 'object' ? o.value : o;
          const ol = typeof o === 'object' ? o.label : o;
          return `<option value="${ov}" ${String(val) === String(ov) ? 'selected' : ''}>${ol}</option>`;
        }).join('');
      }

      let displayOpts = opts;
      if (sourceKey === 'my_company') {
        const pk = field.optionValue || 'my_company_id';
        displayOpts = opts.filter(o => o.status === 'Active' || String(o[pk]) === String(val));
      } else if (sourceKey === 'employee' || sourceKey === 'employee_active') {
        const pk = field.optionValue || 'employee_id';
        displayOpts = opts.filter(o => Number(o.status) === 17 || String(o.status || '').toLowerCase() === 'active' || String(o[pk]) === String(val));
      } else if (sourceKey === 'my_location') {
        const pk = field.optionValue || 'my_location_id';
        displayOpts = opts.filter(o => !o.status || Number(o.status) === 50 || String(o.status || '').toLowerCase() === 'active' || String(o[pk]) === String(val));
      }

      if (field.key === 'requester') {
        displayOpts = displayOpts.filter(o => Number(o.status) === 17 || String(o.status || '').toLowerCase() === 'active' || String(o[field.optionValue]) === String(val));
      } else if (sourceKey === 'operation_program') {
        if (moduleKey === 'contract') {
          displayOpts = opts.filter(o => !o.payment_type || o.payment_type.includes('Contract') || String(o[field.optionValue]) === String(val));
        } else if (moduleKey === 'invoice') {
          displayOpts = opts.filter(o => !o.payment_type || o.payment_type.includes('Invoice') || String(o[field.optionValue]) === String(val));
        } else if (moduleKey === 'payment') {
          displayOpts = opts.filter(o => !o.payment_type || o.payment_type.includes('Payment') || String(o[field.optionValue]) === String(val));
        }
      } else if (field.filterByCountryField) {
        const countryEl = document.getElementById(`f-${field.filterByCountryField}`);
        const selectedCountry = countryEl ? countryEl.value : (record ? record[field.filterByCountryField] : '');
        if (field.key === 'province') {
          displayOpts = getFilteredCmsProvinces(selectedCountry);
        } else {
          displayOpts = getFilteredCmsCitiesByCountry(selectedCountry);
        }
        if (val && !displayOpts.some(o => String(o[field.optionValue]) === String(val))) {
          displayOpts = displayOpts.concat(opts.filter(o => String(o[field.optionValue]) === String(val)));
        }
      } else if (field.filterByProvinceField) {
        const provinceEl = document.getElementById(`f-${field.filterByProvinceField}`);
        const selectedProvince = provinceEl ? provinceEl.value : (record ? record[field.filterByProvinceField] : '');
        displayOpts = getFilteredCmsCitiesByProvince(selectedProvince);
        if (val && !displayOpts.some(o => String(o[field.optionValue]) === String(val))) {
          displayOpts = displayOpts.concat(opts.filter(o => String(o[field.optionValue]) === String(val)));
        }
      }
      let hasCurrentVal = false;
      const optHTML = displayOpts.map(o => {
        const ov = o[field.optionValue];
        let ol = o[field.optionLabel] || ov;
        if (sourceKey === 'my_location' && MODULES[sourceKey] && MODULES[sourceKey].displayName) {
          ol = MODULES[sourceKey].displayName(o);
        } else if (sourceKey === 'employee') {
          ol = formatEmployeeLabel(o);
        } else if (sourceKey === 'request') {
          ol = window.formatRequestLabel ? window.formatRequestLabel(o) : ol;
        } else if (sourceKey === 'my_company' || sourceKey === 'company') {
          ol = window.formatCompanyLabel ? window.formatCompanyLabel(o) : ol;
        } else if (sourceKey === 'policy' || sourceKey === 'helpdesk_policy') {
          ol = window.formatProcessLabel ? window.formatProcessLabel(o) : ol;
        }
        if (String(val) === String(ov)) {
          hasCurrentVal = true;
        }
        return `<option value="${ov}" ${String(val) === String(ov) ? 'selected' : ''}>${ol}</option>`;
      }).join('');

      let currentValOptionHTML = '';
      if (val && !hasCurrentVal) {
        let resolvedDisplay = val;
        if (sourceKey === 'employee') {
          const emp = opts.find(x => String(x.employee_id).toLowerCase() === String(val).toLowerCase());
          if (emp) resolvedDisplay = formatEmployeeLabel(emp);
        } else if (typeof resolveSelectDisplayVal === 'function') {
          resolvedDisplay = resolveSelectDisplayVal(field.optionsFrom, val) || val;
        }
        currentValOptionHTML = `<option value="${val}" selected>${resolvedDisplay}</option>`;
      }

      html += `<select class="form-select" id="f-${field.key}" name="${field.key}" ${onChangeStr} ${disabledAttr}>
      <option value="">— Select —</option>
      ${staticOptionsHTML}
      ${currentValOptionHTML}
      ${optHTML}
    </select>`;
    }
  } else if (field.arrayField) {
    let arrayVal = '';
    if (record) {
      const arrData = record[field.key];
      if (Array.isArray(arrData)) {
        const subKey = field.key.slice(0, -1);
        arrayVal = arrData.map(x => x[subKey] || x.email || x).join(', ');
      }
    }
    html += `<input class="form-input" type="text" id="f-${field.key}" name="${field.key}" value="${arrayVal}" placeholder="val1, val2, ..." ${disabledAttr} />`;
  } else if (field.type === 'schema_table') {
    const schemaData = await getSelectOptions('_schemaData');
    const tables = Object.keys(schemaData || {});
    html += `<select class="form-select" id="f-${field.key}" name="${field.key}" onchange="handleSchemaTableChange(this, '${field.key}')" ${disabledAttr}>
      <option value="">— Select Table —</option>
      ${tables.map(t => `<option value="${t}" ${val === t ? 'selected' : ''}>${t}</option>`).join('')}
    </select>`;
  } else if (field.type === 'schema_column') {
    html += `<select class="form-select" id="f-${field.key}" name="${field.key}" ${disabledAttr}>
      <option value="">— Select Column —</option>
      ${val ? `<option value="${val}" selected>${val}</option>` : ''}
    </select>`;
  } else if (field.type === 'multiselect') {
    let opts = [];
    if (field.staticOptions) {
      field.optionValue = field.optionValue || 'value';
      field.optionLabel = field.optionLabel || 'label';
      opts.push(...field.staticOptions.map(o => ({
        [field.optionValue]: typeof o === 'object' ? o.value : o,
        [field.optionLabel]: typeof o === 'object' ? (o.label || o.value) : o
      })));
    }
    if (field.optionsFrom) {
      opts = opts.concat(await getSelectOptions(field.optionsFrom));
    } else if (field.options) {
      opts = opts.concat(field.options.map(o => ({ [field.key]: o, label: o })));
      field.optionValue = field.key;
      field.optionLabel = 'label';
    }
    let currentSelection = [];
    if (record) {
      const rawVal = record[field.key];
      if (Array.isArray(rawVal)) {
        const subKey = field.key.slice(0, -1);
        currentSelection = rawVal.map(x => String(x[subKey] || x.email || x));
      } else if (typeof rawVal === 'string') {
        currentSelection = rawVal.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
      }
    }
    const uniqueOpts = [];
    const seen = new Set();
    opts.forEach(o => {
      let ov = String(o[field.optionValue]).trim().replace(/^\[|\]$/g, '');
      if (ov.toLowerCase() === 'staff') ov = 'Staff';
      const ovLower = ov.toLowerCase();
      if (ov && !seen.has(ovLower) && ovLower !== 'null' && ovLower !== 'undefined') {
        seen.add(ovLower);
        o[field.optionValue] = ov;
        if (field.optionLabel && o[field.optionLabel]) o[field.optionLabel] = ov;
        uniqueOpts.push(o);
      }
    });

    // Ensure any currently selected values that aren't in the option list are preserved as pills
    const optValKey = field.optionValue || 'value';
    const optLabelKey = field.optionLabel || 'label';
    currentSelection.forEach(val => {
      const valLower = val.toLowerCase();
      if (!seen.has(valLower)) {
        seen.add(valLower);
        uniqueOpts.push({
          [optValKey]: val,
          [optLabelKey]: val
        });
      }
    });

    const isContractSelected = currentSelection.some(x => String(x).toUpperCase() === 'CONTRACT');
    const isPaymentOrInvoiceSelected = currentSelection.some(x => {
      const u = String(x).toUpperCase();
      return u === 'PAYMENT' || u === 'INVOICE';
    });
    const optStr = uniqueOpts.map(o => {
      const ov = String(o[field.optionValue]);
      const ol = o[field.optionLabel] || ov;
      const checked = currentSelection.includes(ov) ? 'checked' : '';
      const activeClass = checked ? 'active' : '';

      let disabledClass = '';
      let disabledAttr = '';
      if (field.key === 'elements') {
        const u = ov.toUpperCase();
        if (isContractSelected && (u === 'PAYMENT' || u === 'INVOICE')) {
          disabledClass = 'pill-disabled';
          disabledAttr = 'disabled';
        } else if (isPaymentOrInvoiceSelected && u === 'CONTRACT') {
          disabledClass = 'pill-disabled';
          disabledAttr = 'disabled';
        }
      }

      return `
        <label class="form-multiselect-pill ${activeClass} ${disabledClass}">
          <input type="checkbox" name="multi-${field.key}" value="${ov}" ${checked} ${disabledAttr} style="display: none;" onchange="toggleMultiselectPill(this)" />
          <span>${ol}</span>
        </label>
      `;
    }).join('');
    const selStr = currentSelection.length ? escapeHTML(JSON.stringify(currentSelection)) : '[]';
    html += `<div class="form-multiselect-container" id="container-${field.key}" data-selected="${selStr}">${optStr}</div>`;
  } else if (field.type === 'datalist') {
    const listId = `dl-${field.key}`;
    const uniqueVals = [];
    const seenVals = new Set();
    if (field.options && Array.isArray(field.options)) {
      field.options.forEach(o => {
        const valStr = String(o).trim();
        const valLower = valStr.toLowerCase();
        if (valStr && !seenVals.has(valLower)) {
          seenVals.add(valLower);
          uniqueVals.push(valStr);
        }
      });
    }
    currentData.forEach(r => {
      let val = r[field.key];
      if (val) {
        val = String(val).trim().replace(/^\[|\]$/g, '');
        if (val.toLowerCase() === 'staff') val = 'Staff';
        const valLower = val.toLowerCase();
        if (!seenVals.has(valLower)) {
          seenVals.add(valLower);
          uniqueVals.push(val);
        }
      }
    });
    const onChangeStr = field.onchange ? `onchange="${field.onchange}"` : '';
    const onInputStr = field.oninput ? `oninput="${field.oninput}"` : '';
    html += `<input class="form-input" type="text" id="f-${field.key}" name="${field.key}" value="${val}" list="${listId}" autocomplete="off" ${onChangeStr} ${onInputStr} ${disabledAttr} />`;
    html += `<datalist id="${listId}">${uniqueVals.map(v => `<option value="${v}">`).join('')}</datalist>`;
  } else if (field.type === 'select_with_add') {
    const uniqueVals = [];
    const seenVals = new Set();
    if (field.options && Array.isArray(field.options)) {
      field.options.forEach(o => {
        const valStr = String(o).trim();
        const valLower = valStr.toLowerCase();
        if (valStr && !seenVals.has(valLower)) {
          seenVals.add(valLower);
          uniqueVals.push(valStr);
        }
      });
    }
    const cached = selectCache[moduleKey] || [];
    cached.forEach(r => {
      let val = r[field.key];
      if (val) {
        val = String(val).trim().replace(/^\[|\]$/g, '');
        const valLower = val.toLowerCase();
        if (!seenVals.has(valLower)) {
          seenVals.add(valLower);
          uniqueVals.push(val);
        }
      }
    });
    currentData.forEach(r => {
      let val = r[field.key];
      if (val) {
        val = String(val).trim().replace(/^\[|\]$/g, '');
        const valLower = val.toLowerCase();
        if (!seenVals.has(valLower)) {
          seenVals.add(valLower);
          uniqueVals.push(val);
        }
      }
    });
    const onChangeStr = field.onchange ? `data-onchange="${field.onchange}"` : '';
    const onInputStr = field.oninput ? `data-oninput="${field.oninput}"` : '';
    const escVal = val ? escapeHTML(val) : '';
    html += `
        <div class="custom-select-add-container" id="container-${field.key}" style="position: relative; width: 100%;">
          <input class="form-input custom-select-add-input" type="text" id="f-${field.key}" name="${field.key}" value="${escVal}" autocomplete="off" ${onChangeStr} ${onInputStr} ${disabledAttr} placeholder="Select or type..."
            onfocus="openCustomSelectAddDropdown('${field.key}')"
            oninput="filterCustomSelectAddDropdown('${field.key}')"
            onkeydown="handleCustomSelectAddKeydown(event, '${field.key}')"
            style="padding-right: 32px;" />
          <span class="custom-select-add-caret" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); pointer-events: none; color: #64748B; display: flex; align-items: center; justify-content: center;">
            <span class="material-symbols-rounded" style="font-size: 20px;">arrow_drop_down</span>
          </span>
          <div class="custom-select-add-dropdown" id="dropdown-${field.key}" style="display: none; position: absolute; top: 100%; left: 0; width: 100%; max-height: 200px; overflow-y: auto; background: #fff; border: 1px solid #E2E8F0; border-radius: 8px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05); z-index: 1000; margin-top: 4px;">
            ${uniqueVals.map(v => `
              <div class="custom-select-add-item" style="padding: 8px 12px; cursor: pointer; font-size: 13px; color: #1E293B; transition: background 0.15s ease;"
                onmouseover="this.style.background='#F1F5F9'"
                onmouseout="const input=document.getElementById('f-${field.key}'); const selected=(input && input.value.trim().toLowerCase() === this.textContent.trim().toLowerCase()); this.style.background=selected ? '#E2E8F0' : 'transparent';"
                onmousedown="selectCustomSelectAddValue('${field.key}', '${escapeHTML(v).replace(/'/g, "\\'")}')">
                ${escapeHTML(v)}
              </div>
            `).join('')}
            <div class="custom-select-add-item add-new-item" id="add-new-${field.key}" style="display: none; padding: 8px 12px; cursor: pointer; font-size: 13px; color: #475569; font-weight: 600; border-top: 1px solid #F1F5F9; transition: background 0.15s ease;"
              onmouseover="this.style.background='#F1F5F9'"
              onmouseout="this.style.background='transparent'"
              onmousedown="addNewCustomSelectAddValue('${field.key}')">
              + Add "<span class="new-val-span"></span>"
            </div>
          </div>
        </div>
      `;
  } else if (field.type === 'file') {
    const acceptStr = field.accept ? `accept="${field.accept}"` : '';
    html += `<div class="files-list-container" id="files-list-container-${field.key}" style="width: 100%;">`;

    let existingFiles = [];
    if (val) {
      try {
        if (String(val).startsWith('[')) {
          existingFiles = JSON.parse(val);
        } else {
          existingFiles = String(val).split(',').map(s => s.trim()).filter(Boolean);
        }
      } catch (e) {
        existingFiles = [val];
      }
    }

    if (existingFiles.length > 0) {
      existingFiles.forEach((fileUrl, idx) => {
        html += window.renderFileUploadSlotHTML(field.key, idx, fileUrl, acceptStr);
      });
      html += window.renderFileUploadSlotHTML(field.key, existingFiles.length, '', acceptStr);
    } else {
      html += window.renderFileUploadSlotHTML(field.key, 0, '', acceptStr);
    }
    html += `</div>`;
    html += `<div class="file-upload-hint" style="font-size: 11px; color: #64748B; margin-top: 4px;">Max file size: 10MB (PDF, DOC, DOCX, XLS, XLSX, PNG, JPG)</div>`;
  } else {
    const onChangeStr = field.onchange ? `onchange="${field.onchange}"` : '';
    const onInputStr = field.oninput ? `oninput="${field.oninput}"` : '';
    let extraAttrs = '';
    if (field.type === 'date' && field.minDate === 'today') {
      const d = new Date();
      const offset = d.getTimezoneOffset();
      const local = new Date(d.getTime() - (offset * 60 * 1000));
      extraAttrs += ` min="${local.toISOString().split('T')[0]}"`;
    }
    html += `<input class="form-input" type="${field.type || 'text'}" id="f-${field.key}" name="${field.key}" value="${val}" ${onChangeStr} ${onInputStr} ${disabledAttr}${extraAttrs} />`;
  }
  if (field.hint) {
    html += `<div class="field-hint" style="font-size:11.5px; color:#64748B; margin-top:5px; font-weight:500;">${field.hint}</div>`;
  }
  html += `</div>`;
  return html;
}

function shouldHideFormField(moduleKey, field) {
  if (!field || field.key !== 'elements') return false;

  const hashModule = window.location.hash.replace('#', '').split('/')[0];
  return [moduleKey, hashModule, currentModule]
    .map(v => String(v || '').toLowerCase())
    .includes('my_request');
}

async function buildFormHTML(moduleKey, record) {
  const mod = MODULES[moduleKey];

  // Segment fields by section
  const sections = [];
  let currentSection = { name: 'General', fields: [] };
  sections.push(currentSection);

  for (const field of mod.fields) {
    if (shouldHideFormField(moduleKey, field)) continue;

    if (field.section) {
      currentSection = { name: field.section, fields: [] };
      sections.push(currentSection);
    } else {
      currentSection.fields.push(field);
    }
  }

  const activeSections = sections.filter(s => s.fields.length > 0);
  const useTabs = activeSections.length > 1;

  let html = '';

  const useRequestSections = ['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey);

  if (useTabs && !useRequestSections) {
    // Generate tabs header
    html += '<div class="form-tabs-header">';
    activeSections.forEach((sec, idx) => {
      const secLabel = (typeof t === 'function' ? t('section.' + sec.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), sec.name) : sec.name).toUpperCase();
      const activeClass = idx === 0 ? ' active' : '';
      const tabId = `form-tab-${moduleKey}-${idx}`;
      html += `<button type="button" class="form-tab-btn${activeClass}" onclick="switchFormTab(this, '${tabId}')">${secLabel}</button>`;
    });
    html += '</div>';

    // Generate tab panes
    for (let idx = 0; idx < activeSections.length; idx++) {
      const sec = activeSections[idx];
      const activeClass = idx === 0 ? ' active' : '';
      const tabId = `form-tab-${moduleKey}-${idx}`;
      html += `<div class="form-tab-pane${activeClass}" id="${tabId}"><div class="form-grid">`;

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

    const tab2Keys = ['comment', 'file', 'attachment', 'procedure_file', 'files', 'attachments'];
    const tab1Fields = [];
    const tab2Fields = [];

    for (const field of mod.fields) {
      if (!field || field.section || !field.key) continue;
      if (shouldHideFormField(moduleKey, field)) continue;
      if (field.key === 'elements' && !isEdit) continue;
      if (isEdit) {
        const allowedEditFields = ['requester', 'company_id', 'request_type', 'description', 'sr_status', 'comment', 'file'];
        if (!allowedEditFields.includes(field.key)) continue;
      }
      if (tab2Keys.includes(field.key)) {
        tab2Fields.push(field);
      } else {
        tab1Fields.push(field);
      }
    }

    html += `
      <div class="wizard-header" style="display:flex; border-bottom:1px solid #E5E7EB; margin-bottom:20px; gap:8px;">
        <button type="button" class="wizard-tab active" onclick="switchWizardTab('request')" style="padding:10px 16px; font-size:13px; font-weight:600; color:#111827; background:none; border:none; border-bottom:2px solid #FF6A00; cursor:pointer; font-family:'Inter',sans-serif;">
          ${typeof t === 'function' ? t('wizard.tab_request', '1. Yêu cầu') : '1. Request'}
        </button>
        <button type="button" class="wizard-tab" onclick="switchWizardTab('detail')" style="padding:10px 16px; font-size:13px; font-weight:600; color:#6B7280; background:none; border:none; border-bottom:2px solid transparent; cursor:pointer; font-family:'Inter',sans-serif;">
          ${typeof t === 'function' ? t('wizard.tab_detail', '2. Chi tiết yêu cầu') : '2. Request detail'}
        </button>
        <button type="button" class="wizard-tab" id="wizard-tab-assign" onclick="switchWizardTab('assign')" style="display:none; padding:10px 16px; font-size:13px; font-weight:600; color:#6B7280; background:none; border:none; border-bottom:2px solid transparent; cursor:pointer; font-family:'Inter',sans-serif;">
          ${typeof t === 'function' ? t('wizard.tab_assign', '3. Giao việc') : '3. Assign task'}
        </button>
      </div>

      <div id="wizard-request" class="wizard-content active" style="display:block;">
        <div class="form-grid">
    `;

    for (const field of tab1Fields) {
      html += await renderFieldHTML(moduleKey, field, record);
    }

    html += `
        </div>
      </div>

      <div id="wizard-detail" class="wizard-content" style="display:none;">
        <div class="form-grid">
    `;

    for (const field of tab2Fields) {
      html += await renderFieldHTML(moduleKey, field, record);
    }

    html += `
        </div>
      </div>

      <div id="wizard-assign" class="wizard-content" style="display:none; min-height:260px; overflow:visible !important;">
        <div id="embedded-assign-task-wizard-container"></div>
      </div>
    `;
  } else {
    // Render standard single form-grid
    html += '<div class="form-grid">';
    const targetFields = activeSections.length > 0 ? activeSections[0].fields : mod.fields;
    for (const field of targetFields) {
      html += await renderFieldHTML(moduleKey, field, record);
    }
    html += '</div>';
  }

  // Append localized GHI CHÚ block matching user design image specs
  const notesTitle = typeof t === 'function' ? t('form.notes.title', 'GHI CHÚ') : 'GHI CHÚ';
  const notesReq = typeof t === 'function' ? t('form.notes.required', 'Các trường có dấu * là bắt buộc') : 'Các trường có dấu * là bắt buộc';
  const notesRealtime = typeof t === 'function' ? t('form.notes.realtime', 'Sử dụng validation realtime khi người dùng nhập liệu') : 'Sử dụng validation realtime khi người dùng nhập liệu';
  const notesDisableSave = typeof t === 'function' ? t('form.notes.disable_save', 'Disable nút Save nếu chưa điền đủ thông tin bắt buộc') : 'Disable nút Save nếu chưa điền đủ thông tin bắt buộc';
  const notesDragDrop = typeof t === 'function' ? t('form.notes.drag_drop', 'Hỗ trợ kéo thả file vào vùng upload') : 'Hỗ trợ kéo thả file vào vùng upload';

  html += `
    <div class="form-notes-container" style="margin-top: 24px; padding: 16px; background: #FFF7ED; border: 1px solid #FFEDD5; border-radius: 8px; font-size: 12px; color: #C2410C;">
      <div style="font-weight: 700; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
        <span class="material-symbols-rounded" style="font-size: 16px;">lightbulb</span> ${notesTitle}
      </div>
      <ul style="margin: 0; padding-left: 18px; line-height: 1.6; font-family: 'Inter', sans-serif;">
        <li>${notesReq.replace('*', '<span style="color:#EF4444; font-weight:bold;">*</span>')}</li>
        <li>${notesRealtime}</li>
        <li>${notesDisableSave}</li>
        <li>${notesDragDrop}</li>
      </ul>
    </div>
  `;

  return html;
}

window.toggleMultiselectPill = function (input) {
  const pill = input.closest('.form-multiselect-pill');
  if (pill) {
    if (input.checked) {
      pill.classList.add('active');
    } else {
      pill.classList.remove('active');
    }
  }

  // Custom constraint for Request elements multiselect:
  // If 'Contract' is selected, automatically uncheck and disable 'Payment' and 'Invoice'
  // If 'Payment' or 'Invoice' is selected, automatically uncheck and disable 'Contract'
  if (input.name === 'multi-elements') {
    const val = String(input.value).toUpperCase();
    const container = input.closest('.form-multiselect-container') || document;
    const checkboxes = Array.from(container.querySelectorAll('input[name="multi-elements"]'));

    const contractCheckbox = checkboxes.find(c => String(c.value).toUpperCase() === 'CONTRACT');
    const paymentCheckbox = checkboxes.find(c => String(c.value).toUpperCase() === 'PAYMENT');
    const invoiceCheckbox = checkboxes.find(c => String(c.value).toUpperCase() === 'INVOICE');

    const isContractChecked = contractCheckbox && contractCheckbox.checked;
    const isPaymentChecked = paymentCheckbox && paymentCheckbox.checked;
    const isInvoiceChecked = invoiceCheckbox && invoiceCheckbox.checked;

    if (isContractChecked) {
      // Contract is selected: uncheck and disable Payment and Invoice
      if (paymentCheckbox) {
        paymentCheckbox.checked = false;
        paymentCheckbox.disabled = true;
        paymentCheckbox.closest('.form-multiselect-pill')?.classList.remove('active');
        paymentCheckbox.closest('.form-multiselect-pill')?.classList.add('pill-disabled');
      }
      if (invoiceCheckbox) {
        invoiceCheckbox.checked = false;
        invoiceCheckbox.disabled = true;
        invoiceCheckbox.closest('.form-multiselect-pill')?.classList.remove('active');
        invoiceCheckbox.closest('.form-multiselect-pill')?.classList.add('pill-disabled');
      }
    } else {
      // Contract is NOT selected: re-enable Payment and Invoice (unless disabled by something else)
      if (paymentCheckbox) {
        paymentCheckbox.disabled = false;
        paymentCheckbox.closest('.form-multiselect-pill')?.classList.remove('pill-disabled');
      }
      if (invoiceCheckbox) {
        invoiceCheckbox.disabled = false;
        invoiceCheckbox.closest('.form-multiselect-pill')?.classList.remove('pill-disabled');
      }
    }

    if (isPaymentChecked || isInvoiceChecked) {
      // Payment or Invoice is selected: uncheck and disable Contract
      if (contractCheckbox) {
        contractCheckbox.checked = false;
        contractCheckbox.disabled = true;
        contractCheckbox.closest('.form-multiselect-pill')?.classList.remove('active');
        contractCheckbox.closest('.form-multiselect-pill')?.classList.add('pill-disabled');
      }
    } else {
      // Neither Payment nor Invoice is selected: re-enable Contract
      if (contractCheckbox) {
        contractCheckbox.disabled = false;
        contractCheckbox.closest('.form-multiselect-pill')?.classList.remove('pill-disabled');
      }
    }
  }
};

// ===== REALTIME FORM VALIDATION & DRAG-AND-DROP HANDLERS =====
function initDragAndDropFileUpload() {
  const containers = document.querySelectorAll('.file-upload-container');
  containers.forEach(container => {
    if (container.dataset.dragAndDropInitialized) return;
    container.dataset.dragAndDropInitialized = 'true';
    const input = container.querySelector('input[type="file"]');
    if (!input) return;

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      container.addEventListener(eventName, e => {
        e.preventDefault();
        e.stopPropagation();
      }, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      container.addEventListener(eventName, () => {
        container.style.borderColor = '#F97316';
        container.style.background = 'rgba(249, 115, 22, 0.05)';
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      container.addEventListener(eventName, () => {
        container.style.borderColor = '#E5E7EB';
        container.style.background = '#F9FAFB';
      }, false);
    });

    container.addEventListener('drop', e => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files.length) {
        input.files = files;
        handleFileChange(input, input.name);
      }
    });
  });
}

function initFormRealtimeValidation(moduleKey) {
  const mod = MODULES[moduleKey];
  const requiredKeys = mod.fields.filter(f => f.required).map(f => f.key);
  const saveBtn = document.getElementById('form-modal-save');

  initDragAndDropFileUpload();

  function validate() {
    let isValid = true;
    requiredKeys.forEach(key => {
      const el = document.getElementById(`f-${key}`) || document.getElementById(`files-list-container-${key}`);
      let hasVal = false;
      if (el) {
        if (el.classList.contains('files-list-container') || (el.tagName === 'INPUT' && el.type === 'file')) {
          const hiddenEls = document.querySelectorAll(`input[id^="f-${key}-base64-"]`);
          hasVal = Array.from(hiddenEls).some(h => h.value && h.value.trim());
        } else {
          hasVal = !!(el.value && el.value.trim());
        }
      }

      if (el) {
        let targetEl = el;
        if (el.parentNode && el.parentNode.classList.contains('searchable-dropdown-container')) {
          targetEl = el.parentNode.querySelector('.searchable-dropdown-input');
        } else if (el.closest && el.closest('.searchable-multiselect-container')) {
          targetEl = el.closest('.searchable-multiselect-container').querySelector('.multiselect-trigger');
        }

        if (!hasVal) {
          isValid = false;
          if (targetEl) targetEl.style.borderColor = '#EF4444';
        } else {
          if (targetEl) targetEl.style.borderColor = '#E5E7EB';
        }
      }
    });

    if (saveBtn) {
      saveBtn.disabled = !isValid;
    }
  }

  requiredKeys.forEach(key => {
    const el = document.getElementById(`f-${key}`) || document.getElementById(`files-list-container-${key}`);
    if (el) {
      ['input', 'change'].forEach(evt => {
        el.addEventListener(evt, validate);
      });
      const hiddenEls = document.querySelectorAll(`input[id^="f-${key}-base64-"]`);
      hiddenEls.forEach(base64El => {
        base64El.addEventListener('change', validate);
      });
    }
  });

  validate();
}

function initFormNumericFormatting(moduleKey) {
  const mod = MODULES[moduleKey];
  if (!mod || !mod.fields) return;

  window.formatInputAsNumber = function (inputEl) {
    const cursorPosition = inputEl.selectionStart;
    const originalLength = inputEl.value.length;

    let rawVal = inputEl.value.replace(/,/g, '');
    rawVal = rawVal.replace(/[^\d.]/g, '');
    const dotIdx = rawVal.indexOf('.');
    if (dotIdx !== -1) {
      rawVal = rawVal.substring(0, dotIdx + 1) + rawVal.substring(dotIdx + 1).replace(/\./g, '');
    }

    if (rawVal === '') {
      inputEl.value = '';
      return;
    }

    const parts = rawVal.split('.');
    const integerPart = parts[0];
    const decimalPart = parts[1];

    let formatted = '';
    if (integerPart) {
      formatted = parseInt(integerPart, 10).toLocaleString('en-US');
    } else {
      formatted = '0';
    }
    if (parts.length > 1) {
      formatted += '.' + (decimalPart !== undefined ? decimalPart : '');
    }
    if (parts.length > 1) {
      formatted += '.' + (decimalPart !== undefined ? decimalPart : '');
    }

    inputEl.value = formatted;

    inputEl.value = formatted;

    const newLength = formatted.length;
    const diff = newLength - originalLength;
    inputEl.setSelectionRange(cursorPosition + diff, cursorPosition + diff);
  }

  mod.fields.forEach(field => {
    if (field.section) return;
    const el = document.getElementById(`f-${field.key}`);
    if (!el || el.tagName !== 'INPUT') return;

    const k = String(field.key).toLowerCase();
    const isNumericField = isNumericFieldKey(field.key, field.type);

    if (isNumericField) {
      if (field.createReadonly || field.editReadonly) {
        if (el.value) {
          formatInputAsNumber(el);
        }
        return;
      }

      if (el.value) {
        formatInputAsNumber(el);
      }

      el.addEventListener('input', () => {
        formatInputAsNumber(el);
        if (field.onchange) {
          try {
            if (field.onchange === 'handlePaymentValueChange()') {
              window.handlePaymentValueChange();
            } else if (field.onchange === 'handleAssetValueChange()') {
              window.handleAssetValueChange();
            } else {
              eval(field.onchange);
            }
          } catch (e) {
            console.error('Error invoking onchange handler:', e);
          }
        }
      });
    }
  });
}

function collectFormData(moduleKey) {
  const mod = MODULES[moduleKey];
  const data = {};
  for (const field of mod.fields) {
    if (field.section) continue;
    if (field.virtual) continue;
    const isSrOwner = field.key === 'sr_owner';
    const el = document.getElementById(`f-${field.key}`);
    if (!el && field.type !== 'multiselect' && field.type !== 'target_record_multiselect' && !isSrOwner) continue;
    if (field.arrayField) {
      // Convert comma-separated string to array
      data[field.key] = el.value.split(',').map(s => s.trim()).filter(Boolean);
    } else if (field.type === 'multiselect' || field.type === 'target_record_multiselect' || isSrOwner) {
      const checkboxes = document.querySelectorAll(`input[name="multi-${field.key}"]:checked`);
      const selectedVals = Array.from(checkboxes).map(cb => cb.value);
      if (moduleKey === 'permissions' || field.type === 'target_record_multiselect') {
        data[field.key] = selectedVals;
      } else {
        if (moduleKey === 'account' && ['transaction_managed_by', 'finance_control'].includes(field.key)) {
          data[field.key] = selectedVals.length > 0 ? selectedVals.join(', ') : null;
        } else if (field.key === 'view_name') {
          data[field.key] = selectedVals.length > 0 ? selectedVals.join(', ') : null;
        } else {
          data[field.key] = selectedVals.length > 0 ? selectedVals.map(v => {
            if (String(v).startsWith('[') && String(v).endsWith(']')) return v;
            return `[${v}]`;
          }).join(', ') : null;
        }
      }
    } else if (field.type === 'file') {
      const hiddenEls = document.querySelectorAll(`input[id^="f-${field.key}-base64-"]`);
      if (hiddenEls.length > 0) {
        const vals = Array.from(hiddenEls).map(el => el.value).filter(Boolean);
        data[field.key] = vals.length > 0 ? JSON.stringify(vals) : null;
      } else {
        const hiddenEl = document.getElementById(`f-${field.key}-base64`);
        data[field.key] = hiddenEl ? (hiddenEl.value || null) : null;
      }
    } else {
      let val = el.value || null;
      if (val && typeof val === 'string') {
        const isNumericField = isNumericFieldKey(field.key, field.type);
        if (isNumericField) {
          val = val.replace(/,/g, '');
        }
      }
      data[field.key] = val;
    }
  }

  return data;
}

function processNonImageFile(file, dataUrl, hiddenEl, previewEl, textEl, fieldKey) {
  if (previewEl) previewEl.style.display = 'none';

  if (file && file.size > 10 * 1024 * 1024) {
    showToast(typeof t === 'function' ? t('toast.file_too_large', 'File too large! Max size is 10MB.') : 'File too large! Max size is 10MB.', 'error');
    if (hiddenEl) hiddenEl.value = '';
    if (textEl) textEl.textContent = 'Choose File or Drag & Drop here';
    return;
  }

  const fileSizeMB = (file.size / 1024 / 1024).toFixed(2);

  if (file) {
    if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 0);
    uploadBinaryFile(file, pct => {
      if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, pct);
    })
      .then(url => {
        if (hiddenEl) {
          hiddenEl.value = url;
          hiddenEl.dispatchEvent(new Event('change'));
        }
        if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 100, true);
      })
      .catch(err => {
        console.error('Binary chunked upload failed:', err);
        showToast('File upload failed: ' + err.message, 'error');
        if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 0, false, err.message);
      });
  } else {
    if (hiddenEl) {
      hiddenEl.value = dataUrl;
      hiddenEl.dispatchEvent(new Event('change'));
    }
    if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 100, true);
  }
}

function handleFileChange(inputProxy, fieldKey) {
  const file = inputProxy.files[0];
  if (!file) return;

  const hiddenEl = document.getElementById(`f-${fieldKey}-base64`);
  const previewEl = document.getElementById(`preview-${fieldKey}`);
  const container = inputProxy.closest('.file-upload-container');
  const textEl = container ? container.querySelector('.file-upload-text') : null;

  if (file.size > 10 * 1024 * 1024) {
    showToast(typeof t === 'function' ? t('toast.file_too_large', 'File too large! Max size is 10MB.') : 'File too large! Max size is 10MB.', 'error');
    inputProxy.value = '';
    if (hiddenEl) hiddenEl.value = '';
    if (textEl) textEl.textContent = 'Choose File or Drag & Drop here';
    return;
  }

  if (file.size > 200 * 1024) {
    processNonImageFile(file, null, hiddenEl, previewEl, textEl, fieldKey);
  } else {
    const isImage = file.type.startsWith('image/');
    const reader = new FileReader();

    reader.onload = function (e) {
      if (isImage) {
        const img = new Image();
        img.onload = function () {
          const MAX_SIZE = 800;
          let width = img.width;
          let height = img.height;

          if (width > height && width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          } else if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            width = MAX_SIZE;
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.round(width);
          canvas.height = Math.round(height);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.70);

          if (hiddenEl) {
            hiddenEl.value = compressedBase64;
            hiddenEl.dispatchEvent(new Event('change'));
          }
          if (previewEl) {
            previewEl.src = compressedBase64;
            previewEl.style.display = 'block';
          }
          if (textEl) textEl.textContent = `Attached: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
        };
        img.onerror = function () {
          processNonImageFile(file, e.target.result, hiddenEl, previewEl, textEl, fieldKey);
        };
        img.src = e.target.result;
      } else {
        processNonImageFile(file, e.target.result, hiddenEl, previewEl, textEl, fieldKey);
      }
    };
  }
}

window.renderFileUploadSlotHTML = function (fieldKey, idx, val = '', acceptStr = '') {
    const cleanName = val ? formatFileNameDisplay(val) : '';
    const displayVal = val ? cleanName : 'Choose File or Drag & Drop here';
    const previewStyle = val ? 'display:block;' : 'display:none;';
    let previewContent = '';
    if (val && val.startsWith('data:image')) {
      previewContent = `<img src="${val}" alt="Preview" style="max-width:100px; max-height:100px; border-radius:4px;" />`;
    } else if (val) {
      previewContent = `<div style="display:inline-flex; align-items:center; gap:6px; font-size:11px; color:var(--accent); font-weight:600;"><span class="material-symbols-rounded" style="font-size:14px;">attach_file</span> ${escapeHTML(cleanName)}</div>`;
    }
    return `
      <div class="file-upload-slot" id="file-slot-${fieldKey}-${idx}" style="margin-bottom:12px; border:1px dashed #CBD5E1; padding:12px; border-radius:8px;">
        <div class="file-upload-container" onclick="document.getElementById('f-${fieldKey}-${idx}').click()" style="display:flex; align-items:center; gap:10px; cursor:pointer;">
          <span class="material-symbols-rounded file-upload-icon">${val ? 'attach_file' : 'upload_file'}</span>
          <div class="file-upload-text" style="font-size:12px; font-weight:500; color:#1E293B;">${escapeHTML(displayVal)}</div>
          <input type="file" id="f-${fieldKey}-${idx}" name="${fieldKey}" ${acceptStr} onchange="handleMultipleFileChange(this, '${fieldKey}', ${idx})" style="display: none;" />
        </div>
        <input type="hidden" id="f-${fieldKey}-base64-${idx}" value="${val}" />
        <div id="preview-${fieldKey}-${idx}" style="margin-top:8px;${previewStyle}">${previewContent}</div>
      </div>
    `;
  };

  window.handleMultipleFileChange = function (inputProxy, fieldKey, idx) {
    const file = inputProxy.files[0];
    if (!file) return;

    const hiddenEl = document.getElementById(`f-${fieldKey}-base64-${idx}`);
    const previewEl = document.getElementById(`preview-${fieldKey}-${idx}`);
    const container = inputProxy.closest('.file-upload-container');
    const textEl = container ? container.querySelector('.file-upload-text') : null;

    if (file.size > 10 * 1024 * 1024) {
      showToast(typeof t === 'function' ? t('toast.file_too_large', 'File too large! Max size is 10MB.') : 'File too large! Max size is 10MB.', 'error');
      inputProxy.value = '';
      if (hiddenEl) hiddenEl.value = '';
      if (textEl) textEl.textContent = 'Choose File or Drag & Drop here';
      return;
    }

    const nextIndex = idx + 1;
    const parentContainer = document.getElementById(`files-list-container-${fieldKey}`);
    const nextSlot = document.getElementById(`file-slot-${fieldKey}-${nextIndex}`);

    const appendNextSlotIfNeeded = () => {
      if (parentContainer && !nextSlot) {
        const acceptStr = inputProxy.accept ? `accept="${inputProxy.accept}"` : '';
        const newSlotHTML = window.renderFileUploadSlotHTML(fieldKey, nextIndex, '', acceptStr);
        parentContainer.insertAdjacentHTML('beforeend', newSlotHTML);
        initDragAndDropFileUpload();
      }
    };

    if (file.size > 200 * 1024) {
      const fileSizeMB = (file.size / 1024 / 1024).toFixed(2);
      if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 0);
      uploadBinaryFile(file, pct => {
        if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, pct);
      })
        .then(url => {
          if (hiddenEl) {
            hiddenEl.value = url;
            hiddenEl.dispatchEvent(new Event('change'));
          }
          if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 100, true);
          appendNextSlotIfNeeded();
        })
        .catch(err => {
          console.error('Binary chunked upload failed:', err);
          showToast('File upload failed: ' + err.message, 'error');
          if (textEl) textEl.innerHTML = renderGmailProgressHTML(file.name, fileSizeMB, 0, false, err.message);
        });
    } else {
      const isImage = file.type.startsWith('image/');
      const reader = new FileReader();

      reader.onload = function (e) {
        if (isImage) {
          const img = new Image();
          img.onload = function () {
            const MAX_SIZE = 800;
            let width = img.width;
            let height = img.height;

            if (width > height && width > MAX_SIZE) {
              height *= MAX_SIZE / width;
              width = MAX_SIZE;
            } else if (height > MAX_SIZE) {
              width *= MAX_SIZE / height;
              width = MAX_SIZE;
            }

            const canvas = document.createElement('canvas');
            canvas.width = Math.round(width);
            canvas.height = Math.round(height);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.70);

            if (hiddenEl) {
              hiddenEl.value = compressedBase64;
              hiddenEl.dispatchEvent(new Event('change'));
            }
            if (previewEl) {
              previewEl.style.display = 'block';
              previewEl.innerHTML = `<img src="${compressedBase64}" alt="Preview" style="max-width:100px; max-height:100px; border-radius:4px;" />`;
            }
            if (textEl) {
              textEl.textContent = `Attached: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
            }
            appendNextSlotIfNeeded();
          };
          img.src = e.target.result;
        } else {
          const dataUrl = e.target.result;
          if (hiddenEl) {
            hiddenEl.value = dataUrl;
            hiddenEl.dispatchEvent(new Event('change'));
          }
          if (previewEl) {
            previewEl.style.display = 'block';
            previewEl.innerHTML = `<div style="display:inline-flex; align-items:center; gap:6px; font-size:11px; color:var(--accent); font-weight:600;"><span class="material-symbols-rounded" style="font-size:14px;">attach_file</span> ${escapeHTML(file.name)}</div>`;
          }
          if (textEl) {
            textEl.textContent = `Attached: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
          }
          appendNextSlotIfNeeded();
        }
      };
      reader.readAsDataURL(file);
    }
  }


function getWriteEndpoint(mod) {
  if (mod.writeTable) return `/table/${mod.writeTable}`;
  if (mod.endpoint.startsWith('/table/')) return mod.endpoint.split('?')[0];
  return mod.endpoint;
}

// ============================================================
// IN-PLACE / SILENT TABLE REFRESH
// ============================================================
async function refreshTableData(moduleKey, silent = false) {
  if (moduleKey === 'assigned_task') {
    await renderAssignedTaskKanbanView('assigned_task', true);
    return;
  }
  const mod = MODULES[moduleKey];
  const tbody = document.getElementById(`tbody-${moduleKey}`);

  if (currentView !== 'table' || currentModule !== moduleKey || !tbody) {
    // Fallback to full render if we are not on the table view of this module
    await renderTableView(moduleKey);
    return;
  }

  try {
    const sep = mod.endpoint.includes('?') ? '&' : '?';
    // Fetch fresh data in the background silently
    const res = await apiGet(`${mod.endpoint}${sep}slice=${moduleKey}`);
    const data = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);

    currentData = data;

    // Update the tbody content immediately for instant feedback
    tbody.innerHTML = buildTableRows(moduleKey, data);

    // Reapply existing searches and column filters immediately
    applyAllFilters(moduleKey);

    // Fetch missing lookups in background and softly redraw when done
    prefetchLookups(moduleKey).then(() => {
      if (currentView === 'table' && currentModule === moduleKey && document.getElementById(`tbody-${moduleKey}`)) {
        document.getElementById(`tbody-${moduleKey}`).innerHTML = buildTableRows(moduleKey, currentData);
        drawFilterSidebar(moduleKey);
        applyAllFilters(moduleKey);
      }
    });

    // Update count indicator
    const countEl = document.getElementById(`count-${moduleKey}`);
    if (countEl) {
      countEl.textContent = `${data.length} records`;
    }
  } catch (err) {
    console.error("Failed to refresh table data in background:", err);
    if (!silent) {
      showToast(err.message, 'error');
    }
  }
}

function getCompanyAbbreviation(shortName) {
  if (!shortName) return 'CO';
  // Remove Vietnamese diacritics/accents and convert to uppercase
  const cleanName = shortName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  // Keep only alphanumeric characters, spaces, hyphens, and underscores
  const safeName = cleanName.replace(/[^A-Z0-9\s\-_]/g, '');
  // Split based on spaces, hyphens, underscores
  const words = safeName.split(/[\s\-_]+/).filter(Boolean);
  if (words.length > 1) {
    // If multiple words, take the first letter/digit of each word
    return words.map(w => {
      return /^\d+$/.test(w) ? w : w[0];
    }).join('');
  }
  // If single word, take up to 4 characters
  return cleanName.slice(0, 4);
}

function getCmsCountryByName(countryName) {
  if (!countryName || !selectCache['cms_country']) return null;
  return selectCache['cms_country'].find(country => String(country.name || '').trim() === String(countryName).trim()) || null;
}

function getCmsProvinceByName(provinceName) {
  if (!provinceName || !selectCache['cms_province']) return null;
  return selectCache['cms_province'].find(prov => String(prov.name || '').trim() === String(provinceName).trim()) || null;
}

function getFilteredCmsProvinces(countryName) {
  const provinces = selectCache['cms_province'] || [];
  const country = getCmsCountryByName(countryName);
  if (!country) return [];
  return provinces.filter(prov => String(prov.country_id || '') === String(country.id || ''));
}

function getFilteredCmsCitiesByProvince(provinceName) {
  const cities = selectCache['cms_city'] || [];
  const province = getCmsProvinceByName(provinceName);
  if (!province) return [];
  return cities.filter(city => String(city.province_id || '') === String(province.id || ''));
}

function getFilteredCmsCitiesByCountry(countryName) {
  const cities = selectCache['cms_city'] || [];
  const country = getCmsCountryByName(countryName);
  if (!country) return [];
  return cities.filter(city => String(city.country_id || '') === String(country.id || ''));
}

// Keep getFilteredCmsCities for potential backward compatibility
function getFilteredCmsCities(countryName) {
  return getFilteredCmsCitiesByCountry(countryName);
}

window.fetchBusinessInfoByTaxCode = async function () {
  const taxCodeEl = document.getElementById('f-tax_code');
  if (!taxCodeEl) return;
  const taxCode = taxCodeEl.value.trim();
  if (!taxCode) {
    showToast('Vui lòng nhập mã số thuế', 'warning');
    return;
  }
  await window.lookupTaxCode(taxCode, true);
};

window.handleCompanyTaxCodeChange = async function () {
  const taxCodeEl = document.getElementById('f-tax_code');
  if (!taxCodeEl) return;
  const taxCode = taxCodeEl.value.trim();
  if (!taxCode) return;
  await window.lookupTaxCode(taxCode, false);
};

window.lookupTaxCode = async function (taxCode, forceOverwrite) {
  const lookupKey = taxCode.replace(/[^0-9A-Za-z-]/g, '');
  if (!lookupKey) return;

  const taxCodeEl = document.getElementById('f-tax_code');
  if (taxCodeEl && taxCodeEl.dataset.lastLookupTaxCode === lookupKey && !forceOverwrite) return;
  if (taxCodeEl) taxCodeEl.dataset.lastLookupTaxCode = lookupKey;

  try {
    showToast('Đang tra cứu thông tin doanh nghiệp...', 'info');
    const response = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(lookupKey)}`);
    if (!response.ok) throw new Error(`VietQR returned ${response.status}`);

    const payload = await response.json();
    if (payload.code !== '00' || !payload.data) {
      if (forceOverwrite) showToast(payload.desc || 'Không tìm thấy thông tin doanh nghiệp', 'warning');
      return;
    }

    const shortNameEl = document.getElementById('f-company_shortname');
    const fullnameEl = document.getElementById('f-company_fullname');
    const addressEl = document.getElementById('f-address');

    if (fullnameEl && (forceOverwrite || !fullnameEl.value.trim())) {
      fullnameEl.value = payload.data.name || '';
    }
    if (shortNameEl && (forceOverwrite || !shortNameEl.value.trim())) {
      shortNameEl.value = payload.data.shortName || payload.data.name || '';
      shortNameEl.dataset.vietqrShortName = payload.data.shortName || payload.data.name || '';
      window.applyCompanyCountryCodeToShortName();
    }
    if (addressEl && (forceOverwrite || !addressEl.value.trim())) {
      addressEl.value = payload.data.address || '';
    }

    // Update read-only Company Label
    window.updateCompanyLabel();
    showToast('Tra cứu thông tin doanh nghiệp thành công!', 'success');
  } catch (error) {
    console.warn('[VietQR] Business lookup failed:', error.message);
    if (forceOverwrite) showToast('Lỗi kết nối API tra cứu thông tin doanh nghiệp', 'error');
  }
};

window.updateCompanyLabel = function () {
  const shortEl = document.getElementById('f-company_shortname');
  const fullEl = document.getElementById('f-company_fullname');
  const labelEl = document.getElementById('f-counter_party_label');
  if (shortEl && fullEl && labelEl) {
    const shortVal = shortEl.value.trim();
    const fullVal = fullEl.value.trim();
    labelEl.value = [shortVal, fullVal].filter(Boolean).join(' | ');
  }
};

window.applyCompanyCountryCodeToShortName = function () {
  const countryEl = document.getElementById('f-country');
  const shortNameEl = document.getElementById('f-company_shortname');
  if (!countryEl || !shortNameEl || !shortNameEl.dataset.vietqrShortName) return;

  const country = getCmsCountryByName(countryEl.value);
  const countryCode = String(country?.code || '').trim();
  const shortName = shortNameEl.dataset.vietqrShortName;
  shortNameEl.value = countryCode ? `${countryCode}-${shortName}` : shortName;
  shortNameEl.dispatchEvent(new Event('change', { bubbles: true }));
  window.updateCompanyLabel();
};

window.handleCompanyCountryChange = function () {
  const countryEl = document.getElementById('f-country');
  const provinceEl = document.getElementById('f-province');
  const cityEl = document.getElementById('f-city');
  if (!countryEl) return;

  window.applyCompanyCountryCodeToShortName();

  if (provinceEl) {
    const provinces = getFilteredCmsProvinces(countryEl.value);
    const currentProvince = provinceEl.value;
    provinceEl.innerHTML = `<option value="">— Select —</option>` + provinces.map(prov => {
      const provName = prov.name || '';
      return `<option value="${escapeHTML(provName)}" ${String(currentProvince) === String(provName) ? 'selected' : ''}>${escapeHTML(provName)}</option>`;
    }).join('');

    if (currentProvince && !provinces.some(prov => String(prov.name) === String(currentProvince))) {
      provinceEl.value = '';
    }
    if (window.handleCompanyProvinceChange) {
      window.handleCompanyProvinceChange();
    }
  } else if (cityEl) {
    const cities = getFilteredCmsCitiesByCountry(countryEl.value);
    const currentCity = cityEl.value;
    cityEl.innerHTML = `<option value="">— Select —</option>` + cities.map(city => {
      const cityName = city.name || '';
      return `<option value="${escapeHTML(cityName)}" ${String(currentCity) === String(cityName) ? 'selected' : ''}>${escapeHTML(cityName)}</option>`;
    }).join('');

    if (currentCity && !cities.some(city => String(city.name) === String(currentCity))) {
      cityEl.value = '';
    }
  }
};

window.handleCompanyProvinceChange = function () {
  const provinceEl = document.getElementById('f-province');
  const cityEl = document.getElementById('f-city');
  if (!provinceEl || !cityEl) return;

  const cities = getFilteredCmsCitiesByProvince(provinceEl.value);
  const currentCity = cityEl.value;
  cityEl.innerHTML = `<option value="">— Select —</option>` + cities.map(city => {
    const cityName = city.name || '';
    return `<option value="${escapeHTML(cityName)}" ${String(currentCity) === String(cityName) ? 'selected' : ''}>${escapeHTML(cityName)}</option>`;
  }).join('');

  if (currentCity && !cities.some(city => String(city.name) === String(currentCity))) {
    cityEl.value = '';
  }
};

window.handleEmployeeCompanyChange = async function () {
  const companySelect = document.getElementById('f-company_id');
  const employeeIdInput = document.getElementById('f-employee_id');
  if (!companySelect || !employeeIdInput) return;

  // Don't overwrite if it's already set (except if it is empty or placeholder)
  if (employeeIdInput.value && employeeIdInput.value !== 'Auto-generated') return;

  const companyId = companySelect.value;
  if (!companyId) return;

  try {
    const companies = await getSelectOptions('my_company');
    const company = companies.find(c => String(c.my_company_id) === String(companyId));
    if (!company) return;

    const shortName = (company.company_shortname || '').trim();
    if (!shortName) return;

    const parts = shortName.split(/[\s\-_]+/);
    let initials = '';
    if (parts.length === 1) {
      initials = parts[0].substring(0, 3).toUpperCase();
    } else {
      initials = parts.map(p => p[0]).join('').toUpperCase();
    }

    const employees = await getSelectOptions('employee');
    const nextNum = employees.length + 1;
    employeeIdInput.value = `${initials}-${nextNum}`;
  } catch (err) {
    console.error('Failed to auto-generate employee_id:', err);
  }
};

window.handleLocationFormChange = function () {
  const codeEl = document.getElementById('f-location_code');
  const typeEl = document.getElementById('f-type');
  const companyEl = document.getElementById('f-my_company');
  const labelEl = document.getElementById('f-location_label');
  if (!labelEl) return;

  const code = codeEl ? codeEl.value.trim() : '';
  const type = typeEl ? typeEl.value.trim() : '';

  let companyShortName = '';
  if (companyEl) {
    const companyValue = companyEl.value;
    const company = (selectCache['my_company'] || []).find(item =>
      String(item.my_company_id) === String(companyValue) || String(item.company_shortname) === String(companyValue)
    );
    companyShortName = company?.company_shortname?.trim() || '';
  }

  labelEl.value = [code, type, companyShortName].filter(Boolean).join(' | ');
};

window.handleAccountFormLabelChange = function () {
  const labelEl = document.getElementById('f-account_label');
  if (!labelEl) return;

  const accountName = document.getElementById('f-account_name')?.value.trim() || '';
  const accountNumber = document.getElementById('f-account_number')?.value.trim() || '';
  const accountType = document.getElementById('f-type')?.value.trim() || '';
  const companyEl = document.getElementById('f-company_entity');
  let companyShortName = '';
  if (companyEl) {
    const companyValue = companyEl.value;
    const company = (selectCache['my_company'] || []).find(item =>
      String(item.my_company_id) === String(companyValue) ||
      String(item.company_shortname) === String(companyValue)
    );
    companyShortName = company?.company_shortname?.trim() || '';
  }

  labelEl.value = [accountName, companyShortName, accountType, accountNumber].filter(Boolean).join(' - ');
};

window.initAccountFormLabel = function () {
  ['f-account_name', 'f-account_number', 'f-company_entity', 'f-type'].forEach(id => {
    const el = document.getElementById(id);
    if (!el || el.dataset.accountLabelBound) return;
    el.dataset.accountLabelBound = 'true';
    el.addEventListener('input', window.handleAccountFormLabelChange);
    el.addEventListener('change', window.handleAccountFormLabelChange);
  });
  window.handleAccountFormLabelChange();
};

window.handleCompanyFormLabelChange = function () {
  const labelEl = document.getElementById('f-company_label');
  if (!labelEl) return;

  const fullName = document.getElementById('f-company_fullname')?.value.trim() || '';
  const shortName = document.getElementById('f-company_shortname')?.value.trim() || '';
  labelEl.value = [shortName, fullName].filter(Boolean).join(' | ');
};

window.initCompanyFormLabel = function () {
  ['f-company_fullname', 'f-company_shortname'].forEach(id => {
    const el = document.getElementById(id);
    if (!el || el.dataset.companyLabelBound) return;
    el.dataset.companyLabelBound = 'true';
    el.addEventListener('input', window.handleCompanyFormLabelChange);
    el.addEventListener('change', window.handleCompanyFormLabelChange);
  });
  window.handleCompanyFormLabelChange();
};

window.handleDepartmentFormLabelChange = function () {
  const labelEl = document.getElementById('f-department_label');
  if (!labelEl) return;

  const deptName = document.getElementById('f-department_name')?.value.trim() || '';
  const companyEl = document.getElementById('f-company_id');
  let companyShortName = '';
  if (companyEl) {
    const companyValue = companyEl.value;
    const company = (selectCache['my_company'] || []).find(item =>
      String(item.my_company_id) === String(companyValue) || String(item.company_shortname) === String(companyValue)
    );
    companyShortName = company?.company_shortname?.trim() || '';
  }

  labelEl.value = [deptName, companyShortName].filter(Boolean).join(' | ');
};

window.initDepartmentFormLabel = function () {
  ['f-department_name', 'f-company_id'].forEach(id => {
    const el = document.getElementById(id);
    if (!el || el.dataset.departmentLabelBound) return;
    el.dataset.departmentLabelBound = 'true';
    el.addEventListener('input', window.handleDepartmentFormLabelChange);
    el.addEventListener('change', window.handleDepartmentFormLabelChange);
  });
  window.handleDepartmentFormLabelChange();
};

async function submitAdd(moduleKey, extraData = {}) {
  const mod = MODULES[moduleKey];
  const data = { ...collectFormData(moduleKey), ...extraData };
  const activeHashModule = getActiveHashModule();
  const isRequestChildAdd = REQUEST_CHILD_RELOAD_MODULES.includes(moduleKey) && currentView === 'detail' && currentModule && currentRecord;
  const parentModuleKeyForAdd = isRequestChildAdd ? currentModule : null;
  const parentPkFieldForAdd = parentModuleKeyForAdd && MODULES[parentModuleKeyForAdd] ? MODULES[parentModuleKeyForAdd].pk : null;
  const parentPkValForAdd = parentPkFieldForAdd && currentRecord ? currentRecord[parentPkFieldForAdd] : null;
  const parentViewKeyForAdd = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(activeHashModule)
    ? activeHashModule
    : parentModuleKeyForAdd;

  if (moduleKey === 'payment') {
    if (!data.payment_status) {
      data.payment_status = 'Draft';
    }
    if (data.due_date) {
      const dueStr = String(data.due_date).split('T')[0];
      const todayStr = new Date().toISOString().split('T')[0];
      if (dueStr < todayStr) {
        showToast(typeof t === 'function' ? t('msg.due_date_past', 'Due Date cannot be in the past. Please select today or a future date.') : 'Due Date cannot be in the past. Please select today or a future date.', 'error');
        return;
      }
    }
  }

  if (moduleKey === 'asset' && (!data.office_asset_id || data.office_asset_id.trim() === '')) {
    let companyPrefix = 'CO';
    if (authUser && authUser.company_id && selectCache['my_company']) {
      const comp = selectCache['my_company'].find(c => String(c.my_company_id) === String(authUser.company_id));
      if (comp && comp.company_shortname) companyPrefix = getCompanyAbbreviation(comp.company_shortname);
    }
    const reqEl = document.getElementById('f-request');
    if (reqEl && reqEl.value && selectCache['request']) {
      const req = selectCache['request'].find(r => r.request_id === reqEl.value);
      if (req && req.company_id) companyPrefix = getCompanyAbbreviation(req.company_id);
    }
    let typePrefix = 'OTH';
    if (data.type) {
      const val = data.type.toLowerCase();
      if (val.includes('accessories')) typePrefix = 'ACC';
      else if (val.includes('nội thất') || val.includes('furniture')) typePrefix = 'FUR';
      else if (val.includes('electronics')) typePrefix = 'ELE';
    }
    const vnDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
    const dd = String(vnDate.getDate()).padStart(2, '0');
    const mm = String(vnDate.getMonth() + 1).padStart(2, '0');
    const yy = String(vnDate.getFullYear()).slice(-2);
    const dateStr = `${dd}${mm}${yy}`;
    const rand = Math.floor(1000 + Math.random() * 9000);
    data.office_asset_id = `${companyPrefix}-${typePrefix}-${dateStr}-${rand}`;
  }

  if (moduleKey === 'service' && (!data.service_id || data.service_id.trim() === '')) {
    let companyPrefix = 'CO';
    if (data.my_company) {
      companyPrefix = getCompanyAbbreviation(data.my_company);
    } else if (authUser && authUser.company_id && selectCache['my_company']) {
      const comp = selectCache['my_company'].find(c => String(c.my_company_id) === String(authUser.company_id));
      if (comp && comp.company_shortname) companyPrefix = getCompanyAbbreviation(comp.company_shortname);
    }
    let typePrefix = 'OTH';
    if (data.service_type) {
      const val = data.service_type.toLowerCase();
      if (val.includes('subscription')) typePrefix = 'SUB';
      else if (val.includes('làm mới') || val.includes('renew')) typePrefix = 'REN';
      else if (val.includes('technical') || val.includes('support')) typePrefix = 'TEC';
    }
    const vnDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
    const dd = String(vnDate.getDate()).padStart(2, '0');
    const mm = String(vnDate.getMonth() + 1).padStart(2, '0');
    const yy = String(vnDate.getFullYear()).slice(-2);
    const dateStr = `${dd}${mm}${yy}`;
    const rand = Math.floor(1000 + Math.random() * 9000);
    data.service_id = `${companyPrefix}-${typePrefix}-${dateStr}-${rand}`;
  }
  const saveBtn = document.getElementById('form-modal-save');
  saveBtn.disabled = true;
  saveBtn.textContent = t('form.saving', 'Saving...');
  try {
    let postEndpoint = getWriteEndpoint(mod);
    if (currentView === 'detail' && moduleKey !== currentModule && currentModule) {
      const sep = postEndpoint.includes('?') ? '&' : '?';
      postEndpoint += `${sep}view=${currentModule}`;
    }
        const newRecord = await apiPost(postEndpoint, data);
    
    // Auto-create assigned tasks if any were configured in the wizard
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
    }
    closeModal('form-modal');
    showToast(`${getModuleMeta(moduleKey).title} ${t('toast.record_added', 'record added successfully!')}`, 'success');
    delete selectCache[moduleKey]; // Clear only current module cache
    markReportPanesDirty([moduleKey]);
    if (isRequestChildAdd && parentPkValForAdd) {
      clearChildTableCache(moduleKey, parentViewKeyForAdd || parentModuleKeyForAdd, parentPkValForAdd);
      markReportPanesDirty([moduleKey, activeHashModule]);
    }
    lastCurrencyCache = { key: null, value: 'VND' };
    if (['permissions', 'exception_rules', 'action_rules'].includes(moduleKey)) {
      await applyMenuPermissions();
    }

    if (currentView === 'detail' && currentModule && moduleKey !== currentModule) {
      // Added a child record from parent detail: refresh parent detail view in-place
      const parentPkField = MODULES[currentModule] ? MODULES[currentModule].pk : 'id';
      const parentPkVal = currentRecord ? currentRecord[parentPkField] : null;
      if (parentPkVal) {
        clearChildTableCache(moduleKey, currentModule, parentPkVal);
        await openDetailInternal(currentModule, parentPkVal, true, true);
        setTimeout(() => {
          window.switchTab(moduleKey);
          loadChildTable(moduleKey, currentModule, parentPkVal);
        }, 150);
      }
    } else {
      // Added a top-level record: navigate to it or refresh table
      if (['permissions', 'exception_rules', 'action_rules'].includes(moduleKey)) {
        await refreshTableData(moduleKey, true);
      } else {
        const pkField = mod.pk;
        if (newRecord && newRecord[pkField]) {
          let targetModule = moduleKey;
          if (moduleKey === 'request' && ['my_request', 'my_approval', 'my_task', 'my_team'].includes(currentModule)) {
            targetModule = currentModule;
          }
          window.location.hash = `#${targetModule}/${newRecord[pkField]}`;
        } else {
          await refreshTableData(moduleKey, true);
        }
      }
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = t('form.save', 'Save');
  }
}

async function submitEdit(moduleKey, pkVal, extraData = {}) {
  const mod = MODULES[moduleKey];
  const data = { ...collectFormData(moduleKey), ...extraData };

  if (moduleKey === 'payment' && data.due_date) {
    const dueStr = String(data.due_date).split('T')[0];
    const todayStr = new Date().toISOString().split('T')[0];
    if (dueStr < todayStr) {
      showToast(typeof t === 'function' ? t('msg.due_date_past', 'Due Date cannot be in the past. Please select today or a future date.') : 'Due Date cannot be in the past. Please select today or a future date.', 'error');
      return;
    }
  }

  let endpointPath = `${getWriteEndpoint(mod)}/${pkVal}${mod.pk ? '?pk=' + mod.pk : ''}`;
  if (currentView === 'detail' && moduleKey !== currentModule && currentModule) {
    const sep = endpointPath.includes('?') ? '&' : '?';
    endpointPath += `${sep}view=${currentModule}`;
  }

  const saveBtn = document.getElementById('form-modal-save');
  saveBtn.disabled = true;
  saveBtn.textContent = t('form.saving', 'Saving...');
  try {
    await apiPut(endpointPath, data);
    closeModal('form-modal');
    showToast(t('toast.record_updated', 'Record updated successfully!'), 'success');
    delete selectCache[moduleKey]; // Clear only current module cache

    // Clear DOM cache pane for this module to force reload on next navigation
    const cachedPane = document.getElementById('pane-' + moduleKey);
    if (cachedPane) cachedPane.dataset.dirty = 'true';
    if (moduleKey === 'request') {
      ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
        const p = document.getElementById('pane-' + v);
        if (p) p.dataset.dirty = 'true';
      });
    } else if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
      const p = document.getElementById('pane-request');
      if (p) p.dataset.dirty = 'true';
      ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
        if (v !== moduleKey) {
          const p2 = document.getElementById('pane-' + v);
          if (p2) p2.dataset.dirty = 'true';
        }
      });
    }

    lastCurrencyCache = { key: null, value: 'VND' };
    if (['permissions', 'exception_rules', 'action_rules'].includes(moduleKey)) {
      await applyMenuPermissions();
    }

    // If in detail view, reload detail silently in-place; else reload table silently in-place!
    if (currentView === 'detail') {
      if (currentModule && moduleKey !== currentModule) {
        // Edited a child record: refresh the parent detail view in-place
        const parentPkField = MODULES[currentModule] ? MODULES[currentModule].pk : 'id';
        const parentPkVal = currentRecord ? currentRecord[parentPkField] : null;
        if (parentPkVal) {
          clearChildTableCache(moduleKey, currentModule, parentPkVal);
          await openDetailInternal(currentModule, parentPkVal, true, true);
          setTimeout(() => {
            window.switchTab(moduleKey);
            loadChildTable(moduleKey, currentModule, parentPkVal);
          }, 150);
        }
      } else {
        await openDetailInternal(moduleKey, pkVal, true, true);
      }
    } else {
      await refreshTableData(moduleKey, true);
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = t('form.save', 'Save');
  }
}

function submitForm() {
  if (submitCallback) submitCallback();
}

// ============================================================
// DELETE
// ============================================================
function confirmDelete(moduleKey, pkVal, name) {
  if (shouldHideRequestEditDeleteActions(moduleKey)) {
    return;
  }

  document.getElementById('confirm-message').textContent =
    t('toast.confirm_delete', `Are you sure you want to delete "${name}"?`).replace('{{name}}', name);
  const btn = document.getElementById('confirm-ok-btn');
  btn.onclick = () => doDelete(moduleKey, pkVal);
  openModal('confirm-modal');
}

async function doDelete(moduleKey, pkVal) {
  const mod = MODULES[moduleKey];
  let endpointPath = getRecordEndpoint(moduleKey, pkVal, false);
  if (currentView === 'detail' && moduleKey !== currentModule && currentModule) {
    endpointPath += `?view=${currentModule}`;
  }
  try {
    await apiDelete(endpointPath);
    closeModal('confirm-modal');
    showToast(t('toast.record_deleted', 'Record deleted successfully!'), 'success');
    delete selectCache[moduleKey]; // Clear only current module cache

    // Clear DOM cache pane for this module to force reload on next navigation
    const cachedPane = document.getElementById('pane-' + moduleKey);
    if (cachedPane) cachedPane.dataset.dirty = 'true';
    if (moduleKey === 'request') {
      ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
        const p = document.getElementById('pane-' + v);
        if (p) p.dataset.dirty = 'true';
      });
    } else if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
      const p = document.getElementById('pane-request');
      if (p) p.dataset.dirty = 'true';
      ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
        if (v !== moduleKey) {
          const p2 = document.getElementById('pane-' + v);
          if (p2) p2.dataset.dirty = 'true';
        }
      });
    }

    lastCurrencyCache = { key: null, value: 'VND' };
    if (['permissions', 'exception_rules', 'action_rules'].includes(moduleKey)) {
      await applyMenuPermissions();
    }
    if (currentView === 'detail') {
      if (moduleKey === currentModule) {
        const isSuperAdmin = authUser && authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN';
        if (isSuperAdmin) {
          await openDetailInternal(currentModule, pkVal, true);
        } else {
          closeTabPane('content');
        }
      } else {
        // We deleted a child record (like a comment)
        if (currentRecord) {
          if (moduleKey === 'comment' || moduleKey === 'ticket_comment') {
            const cmtEl = document.querySelector(`[data-comment-id="${pkVal}"]`);
            if (cmtEl) {
              cmtEl.style.transition = 'opacity 0.3s ease';
              cmtEl.style.opacity = '0';
              setTimeout(() => {
                cmtEl.remove();
                const stream = document.querySelector('.comments-stream');
                // if it's the last comment, show the empty text
                if (stream && !stream.querySelector('.comment-card')) {
                  stream.innerHTML = `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:11px;">${typeof t === 'function' ? t('detail.no_related', 'No related records found.') : 'No related records found.'}</div>`;
                }
              }, 300);
            } else {
              loadChildTable(moduleKey, currentModule, currentRecord[MODULES[currentModule].pk]);
            }
          } else {
            loadChildTable(moduleKey, currentModule, currentRecord[MODULES[currentModule].pk]);
          }
        }
      }
    } else {
      await refreshTableData(currentModule, true);
    }
  } catch (err) {
    closeModal('confirm-modal');
    showToast(err.message, 'error');
  }
}

function confirmHardDelete(moduleKey, pkVal, name) {
  document.getElementById('confirm-message').textContent =
    `WARNING: Are you sure you want to PERMANENTLY delete "${name}"? This will delete it directly from the database and cascade-delete all related child records. This action CANNOT be undone!`;
  const btn = document.getElementById('confirm-ok-btn');
  btn.onclick = () => doHardDelete(moduleKey, pkVal);
  openModal('confirm-modal');
}

async function doHardDelete(moduleKey, pkVal) {
  const mod = MODULES[moduleKey];
  let endpointPath = getRecordEndpoint(moduleKey, pkVal, false) + '?hard=true';
  if (currentView === 'detail' && moduleKey !== currentModule && currentModule) {
    endpointPath += `&view=${currentModule}`;
  }
  try {
    await apiDelete(endpointPath);
    closeModal('confirm-modal');
    showToast('Record and its child records permanently deleted!', 'success');
    delete selectCache[moduleKey];

    // Clear DOM cache pane for this module to force reload on next navigation
    const cachedPane = document.getElementById('pane-' + moduleKey);
    if (cachedPane) cachedPane.dataset.dirty = 'true';
    if (moduleKey === 'request') {
      ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
        const p = document.getElementById('pane-' + v);
        if (p) p.dataset.dirty = 'true';
      });
    } else if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
      const p = document.getElementById('pane-request');
      if (p) p.dataset.dirty = 'true';
      ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
        if (v !== moduleKey) {
          const p2 = document.getElementById('pane-' + v);
          if (p2) p2.dataset.dirty = 'true';
        }
      });
    }

    lastCurrencyCache = { key: null, value: 'VND' };
    if (['permissions', 'exception_rules', 'action_rules'].includes(moduleKey)) {
      await applyMenuPermissions();
    }
    if (currentView === 'detail') {
      if (moduleKey === currentModule) {
        closeTabPane('content');
      } else {
        if (currentRecord) {
          loadChildTable(moduleKey, currentModule, currentRecord[MODULES[currentModule].pk]);
        }
      }
    } else {
      await refreshTableData(currentModule, true);
    }
  } catch (err) {
    closeModal('confirm-modal');
    showToast(err.message, 'error');
  }
}

window.restoreRecord = async function (moduleKey, pkVal) {
  const mod = MODULES[moduleKey];
  let tableName = moduleKey;
  if (mod.writeTable) tableName = mod.writeTable;
  else if (mod.endpoint.startsWith('/table/')) {
    tableName = mod.endpoint.split('/table/')[1].split('?')[0];
  }

  showCustomConfirm(
    typeof t === 'function' ? t('toast.confirm_restore', 'Restore Record') : 'Restore Record',
    typeof t === 'function' ? t('toast.confirm_restore_msg', 'Are you sure you want to restore this record and all its associated child records?') : 'Are you sure you want to restore this record and all its associated child records?',
    typeof t === 'function' ? t('btn.restore', 'Restore') : 'Restore',
    async () => {
      try {
        showToast('Restoring record...', 'info');
        await apiPost(`/table/${tableName}/${pkVal}/restore`);
        showToast('Successfully restored record.', 'success');

        // Remove caches to force reload
        delete selectCache[moduleKey];
        const cachedPane = document.getElementById('pane-' + moduleKey);
        if (cachedPane) cachedPane.dataset.dirty = 'true';

        if (moduleKey === 'request') {
          ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
            const p = document.getElementById('pane-' + v);
            if (p) p.dataset.dirty = 'true';
          });
        } else if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
          const p = document.getElementById('pane-request');
          if (p) p.dataset.dirty = 'true';
          ['my_request', 'my_approval', 'my_task', 'my_team'].forEach(v => {
            if (v !== moduleKey) {
              const p2 = document.getElementById('pane-' + v);
              if (p2) p2.dataset.dirty = 'true';
            }
          });
        }

        // Navigate back or refresh detail page
        if (currentView === 'detail' && moduleKey === currentModule) {
          // Re-load the detail view
          await openDetailInternal(moduleKey, pkVal, true);
        } else {
          await renderTableView(moduleKey);
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  );
};

// ============================================================
// BULK DELETE
// ============================================================
window.toggleSelectAll = function (moduleKey, checked) {
  const checkboxes = document.querySelectorAll('.row-checkbox');
  checkboxes.forEach(cb => {
    if (cb.closest('tr').style.display !== 'none') {
      cb.checked = checked;
      const val = String(cb.value);
      if (checked) selectedIds.add(val);
      else selectedIds.delete(val);
    }
  });
  updateBulkDeleteUI(moduleKey);
};

window.toggleRowSelection = function (moduleKey, pkVal, checked) {
  const val = String(pkVal);
  if (checked) selectedIds.add(val);
  else selectedIds.delete(val);

  // Update header checkbox state
  const selectAll = document.getElementById(`select-all-${moduleKey}`);
  if (selectAll) {
    const visibleCheckboxes = document.querySelectorAll('.row-checkbox');
    const allChecked = Array.from(visibleCheckboxes).every(cb => cb.checked);
    selectAll.checked = allChecked;
  }

  updateBulkDeleteUI(moduleKey);
};

function updateBulkDeleteUI(moduleKey) {
  const btn = document.getElementById(`btn-bulk-delete-${moduleKey}`);
  const countEl = document.getElementById(`selected-count-${moduleKey}`);
  if (btn && countEl) {
    const count = selectedIds.size;
    countEl.textContent = count;
    btn.style.display = count > 0 ? 'block' : 'none';
  }
}

window.showCustomConfirm = function (title, message, confirmText = 'Confirm', onConfirm = null) {
  return new Promise((resolve) => {
    let modal = document.getElementById('custom-confirm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'modal-overlay';
      modal.id = 'custom-confirm-modal';
      modal.innerHTML = `
        <div class="modal confirm-dialog" style="max-width:400px;">
          <button class="modal-close" id="custom-confirm-close-icon">✕</button>
          <div class="modal-content" style="text-align:center; padding: 20px;">
            <div class="material-symbols-rounded" style="font-size:43px; color: var(--accent); margin-bottom: 16px;">help</div>
            <div id="custom-confirm-title" class="confirm-title" style="margin-bottom:6px; font-weight:600; font-size:16px;"></div>
            <div id="custom-confirm-message" class="confirm-message" style="margin-bottom:24px; color:var(--text-secondary); font-size:13px; white-space:pre-wrap;"></div>
            <div class="modal-actions" style="justify-content: center;">
              <button class="btn btn-secondary" id="custom-confirm-cancel-btn">${t('form.cancel', 'Cancel')}</button>
              <button class="btn btn-primary" id="custom-confirm-btn" style="background:var(--accent-red);"></button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    document.getElementById('custom-confirm-title').textContent = title || 'Confirm';
    document.getElementById('custom-confirm-message').textContent = message;
    document.getElementById('custom-confirm-btn').textContent = confirmText || 'Confirm';

    const cleanUp = () => {
      closeModal('custom-confirm-modal');
    };

    document.getElementById('custom-confirm-btn').onclick = () => {
      cleanUp();
      if (onConfirm) onConfirm();
      resolve(true);
    };

    const handleCancel = () => {
      cleanUp();
      resolve(false);
    };

    document.getElementById('custom-confirm-cancel-btn').onclick = handleCancel;
    document.getElementById('custom-confirm-close-icon').onclick = handleCancel;

    openModal('custom-confirm-modal');
  });
};

window.deleteSelected = async function (moduleKey, ids) {
  const count = ids ? ids.length : selectedIds.size;
  if (count === 0) return;

  showCustomConfirm('Delete Records', `Are you sure you want to delete ${count} selected records? This action cannot be undone.`, 'Delete', async () => {
    const mod = MODULES[moduleKey];
    // Determine table name for bulk delete
    let tableName = moduleKey;
    if (mod.writeTable) tableName = mod.writeTable;
    else if (mod.endpoint.startsWith('/table/')) {
      tableName = mod.endpoint.split('/table/')[1].split('?')[0];
    }

    const bulkEndpoint = `/table/${tableName}/bulk-delete`;

    try {
      showToast(`Deleting ${count} records...`, 'info');
      await apiPost(bulkEndpoint, {
        ids: ids ? ids : Array.from(selectedIds),
        pk: mod.pk
      });
      showToast(`Successfully deleted ${count} records.`, 'success');
      if (!ids) {
        selectedIds.clear();
      } else {
        const selectAll = document.getElementById('bulk-select-all');
        if (selectAll) selectAll.checked = false;
      }
      await renderTableView(moduleKey);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
};

// ============================================================
// KEYBOARD SHORTCUTS
// ============================================================
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const openModals = Array.from(document.querySelectorAll('.modal-overlay.open'));
    if (openModals.length > 0) {
      const lastModal = openModals[openModals.length - 1];
      if (lastModal.id === 'discard-modal') {
        closeModal('discard-modal');
      } else if (lastModal.id === "form-modal") {
        const okBtn = document.getElementById("discard-ok-btn");
        okBtn.onclick = () => {
          closeModal("discard-modal");
          closeModal("form-modal");
        };
        openModal("discard-modal");
      } else {
        lastModal.classList.remove("open");
      }
    }
  }
});

// ============================================================
// AUTOMATIC REAL-TIME SYNC (OPTIMIZED WITH IDLE & TAB VISIBILITY)
// ============================================================
window.evtSource = null;
let isTabVisible = !document.hidden;
let isUserIdle = false;
let userIdleTimer = null;
let hasPendingRealtimeUpdate = false;
let realTimeDebounceTimer = null;

const IDLE_TIMEOUT_MS = 3 * 60 * 1000; // 3 minutes idle timeout

function markUserActive() {
  if (isUserIdle) {
    isUserIdle = false;
    console.log('[Sync] User active again');
    updateSyncStatus(typeof t === 'function' ? t('sync.connected', 'Live connected') : 'Live connected');
    if (hasPendingRealtimeUpdate) {
      triggerCatchUpRefresh();
    }
  }
  clearTimeout(userIdleTimer);
  userIdleTimer = setTimeout(() => {
    isUserIdle = true;
    console.log('[Sync] User idle due to inactivity (>3m)');
    updateSyncStatus(typeof t === 'function' ? t('sync.idle', 'Live paused (Idle)') : 'Live paused (Idle)', false, '#f59e0b');
  }, IDLE_TIMEOUT_MS);
}

// User activity listeners
['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(evt => {
  window.addEventListener(evt, markUserActive, { passive: true });
});

// Tab visibility listener
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    isTabVisible = false;
    console.log('[Sync] Tab hidden: pausing live UI updates');
    updateSyncStatus(typeof t === 'function' ? t('sync.tab_hidden', 'Live paused (Tab hidden)') : 'Live paused (Tab hidden)', false, '#9ca3af');
  } else {
    isTabVisible = true;
    console.log('[Sync] Tab visible again');
    markUserActive();
    if (hasPendingRealtimeUpdate) {
      triggerCatchUpRefresh();
    }
  }
});

function triggerCatchUpRefresh() {
  hasPendingRealtimeUpdate = false;
  console.log('[Sync] Executing catch-up refresh after idle/hidden...');
  if (currentView === 'table') {
    refreshTableData(currentModule, true).catch(() => { });
  } else if (currentView === 'detail' && currentRecord) {
    const actualModule = (['my_request', 'my_approval', 'my_task', 'my_team'].includes(currentModule)) ? 'request' : currentModule;
    const mod = MODULES[actualModule];
    const pkField = mod ? mod.pk : null;
    if (pkField && currentRecord[pkField]) {
      openDetailInternal(currentModule, currentRecord[pkField], true, true).catch(() => { });
    }
  } else if (currentView === 'dashboard') {
    const meta = DASHBOARD_META[currentModule];
    if (meta) {
      apiGet(`/my-views/${meta.apiPath}`).then(res => {
        dashboardData = res.data || [];
        applyDashboardFilters(currentModule);
      }).catch(() => { });
    }
  }
}

function startAutoSync() {
  if (window.evtSource) window.evtSource.close();
  const token = localStorage.getItem('crc_token');
  if (!token) return;

  window.evtSource = new EventSource('/api/stream?token=' + encodeURIComponent(token));

  window.evtSource.onopen = () => {
    markUserActive();
    updateSyncStatus(t('sync.connected', 'Live connected'));
  };

  window.evtSource.onerror = () => {
    updateSyncStatus(t('sync.offline', 'Live sync offline'), true);
    window.evtSource.close();
    setTimeout(startAutoSync, 5000);
  };

  window.evtSource.addEventListener('db_change', (e) => {
    try {
      const payload = JSON.parse(e.data);
      handleRealTimeUpdate(payload);
    } catch (err) {
      console.error(err);
    }
  });
}

function handleRealTimeUpdate(payload) {
  const { action, table, record, id } = payload;
  if (!record) return;

  // If Tab is hidden or User is idle: skip UI re-rendering and set pending flag
  if (!isTabVisible || isUserIdle) {
    hasPendingRealtimeUpdate = true;
    console.log('[Sync] Realtime change received while tab is hidden/idle. Queued for catch-up.');
    return;
  }

  // Gently notify user of update
  lastSyncTime = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const timeStr = `${pad(lastSyncTime.getHours())}:${pad(lastSyncTime.getMinutes())}:${pad(lastSyncTime.getSeconds())}`;
  updateSyncStatus(`${t('sync.synced_at', 'Live synced at')} ${timeStr}`);

  // Handle Comment Stream (Smooth UI Injection)
  if ((table === 'comment' || table === 'ticket_comment') && action === 'insert') {
    const parentId = record.ticket || record.request; // ID of the parent request/ticket

    // Resolve the actual module because currentModule might be a dashboard view (e.g. 'my_request')
    const actualModule = (['my_request', 'my_approval', 'my_task', 'my_team'].includes(currentModule)) ? 'request' : currentModule;
    const pkField = MODULES[actualModule] ? MODULES[actualModule].pk : null;

    if (currentView === 'detail' && currentRecord && pkField && String(currentRecord[pkField]) === String(parentId)) {
      loadChildTable(table, currentModule, parentId);
    }
  } else {
    // 1. Clear lookup caches if a setting table changes
    const tableToModule = {
      my_company: 'my_company',
      department: 'department',
      employee: 'employee',
      policy_and_program: 'policy',
      company: 'company',
      operation_program: 'operation_program',
      account: 'account',
      contact: 'contact'
    };
    const cacheKey = tableToModule[table] || table;
    const settingTables = ['employee', 'department', 'my_company', 'policy', 'company', 'operation_program', 'account', 'contact'];
    if (settingTables.includes(cacheKey)) {
      delete selectCache[cacheKey];
      if (cacheKey === 'account') {
        delete selectCache['account_currency'];
      }
      for (const k of Object.keys(selectCache)) {
        if (k.startsWith(`${cacheKey}_index_`)) {
          delete selectCache[k];
        }
      }
      // Silently prefetch in background to update lookups and refresh view
      prefetchLookups(currentModule).then(() => {
        if (currentView === 'table' && document.getElementById(`tbody-${currentModule}`)) {
          document.getElementById(`tbody-${currentModule}`).innerHTML = buildTableRows(currentModule, currentData);
        } else if (currentView === 'detail' && currentRecord) {
          if (!document.querySelector('.modal-overlay.open')) {
            const actualModule = (['my_request', 'my_approval', 'my_task', 'my_team'].includes(currentModule)) ? 'request' : currentModule;
            const mod = MODULES[actualModule];
            const pkField = mod ? mod.pk : null;
            if (pkField && currentRecord[pkField]) {
              const activeEl = document.activeElement;
              if (!(activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT' || activeEl.isContentEditable))) {
                openDetailInternal(currentModule, currentRecord[pkField], true, true);
              }
            }
          }
        }
      }).catch(err => console.warn('[Sync] Prefetch lookups failed:', err));
    }

    // Map current active module to its underlying database write table
    const targetTable = (MODULES[currentModule] && MODULES[currentModule].writeTable)
      ? MODULES[currentModule].writeTable
      : (['my_request', 'my_approval', 'my_task', 'my_team'].includes(currentModule) ? 'request' : currentModule);

    const actualModule = (['my_request', 'my_approval', 'my_task', 'my_team'].includes(currentModule)) ? 'request' : currentModule;
    const mod = MODULES[actualModule];
    const isChildTable = mod && mod.children && mod.children.includes(table);

    if (targetTable === table || (currentView === 'detail' && isChildTable)) {
      if (currentView === 'table' && targetTable === table) {
        // Debounce table refreshes when bulk updates occur rapidly
        if (!document.querySelector('.modal-overlay.open')) {
          if (realTimeDebounceTimer) clearTimeout(realTimeDebounceTimer);
          realTimeDebounceTimer = setTimeout(() => {
            refreshTableData(currentModule, true);
          }, 600);
        }
      } else if (currentView === 'detail' && currentRecord) {
        const pkField = mod ? mod.pk : null;
        let isMatch = false;
        if (targetTable === table) {
          isMatch = record && pkField && String(record[pkField]) === String(currentRecord[pkField]);
        } else if (isChildTable) {
          const parentRef = record.request || record.parent_id || record[actualModule];
          isMatch = parentRef && pkField && String(parentRef) === String(currentRecord[pkField]);
        }
        if (isMatch) {
          // Gently refresh detail view if user is not typing
          const activeEl = document.activeElement;
          if (!(activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT' || activeEl.isContentEditable))) {
            openDetailInternal(currentModule, currentRecord[pkField], true, true);
          }
        }
      } else if (currentView === 'dashboard' && targetTable === table) {
        // Silently refresh dashboard view to prevent losing filters or page position
        const meta = DASHBOARD_META[currentModule];
        if (meta) {
          apiGet(`/my-views/${meta.apiPath}`).then(res => {
            dashboardData = res.data || [];
            applyDashboardFilters(currentModule);
          }).catch(err => {
            console.error('[Sync] Failed to silently refresh dashboard:', err);
          });
        }
      }
    }
  }
}

function updateSyncStatus(text, isError = false, customColor = null) {
  const statusEl = document.getElementById('topbar-status');
  if (!statusEl) return;

  let dotColor = customColor;
  if (!dotColor) {
    if (text.includes('Syncing')) {
      dotColor = '#eab308';
    } else if (isError) {
      dotColor = 'var(--accent-red)';
    } else {
      dotColor = '#16a34a';
    }
  }

  statusEl.innerHTML = `
    <span style="display:inline-flex; align-items:center; justify-content:center; padding:2px;" title="${text}">
      <span class="sync-dot" style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${dotColor}; ${text.includes('Syncing') ? 'animation: pulse 1s infinite alternate;' : ''}; box-shadow: 0 0 4px ${dotColor};"></span>
    </span>
  `;
}

window.userPermissionsMap = {};
window.userDeniedColumns = {};
window.userActionPermissions = {};

window.isColumnAllowed = function (moduleKey, colKey) {
  if (authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN') return true;
  if (!window.userDeniedColumns) return true;
  const deniedList = window.userDeniedColumns[moduleKey];
  if (!deniedList) return true;
  return !deniedList.includes(colKey);
};

window.isActionAllowed = function (viewName, actionId) {
  let viewKey = viewName.toLowerCase();
  const actId = actionId.toLowerCase();

  if (viewKey === 'support') {
    if (actId === 'add' || actId === 'edit') return true;
    if (actId === 'delete') return false;
  }

  if (!window.userActionPermissions) return false;

  const actionRules = window.userActionPermissions[actId];
  if (!actionRules) {
    return false;
  }

  // Strict check for add, edit, delete: must have an explicit rule in database for this view
  if (['add', 'edit', 'delete'].includes(actId)) {
    if (actionRules[viewKey] !== undefined) {
      return actionRules[viewKey];
    }
    return false;
  }

  if (actionRules[viewKey] !== undefined) {
    return actionRules[viewKey];
  }

  if (actionRules['*'] !== undefined) {
    return actionRules['*'];
  }

  return false;
};

window.isActionAllowedWithContext = function (childKey, actionId, parentKey) {
  if (!window.userActionPermissions) return false;

  const actionRules = window.userActionPermissions[actionId.toLowerCase()];
  if (!actionRules) {
    return false;
  }

  // Check context-specific rule first (e.g. 'expense@request')
  if (parentKey) {
    let normalizedParentKey = parentKey.toLowerCase();
    if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(normalizedParentKey)) {
      normalizedParentKey = 'request';
    }
    const contextKey = `${childKey.toLowerCase()}@${normalizedParentKey}`;
    if (actionRules[contextKey] !== undefined) {
      return actionRules[contextKey];
    }
  }

  // Fall back to general child key rule (e.g. 'expense')
  const viewKey = childKey.toLowerCase();
  if (actionRules[viewKey] !== undefined) {
    return actionRules[viewKey];
  }

  if (actionRules['*'] !== undefined) {
    return actionRules['*'];
  }

  return false;
};

window.isChildTableActionAllowed = function (childKey, actionId, parentKey = currentModule) {
  let normalizedParentKey = parentKey;
  const hashModule = window.location.hash.replace('#', '').split('/')[0];

  // Block adding payment or invoice if the parent view is a request view and the request has contract element
  if (actionId === 'add' && (childKey === 'payment' || childKey === 'invoice')) {
    const parentModule = hashModule || normalizedParentKey || currentModule;
    if (['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(parentModule)) {
      let elementsVal = (typeof currentRecord !== 'undefined' && currentRecord) ? (currentRecord.elements || currentRecord.policy_elements) : null;
      if (!elementsVal && typeof currentRecord !== 'undefined' && currentRecord && currentRecord.request_type) {
        try {
          if (typeof selectCache !== 'undefined' && selectCache['policy']) {
            const policy = selectCache['policy'].find(p => String(p.policy_id) === String(currentRecord.request_type));
            if (policy) elementsVal = policy.elements;
          }
        } catch (e) { }
      }
      let activeElements = [];
      if (elementsVal) {
        if (Array.isArray(elementsVal)) {
          activeElements = elementsVal.map(s => String(s).replace(/^\[|\]$/g, '').trim().toUpperCase());
        } else if (typeof elementsVal === 'string') {
          activeElements = elementsVal.split(',').map(s => String(s).trim().replace(/^\[|\]$/g, '').toUpperCase()).filter(Boolean);
        }
      }
      if (activeElements.includes('CONTRACT')) {
        return false;
      }
    }
  }

  // Bypass general requestChildren 'add' restriction for contract parent
  if (actionId === 'add' && normalizedParentKey === 'contract' && (childKey === 'payment' || childKey === 'invoice')) {
    return isActionAllowedWithContext(childKey, actionId, normalizedParentKey);
  }

  // Auto allow adding child tables under my_company detail view
  if (actionId === 'add' && (hashModule === 'my_company' || normalizedParentKey === 'my_company' || currentModule === 'my_company')) {
    return true;
  }

  const noChildAddDetailViews = ['my_approval', 'my_request'];
  const isNoChildAddDetailView = noChildAddDetailViews.includes(hashModule)
    || noChildAddDetailViews.includes(normalizedParentKey)
    || noChildAddDetailViews.includes(currentModule);

  // These detail views never show child table add buttons, regardless of role (except target_table).
  if (actionId === 'add' && isNoChildAddDetailView && childKey !== 'target_table') {
    return false;
  }

  if (
    actionId === 'add' &&
    ['my_task', 'my_team'].includes(hashModule) &&
    currentRecord &&
    String(currentRecord.process_status || '').trim().toLowerCase() === 'completed'
  ) {
    return false;
  }

  if (authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN') {
    return isActionAllowedWithContext(childKey, actionId, normalizedParentKey);
  }

  const requestChildren = ['payment', 'invoice', 'mtr', 'service', 'asset', 'contract', 'target_table', 'assigned_task'];
  if (!requestChildren.includes(childKey)) {
    return isActionAllowedWithContext(childKey, actionId, normalizedParentKey);
  }

  // Restrict elements tables 'add' action:
  // - my_task: only the sr_owner of the request
  // - my_team: only the policy_lead of the request
  // - my_request and all other views: hidden
  if (actionId === 'add') {
    const hashModule = window.location.hash.replace('#', '').split('/')[0];
    const allowedAddViews = ['my_task', 'my_team', 'my_request', 'request'];
    if (!allowedAddViews.includes(hashModule)) {
      return false;
    }
    // For my_task: only sr_owner can add
    if (hashModule === 'my_task' && currentRecord) {
      const userEmpId = (authUser.employee_id || '').toLowerCase();

      const srOwnerArr = Array.isArray(currentRecord.sr_owner)
        ? currentRecord.sr_owner.map(s => s.toLowerCase())
        : (currentRecord.sr_owner ? [currentRecord.sr_owner.toLowerCase()] : []);
      if (!srOwnerArr.includes(userEmpId) && (authUser.role || '').toUpperCase() !== 'SUPER ADMIN') {
        return false;
      }
    }
    // For my_team: only policy_lead can add
    if (hashModule === 'my_team' && currentRecord) {
      const userEmpId = (authUser.employee_id || '').toLowerCase();
      const policyLead = (currentRecord.policy_lead || '').toLowerCase();
      if (userEmpId !== policyLead && (authUser.role || '').toUpperCase() !== 'SUPER ADMIN') {
        return false;
      }
    }
  }

  const isRequestParent = ['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(normalizedParentKey);
  if (isRequestParent && currentRecord && currentView === 'detail') {
    const processStatus = Number(currentRecord.process_status);
    const isProcessing = processStatus === 8 || String(currentRecord.process_status || '').toLowerCase() === 'processing';
    const isCompleted = processStatus === 9 || String(currentRecord.process_status || '').toLowerCase() === 'completed';

    const userEmpId = (authUser.employee_id || '').toLowerCase();

    const requester = (currentRecord.requester || '').toLowerCase();
    const creator = (currentRecord.sr_creater || '').toLowerCase();
    // sr_owner is now TEXT[] — normalize for comparison
    const srOwnerArr = Array.isArray(currentRecord.sr_owner)
      ? currentRecord.sr_owner.map(s => s.toLowerCase())
      : (currentRecord.sr_owner ? [currentRecord.sr_owner.toLowerCase()] : []);
    const policyLead = (currentRecord.policy_lead || '').toLowerCase();

    // Processing / Completed: SR Owner or Policy Lead can add/duplicate child records
    // Exception: assigned_task Add is only allowed in 'processing' status (not completed)
    const isProcessHandler = childKey === 'assigned_task'
      ? (isProcessing && (srOwnerArr.includes(userEmpId) || userEmpId === policyLead))
      : ((isProcessing || isCompleted) && (srOwnerArr.includes(userEmpId) || userEmpId === policyLead));

    // Draft / Pending Approval: allowed to configure target_table
    const isTargetTableConfigurePhase = childKey === 'target_table' &&
      (['draft', 'not started yet', 'pending approval', 'pending'].includes(processStatus)) &&
      (userEmpId === requester || userEmpId === creator || srOwnerArr.includes(userEmpId) || userEmpId === policyLead);

    if (isProcessHandler || isTargetTableConfigurePhase) {
      return isActionAllowedWithContext(childKey, actionId, normalizedParentKey);
    } else {
      return false;
    }
  }

  return isActionAllowedWithContext(childKey, actionId, normalizedParentKey);
};

async function applyCustomBranding() {
  const toggleEl = document.getElementById('sidebar-toggle');
  if (!toggleEl) return;

  const tenantInfo = window.cmsTenantInfo || {};
  const features = typeof tenantInfo.features === 'string' ? JSON.parse(tenantInfo.features) : tenantInfo.features || {};
  const customBranding = features.custom_branding || '❌';
  const isBrandingAllowed = customBranding !== '❌' && customBranding !== 'none' && customBranding !== 'Không';

  if (isBrandingAllowed) {
    try {
      const compRes = await apiGet('/my-company');
      const companies = compRes.data && Array.isArray(compRes.data) ? compRes.data : (Array.isArray(compRes) ? compRes : []);
      if (companies.length > 0 && companies[0].logo) {
        toggleEl.innerHTML = `<img src="${companies[0].logo}" style="max-height: 28px; width: auto; object-fit: contain; border-radius: 4px; background: #fff; padding: 2px;" />`;
        return;
      }
    } catch (e) {
      console.warn('Failed to load company logo for custom branding:', e);
    }
  }

  // Fallback to default TeraX logo
  toggleEl.innerHTML = `
    <img class="sidebar-logo-full" src="/assets/terax-logo-light.png" alt="TeraX" style="height: 24px; max-width: 140px; object-fit: contain; transition: opacity 0.2s ease;" />
    <img class="sidebar-logo-collapsed" src="/assets/terax-icon-light.png" alt="X" style="height: 24px; width: 24px; object-fit: contain; display: none;" />
  `;
}

async function applyMenuPermissions() {
  if (!localStorage.getItem('crc_token')) return;
  try {
    const permissionsMap = await apiGet('/permissions/my-slices');
    window.userPermissionsMap = permissionsMap;

    // Fetch and store subscription info locally
    try {
      const tenantInfoRes = await apiGet('/table/cms_tenant_info');
      const tenantData = tenantInfoRes.data && Array.isArray(tenantInfoRes.data) ? tenantInfoRes.data : (Array.isArray(tenantInfoRes) ? tenantInfoRes : []);
      if (tenantData.length > 0) {
        window.cmsTenantInfo = tenantData[0];
        // Apply custom company logo if branding is supported
        await applyCustomBranding();
      }
    } catch (e) {
      console.warn('Failed to load cms_tenant_info on startup:', e);
    }

    try {
      const deniedColumns = await apiGet('/permissions/my-columns');
      window.userDeniedColumns = deniedColumns || {};
    } catch (colErr) {
      console.error('Error fetching column permissions:', colErr);
    }

    try {
      const actionPermissions = await apiGet('/permissions/my-action-permissions');
      window.userActionPermissions = actionPermissions || {};
    } catch (actErr) {
      console.error('Error fetching action permissions:', actErr);
      window.userActionPermissions = {};
    }

    document.querySelectorAll('.nav-item').forEach(el => {
      const moduleKey = el.getAttribute('data-module');
      if (moduleKey) {
        if (permissionsMap[moduleKey] === false) {
          el.style.display = 'none';
        } else {
          el.style.display = '';
        }
      }
    });

    // Also hide entire sidebar-sections if they are empty
    document.querySelectorAll('.sidebar-section').forEach(section => {
      const links = Array.from(section.querySelectorAll('.nav-item'));
      if (links.length > 0) {
        const visibleItems = links.filter(el => el.style.display !== 'none');
        if (visibleItems.length === 0) {
          section.style.display = 'none';
        } else {
          section.style.display = '';
        }
      }
    });

    // Check Settings submenu visibility dynamically
    const settingsSub = document.getElementById('settings-submenu');
    const settingsParent = document.getElementById('nav-settings');
    if (settingsSub && settingsParent) {
      const subLinks = Array.from(settingsSub.querySelectorAll('.nav-item'));
      const visibleSubLinks = subLinks.filter(el => el.style.display !== 'none');
      if (visibleSubLinks.length === 0) {
        settingsParent.style.display = 'none';
        settingsSub.style.display = 'none';
      } else {
        settingsParent.style.display = '';
      }
    }
  } catch (err) {
    console.error('Error applying menu permissions:', err);
  }
}

function adjustSidebarForHelpdesk() {
  if (!window.isHelpdesk) return;
  const toHide = [
    'nav-my_request', 'nav-my_approval', 'nav-my_task', 'nav-my_team',
    'nav-my_company', 'nav-department',
    'nav-payment', 'nav-invoice', 'nav-account',
    'nav-service', 'nav-asset', 'nav-request_activity_log'
  ];
  toHide.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  const supportEl = document.querySelector('#nav-support span[data-i18n="nav.support"]');
  if (supportEl) {
    supportEl.textContent = typeof i18next !== 'undefined' ? i18next.t('nav.support', 'Support') : 'Support';
  }
  document.querySelectorAll('.sidebar-section').forEach(sec => {
    const visibleLinks = Array.from(sec.querySelectorAll('a.nav-item')).filter(a => a.style.display !== 'none');
    if (visibleLinks.length === 0) {
      sec.style.display = 'none';
    }
  });
}

// ============================================================
// INIT
// ============================================================
window.addEventListener('DOMContentLoaded', async () => {
  // Load i18n locale
  await loadLocale(currentLang);

  // Fetch Setup Status (with 6s timeout so slow DB doesn't block the whole app)
  if (localStorage.getItem('crc_token')) {
    try {
      const setupStatus = await Promise.race([
        apiGet('/system-setup/status'),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Setup status timeout')), 6000))
      ]);
      window.setupCompleted = setupStatus.setupCompleted;
      window.setupTableCounts = setupStatus.tableCounts;
      window.isHelpdesk = setupStatus.isHelpdesk || false;
      if (window.setupCompleted === false) {
        document.body.classList.add('setup-active');
        const navSetup = document.getElementById('nav-setup');
        if (navSetup) navSetup.style.display = 'flex';
      }
    } catch (err) {
      console.error('Error fetching setup status:', err);
      window.setupCompleted = true; // default on error
    }
  }

  // Apply menu permissions (with 6s timeout — permissions load in background if slow)
  await Promise.race([
    applyMenuPermissions(),
    new Promise(resolve => setTimeout(resolve, 6000))
  ]);

  // Adjust sidebar layout for helpdesk app
  adjustSidebarForHelpdesk();

  // Show the sidebar nav once adjusted
  const sidebarNav = document.querySelector('.sidebar-nav');
  if (sidebarNav) {
    sidebarNav.style.opacity = '1';
  }

  // Set Greeting
  const wrapperEl = document.getElementById('topbar-greeting-wrapper');
  const timeEl = document.getElementById('topbar-greeting-time');
  const nameEl = document.getElementById('topbar-greeting-name');
  if (wrapperEl && authUser) {
    const hour = new Date().getHours();
    let greeting = 'Good evening,';
    if (hour < 12) greeting = 'Good morning,';
    else if (hour < 18) greeting = 'Good afternoon,';
    const name = authUser.full_name || authUser.email || 'User';

    if (timeEl) timeEl.textContent = greeting;
    if (nameEl) nameEl.textContent = name;
    wrapperEl.title = `${greeting} ${name}`;
  }

  // Render language selector in sidebar
  const langContainer = document.getElementById('sidebar-lang-container');
  if (langContainer) langContainer.innerHTML = buildLangSelectorHTML('sidebar-lang-selector', 'width:100%;');

  // Update static texts with i18n
  updateStaticTexts();

  // Remove loading spinner
  const loader = document.getElementById('global-loading');
  if (loader) loader.remove();

  // Hash routing
  window.addEventListener('hashchange', handleHashChange);

  // Initial route - sometimes browsers need a tiny tick to parse hash correctly after redirects
  setTimeout(handleHashChange, 50);

  // Background prefetch for instant lookups
  setTimeout(() => {
    ['employee', 'request', 'my_company', 'department', 'policy', 'company', 'finance', 'asset', 'service', 'my_location'].forEach(k => getSelectOptions(k).catch(() => { }));
  }, 1500);

  // Start background auto-refresh
  startAutoSync();
});

// ============================================================
// IMPORT / EXPORT CSV 
// ============================================================

// Lazy-load SheetJS only when user actually exports/imports
// (Prevents CDN from blocking initial page load)
async function ensureXLSX() {
  if (window.XLSX) return;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Failed to load SheetJS. Check your internet connection.'));
    document.head.appendChild(script);
  });
}

window.exportToCSV = async function (moduleKey) {
  if (!currentData || currentData.length === 0) {
    showToast('No data available to export.', 'warning');
    return;
  }

  try {
    await ensureXLSX();
  } catch (e) {
    showToast(e.message, 'error');
    return;
  }

  // Create a new sheet from data 
  const worksheet = XLSX.utils.json_to_sheet(currentData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, MODULES[moduleKey].label.substring(0, 30));

  // Generate download
  XLSX.writeFile(workbook, `${moduleKey}_export_${new Date().getTime()}.xlsx`);
  showToast(`Exported ${currentData.length} records successfully.`, 'success');
};

window.importFromCSV = async function (event, moduleKey) {
  const file = event.target.files[0];
  if (!file) return;

  const mod = MODULES[moduleKey];
  showToast('Parsing file...', 'info');

  try {
    await ensureXLSX();
  } catch (e) {
    showToast(e.message, 'error');
    event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

      // Convert to JSON
      let jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (jsonData.length === 0) {
        showToast('The uploaded file is empty.', 'warning');
        return;
      }

      // Send to backend /bulk endpoint
      showToast(`Importing ${jsonData.length} records...`, 'info');

      // Always route bulk uploads to the dynamic CRUD router for all tables
      const bulkEndpoint = `/table/${moduleKey}/bulk`;

      const res = await apiPost(bulkEndpoint, jsonData);
      showToast(res.message || 'Import successful!', 'success');

      // Reload Table
      await renderTableView(moduleKey);
    } catch (err) {
      showToast(`Import Failed: ${err.message}`, 'error');
    } finally {
      // Reset file input
      event.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
};
function updateProcessDescriptionDetails(policy) {
  const textEl = document.getElementById('process-description-text');
  const attachmentsEl = document.getElementById('process-description-attachments');
  const hiddenInput = document.getElementById('f-process_type_description');

  if (!textEl || !attachmentsEl) return;

  if (!policy) {
    textEl.textContent = 'No description available.';
    attachmentsEl.innerHTML = '';
    attachmentsEl.style.display = 'none';
    if (hiddenInput) hiddenInput.value = '';
    return;
  }

  // Update text
  textEl.textContent = policy.description || 'No description available.';
  if (hiddenInput) hiddenInput.value = policy.description || '';

  // Update links & files
  let attachmentsHTML = '';
  if (policy.procedure_link && policy.procedure_link.trim()) {
    attachmentsHTML += `
      <a href="${escapeHTML(policy.procedure_link.trim())}" target="_blank" style="display: inline-flex; align-items: center; gap: 6px; color: #0284C7; font-weight: 500; text-decoration: none; font-size: 12px;">
        <span class="material-symbols-rounded" style="font-size: 16px;">link</span>
        <span>${escapeHTML(policy.procedure_link.trim())}</span>
      </a>
    `;
  }
  if (policy.procedure_file && policy.procedure_file.trim()) {
    const fileVal = policy.procedure_file.trim();
    const fileName = fileVal.split('/').pop() || 'Procedure File';
    attachmentsHTML += `
      <a href="${escapeHTML(fileVal)}" target="_blank" style="display: inline-flex; align-items: center; gap: 6px; color: #0284C7; font-weight: 500; text-decoration: none; font-size: 12px;">
        <span class="material-symbols-rounded" style="font-size: 16px;">description</span>
        <span>File: ${escapeHTML(fileName)}</span>
      </a>
    `;
  }

  if (attachmentsHTML) {
    attachmentsEl.innerHTML = attachmentsHTML;
    attachmentsEl.style.display = 'flex';
  } else {
    attachmentsEl.innerHTML = '';
    attachmentsEl.style.display = 'none';
  }
}

function updateApprovalLevelVisibility(policy) {
  const approvalLevelField = document.getElementById('f-approval_level');
  if (!approvalLevelField) return;
  const container = approvalLevelField.closest('.form-field');
  if (!container) return;

  if (!policy) {
    container.style.setProperty('display', 'none', 'important');
    return;
  }

  // 1. Get standard approval level as a number
  let processTierLevel = 0;
  const pLevel = policy.approval_level || '';
  if (pLevel) {
    const lvlStr = pLevel.toLowerCase();
    if (lvlStr.includes('tier 3')) {
      processTierLevel = 3;
    } else if (lvlStr.includes('tier 2')) {
      processTierLevel = 2;
    } else if (lvlStr.includes('tier 1')) {
      processTierLevel = 1;
    } else if (lvlStr.includes('tier 0')) {
      processTierLevel = 0;
    }
  }

  // 2. Count total configured approver columns
  let totalConfiguredTiers = 0;
  if (policy.tier3_approval && policy.tier3_approval.trim()) {
    totalConfiguredTiers = 3;
  } else if (policy.tier2_approval && policy.tier2_approval.trim()) {
    totalConfiguredTiers = 2;
  } else if (policy.tier1_approval && policy.tier1_approval.trim()) {
    totalConfiguredTiers = 1;
  }

  // 3. Evaluate visibility condition
  let showNonStandard = false;
  if (pLevel && !pLevel.toLowerCase().includes('tier 0') && processTierLevel < totalConfiguredTiers) {
    showNonStandard = true;
  }

  if (showNonStandard) {
    container.style.removeProperty('display');
  } else {
    container.style.setProperty('display', 'none', 'important');
    approvalLevelField.value = 'Standard';
  }
}

async function initProcessDescriptionAndVisibility() {
  const typeEl = document.getElementById('f-ticket_type') || document.getElementById('f-request_type');
  const policyId = typeEl ? typeEl.value : null;
  if (!policyId) {
    updateProcessDescriptionDetails(null);
    updateApprovalLevelVisibility(null);
    const assignTabBtn = document.getElementById('wizard-tab-assign');
    if (assignTabBtn) assignTabBtn.style.display = 'none';
    return;
  }
  try {
    const policies = await getSelectOptions('policy');
    const policy = policies.find(p => String(p.policy_id) === String(policyId));
    if (policy) {
      updateProcessDescriptionDetails(policy);
      updateApprovalLevelVisibility(policy);
      const rawElements = policy ? (policy.elements || policy.element || '') : '';
      const elementsStr = Array.isArray(rawElements) ? rawElements.join(' ').toLowerCase() : String(rawElements).toLowerCase();
      const hasAssignTask = elementsStr.includes('assign_task') || elementsStr.includes('assign task');
      const assignTabBtn = document.getElementById('wizard-tab-assign');
      if (assignTabBtn) {
        assignTabBtn.style.display = hasAssignTask ? 'inline-block' : 'none';
        if (hasAssignTask && typeof window.initEmbeddedAssignTask === 'function') {
          window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
        }
      }
    } else {
      updateProcessDescriptionDetails(null);
      updateApprovalLevelVisibility(null);
      const assignTabBtn = document.getElementById('wizard-tab-assign');
      if (assignTabBtn) assignTabBtn.style.display = 'none';
    }
  } catch (err) {
    console.warn('Error during initProcessDescriptionAndVisibility:', err);
  }
}

window.handleRequestTypeChange = async function (sourceField) {
  const typeEl = document.getElementById('f-ticket_type') || document.getElementById('f-request_type');
  const policyId = typeEl ? typeEl.value : null;
  if (!policyId) {
    updateProcessDescriptionDetails(null);
    updateApprovalLevelVisibility(null);
    return;
  }

  try {
    const isTicketType = !!document.getElementById('f-ticket_type');
    const optionSource = (isTicketType && typeof MODULES !== 'undefined' && MODULES['helpdesk_policy']) ? 'helpdesk_policy' : 'policy';
    const policies = await getSelectOptions(optionSource);
    const policy = policies.find(p => String(p.policy_id) === String(policyId));
    if (!policy) {
      updateProcessDescriptionDetails(null);
      updateApprovalLevelVisibility(null);
      return;
    }

    // 1. Generate SR ID/Ticket ID if empty (New record)
    const idInput = document.getElementById('f-ticket_id') || document.getElementById('f-sr_id');
    if (idInput && !idInput.value) {
      const now = new Date();
      const dateStr = now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
      const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
      idInput.value = (isTicketType ? 'TK-' : 'SR-') + dateStr + '-' + randomStr;
    }

    // 2. Map standard fields (only if type changed)
    if (sourceField === 'request_type' || sourceField === 'ticket_type') {
      const fieldsToMap = {
        'f-policy_lead': policy.policy_lead || '',
        'f-sr_owner': policy.sr_owner || '',
        'f-sr_coordinator': policy.sr_coordinator || policy.sr_owner || '',
        'f-approval_level': policy.approval_level || '',
        'f-tier_1_status': 'Not started yet',
        'f-tier_2_status': 'Not started yet',
        'f-tier_3_status': 'Not started yet',
        'f-process_status': 'Not started yet',
        'f-process_type_description': policy.description || '',
      };

      const srStatusInput = document.getElementById('f-sr_status');
      if (srStatusInput && (!srStatusInput.value || srStatusInput.value === 'Draft')) {
        srStatusInput.value = 'Draft';
      }

      for (const [id, val] of Object.entries(fieldsToMap)) {
        const input = document.getElementById(id);
        if (input) input.value = val;
      }

                  // Update visible details
      updateProcessDescriptionDetails(policy);
      updateApprovalLevelVisibility(policy);

      const rawElements = policy ? (policy.elements || policy.element || '') : '';
      const elementsStr = Array.isArray(rawElements) ? rawElements.join(' ').toLowerCase() : String(rawElements).toLowerCase();
      const hasAssignTask = elementsStr.includes('assign_task') || elementsStr.includes('assign task');
      const assignTabBtn = document.getElementById('wizard-tab-assign');
      if (assignTabBtn) {
        assignTabBtn.style.display = hasAssignTask ? 'inline-block' : 'none';
        if (hasAssignTask && typeof window.initEmbeddedAssignTask === 'function') {
          window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
        }
      }
    }

    // 3. Resolve Approvers (Tier 1, 2, 3)
    let requesterEmail = document.getElementById('f-requester')?.value;
    if (!requesterEmail && authUser.email) requesterEmail = authUser.email;

    // Resolve requester's company entity - Disabled to keep REQUESTER and MY COMPANY independent
    /*
    const companyInput = document.getElementById('f-company_id');
    if (companyInput && requesterEmail && (sourceField === 'requester' || !companyInput.value)) {
      try {
        const emp = await apiGet(`/table/employee/${requesterEmail}?pk=email`);
        if (emp && emp.company_id) {
          const companies = await getSelectOptions('my_company');
          const comp = companies.find(c => String(c.my_company_id) === String(emp.company_id));
          companyInput.value = comp ? comp.company_shortname : '';
        } else {
          companyInput.value = '';
        }
        companyInput.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (err) {
        console.warn('Could not resolve company for requester:', err);
      }
    }
    */

    const resolveApprover = async (policyVal, targetFieldId) => {
      const targetEl = document.getElementById(targetFieldId);
      if (!targetEl) return;

      if (policyVal && policyVal.toLowerCase() === 'direct manager' && requesterEmail) {
        try {
          const emp = await apiGet(`/table/employee/${requesterEmail}?pk=email`);
          if (emp && emp.direct_manager) {
            targetEl.value = emp.direct_manager;
          } else {
            targetEl.value = '';
          }
        } catch (err) {
          console.warn(`Could not resolve manager for ${targetFieldId}:`, err);
          targetEl.value = '';
        }
      } else {
        targetEl.value = policyVal || '';
      }
    };

    await resolveApprover(policy.tier1_approval, 'f-tier_1_approval');
    await resolveApprover(policy.tier2_approval, 'f-tier_2_approval');
    await resolveApprover(policy.tier3_approval, 'f-tier_3_approval');

  } catch (err) {
    console.error('Error auto-filling request form:', err);
  }
};



window.handleInvoiceValueChange = function () {
  const valBeforeVatEl = document.getElementById('f-value_before_vat');
  const vatValueEl = document.getElementById('f-vat_value');
  const exchangeRateEl = document.getElementById('f-exchange_rate');
  const currencyEl = document.getElementById('f-currency');

  if (currencyEl && currencyEl.value === 'VND' && exchangeRateEl && !exchangeRateEl.value) {
    exchangeRateEl.value = '1';
  }

  const valueBeforeVat = parseFloat(String(valBeforeVatEl ? valBeforeVatEl.value : 0).replace(/,/g, '')) || 0;
  const vatValue = parseFloat(String(vatValueEl ? vatValueEl.value : 0).replace(/,/g, '')) || 0;
  const exchangeRate = parseFloat(String(exchangeRateEl ? exchangeRateEl.value : 1).replace(/,/g, '')) || 1;

  const valueInVnd = Math.round(valueBeforeVat * exchangeRate);
  const vatValueInVnd = Math.round(vatValue * exchangeRate);
  const totalValue = valueBeforeVat + vatValue;
  const totalValueInVnd = Math.round(totalValue * exchangeRate);

  const valueInVndEl = document.getElementById('f-value_in_vnd');
  const vatValueInVndEl = document.getElementById('f-vat_value_in_vnd');
  const totalValueEl = document.getElementById('f-total_value');
  const totalValueInVndEl = document.getElementById('f-total_value_in_vnd');

  if (valueInVndEl) valueInVndEl.value = formatNumber(valueInVnd);
  if (vatValueInVndEl) vatValueInVndEl.value = formatNumber(vatValueInVnd);
  if (totalValueEl) totalValueEl.value = formatNumber(totalValue);
  if (totalValueInVndEl) totalValueInVndEl.value = formatNumber(totalValueInVnd);
};

window.handlePaymentTypeChange = function () {
  const typeEl = document.getElementById('f-payment_type');
  const labelEl = document.querySelector('label[for="f-counter_party"]');
  if (typeEl && labelEl) {
    const val = (typeEl.value || '').toLowerCase();
    let text = 'Counter Party';
    let key = 'col.counter_party';
    if (val === 'incoming') {
      text = 'Payment From';
      key = 'col.payment_from';
    } else {
      text = 'Payment To';
      key = 'col.payment_to';
    }
    const uppercaseLabel = (typeof t === 'function' ? t(key, text) : text).toUpperCase();
    const fieldCfg = MODULES['payment'].fields.find(f => f.key === 'counter_party');
    const isRequiredField = fieldCfg && fieldCfg.required;
    const requiredIndicator = isRequiredField ? ' <span class="required-asterisk" style="color: #EF4444; font-weight: bold;">*</span>' : '';
    labelEl.innerHTML = `${uppercaseLabel}${requiredIndicator}`;
  }
};

window.handlePaymentValueChange = function () {
  const valueEl = document.getElementById('f-value');
  const vatEl = document.getElementById('f-vat');
  const exchangeRateEl = document.getElementById('f-exchange_rate');
  const currencyEl = document.getElementById('f-currency');

  if (currencyEl && currencyEl.value === 'VND' && exchangeRateEl && !exchangeRateEl.value) {
    exchangeRateEl.value = '1';
  }

  const value = parseFloat(String(valueEl ? valueEl.value : 0).replace(/,/g, '')) || 0;
  const vat = parseFloat(String(vatEl ? vatEl.value : 0).replace(/,/g, '')) || 0;
  const exchangeRate = parseFloat(String(exchangeRateEl ? exchangeRateEl.value : 1).replace(/,/g, '')) || 1;

  const totalValue = value + vat;
  const valueInVnd = Math.round(totalValue * exchangeRate);

  const totalValueEl = document.getElementById('f-total_value');
  const valueInVndEl = document.getElementById('f-value_in_vnd');

  if (totalValueEl) totalValueEl.value = formatNumber(totalValue);
  if (valueInVndEl) valueInVndEl.value = formatNumber(valueInVnd);
};

window.handleAssetValueChange = function () {
  const costEl = document.getElementById('f-purchase_cost');
  const exchangeRateEl = document.getElementById('f-exchange_rate');
  const currencyEl = document.getElementById('f-currency');

  if (currencyEl && currencyEl.value === 'VND' && exchangeRateEl && !exchangeRateEl.value) {
    exchangeRateEl.value = '1';
  }

  const cost = parseFloat(String(costEl ? costEl.value : 0).replace(/,/g, '')) || 0;
  const exchangeRate = parseFloat(String(exchangeRateEl ? exchangeRateEl.value : 1).replace(/,/g, '')) || 1;

  const valueInBase = Math.round(cost * exchangeRate);

  const valueInBaseEl = document.getElementById('f-value_in_base_currency');
  if (valueInBaseEl) valueInBaseEl.value = formatNumber(valueInBase);

  // Cập nhật label hiển thị đúng base currency
  updateAssetBaseCurrencyLabel();
};

// Cập nhật label của field "value_in_base_currency" theo base currency thực tế của request/company
async function updateAssetBaseCurrencyLabel() {
  const labelEl = document.querySelector('label[for="f-value_in_base_currency"]');
  if (!labelEl) return;

  // Đảm bảo cache my_company đã có dữ liệu
  if (!selectCache['my_company']) {
    try { await getSelectOptions('my_company'); } catch (e) { /* ignore */ }
  }

  let baseCurrency = null;

  // Ưu tiên 1: Lấy từ request đang chọn
  const reqEl = document.getElementById('f-request');
  if (reqEl && reqEl.value && selectCache['request'] && selectCache['my_company']) {
    const req = selectCache['request'].find(r => String(r.request_id) === String(reqEl.value));
    if (req && req.company_id) {
      const comp = selectCache['my_company'].find(c =>
        c.company_shortname === req.company_id ||
        String(c.my_company_id) === String(req.company_id)
      );
      if (comp && comp.base_currency) baseCurrency = comp.base_currency;
    }
  }

  // Ưu tiên 2: Lấy từ company của user đang đăng nhập
  if (!baseCurrency && authUser && authUser.company_id && selectCache['my_company']) {
    const comp = selectCache['my_company'].find(c => String(c.my_company_id) === String(authUser.company_id));
    if (comp && comp.base_currency) baseCurrency = comp.base_currency;
  }

  // Ưu tiên 3: Lấy từ company đầu tiên trong cache
  if (!baseCurrency && selectCache['my_company'] && selectCache['my_company'].length > 0) {
    baseCurrency = selectCache['my_company'][0].base_currency || null;
  }

  const labelText = baseCurrency ? `VALUE IN ${baseCurrency}` : 'VALUE IN BASE CURRENCY';

  // Chỉ cập nhật text node đầu tiên để giữ nguyên child elements (như required asterisk)
  const firstChild = labelEl.firstChild;
  if (firstChild && firstChild.nodeType === Node.TEXT_NODE) {
    firstChild.textContent = labelText;
  } else {
    // Không có text node — insert trước các child elements
    labelEl.insertBefore(document.createTextNode(labelText), labelEl.firstChild);
  }
}

window.openCustomSelectAddDropdown = function (fieldKey) {
  const input = document.getElementById(`f-${fieldKey}`);
  const dropdown = document.getElementById(`dropdown-${fieldKey}`);
  if (!input || !dropdown) return;

  document.querySelectorAll('.custom-select-add-dropdown').forEach(d => {
    if (d.id !== `dropdown-${fieldKey}`) d.style.display = 'none';
  });

  dropdown.style.display = 'block';

  const currentVal = input.value.trim().toLowerCase();

  // Show all options when opening the dropdown initially and highlight the selected one
  const items = dropdown.querySelectorAll('.custom-select-add-item:not(.add-new-item)');
  items.forEach(item => {
    item.style.display = 'block';
    const itemText = item.textContent.trim().toLowerCase();
    if (currentVal && itemText === currentVal) {
      item.style.background = '#E2E8F0';
      item.style.fontWeight = '600';
    } else {
      item.style.background = 'transparent';
      item.style.fontWeight = 'normal';
    }
  });

  // Hide "+ Add new data" option initially
  const addNew = document.getElementById(`add-new-${fieldKey}`);
  if (addNew) addNew.style.display = 'none';
};

window.filterCustomSelectAddDropdown = function (fieldKey) {
  const input = document.getElementById(`f-${fieldKey}`);
  const dropdown = document.getElementById(`dropdown-${fieldKey}`);
  const addNew = document.getElementById(`add-new-${fieldKey}`);
  if (!input || !dropdown || !addNew) return;

  const q = input.value.trim().toLowerCase();
  const items = dropdown.querySelectorAll('.custom-select-add-item:not(.add-new-item)');

  let exactMatch = false;
  let visibleCount = 0;

  items.forEach(item => {
    const text = item.textContent.trim();
    const textLower = text.toLowerCase();
    if (textLower === q) {
      exactMatch = true;
    }
    if (textLower.includes(q)) {
      item.style.display = 'block';
      visibleCount++;
    } else {
      item.style.display = 'none';
    }
  });

  if (input.value.trim() !== '' && !exactMatch) {
    addNew.style.display = 'block';
    const span = addNew.querySelector('.new-val-span');
    if (span) span.textContent = input.value.trim();
  } else {
    addNew.style.display = 'none';
  }
};

window.selectCustomSelectAddValue = function (fieldKey, value) {
  const input = document.getElementById(`f-${fieldKey}`);
  const dropdown = document.getElementById(`dropdown-${fieldKey}`);
  if (!input || !dropdown) return;

  input.value = value;
  dropdown.style.display = 'none';

  triggerCustomSelectAddChange(input);
};

window.addNewCustomSelectAddValue = function (fieldKey) {
  const input = document.getElementById(`f-${fieldKey}`);
  const dropdown = document.getElementById(`dropdown-${fieldKey}`);
  const addNew = document.getElementById(`add-new-${fieldKey}`);
  if (!input || !dropdown || !addNew) return;

  const newVal = input.value.trim();
  if (newVal === '') return;

  let exists = false;
  const items = dropdown.querySelectorAll('.custom-select-add-item:not(.add-new-item)');
  items.forEach(item => {
    if (item.textContent.trim().toLowerCase() === newVal.toLowerCase()) {
      exists = true;
      input.value = item.textContent.trim();
    }
  });

  if (!exists) {
    const newItem = document.createElement('div');
    newItem.className = 'custom-select-add-item';
    newItem.style.cssText = "padding: 8px 12px; cursor: pointer; font-size: 13px; color: #1E293B; transition: background 0.15s ease;";
    newItem.textContent = newVal;
    newItem.onmouseover = function () { this.style.background = '#F1F5F9'; };
    newItem.onmouseout = function () {
      const inp = document.getElementById(`f-${fieldKey}`);
      const selected = (inp && inp.value.trim().toLowerCase() === this.textContent.trim().toLowerCase());
      this.style.background = selected ? '#E2E8F0' : 'transparent';
    };
    newItem.onmousedown = function () {
      selectCustomSelectAddValue(fieldKey, newVal);
    };

    dropdown.insertBefore(newItem, addNew);
    input.value = newVal;
  }

  dropdown.style.display = 'none';
  triggerCustomSelectAddChange(input);
};

window.handleCustomSelectAddKeydown = function (event, fieldKey) {
  const dropdown = document.getElementById(`dropdown-${fieldKey}`);
  if (!dropdown) return;

  if (event.key === 'Escape') {
    dropdown.style.display = 'none';
  } else if (event.key === 'Enter') {
    const addNew = document.getElementById(`add-new-${fieldKey}`);
    if (addNew && addNew.style.display === 'block') {
      event.preventDefault();
      window.addNewCustomSelectAddValue(fieldKey);
    }
  }
};

function triggerCustomSelectAddChange(input) {
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));

  const customOnChange = input.getAttribute('data-onchange');
  if (customOnChange) {
    try {
      const fn = new Function(customOnChange);
      fn.call(input);
    } catch (e) {
      console.error('Error running custom onchange handler:', e);
    }
  }
  const customOnInput = input.getAttribute('data-oninput');
  if (customOnInput) {
    try {
      const fn = new Function(customOnInput);
      fn.call(input);
    } catch (e) {
      console.error('Error running custom oninput handler:', e);
    }
  }
}

// Close dropdown when clicking outside
document.addEventListener('mousedown', function (event) {
  if (!event.target.closest('.custom-select-add-container')) {
    document.querySelectorAll('.custom-select-add-dropdown').forEach(d => {
      d.style.display = 'none';
    });
  }
});

// Handler khi user chọn Request trong form Asset
window.handleAssetRequestChange = function () {
  updateAssetBaseCurrencyLabel();
  // Cũng trigger lại asset type change để cập nhật company prefix trong asset code
  handleAssetTypeChange();
};

window.handleAssetTypeChange = function () {
  const codeEl = document.getElementById('f-office_asset_id');
  const typeEl = document.getElementById('f-type');

  // Chỉ sinh lại nếu field trống HOẶC là ID đã được auto-generate trước đó
  const isEmpty = !codeEl.value || codeEl.value.trim() === '';
  const isAutoGenerated = codeEl && codeEl.dataset.autogenerated === 'true';

  if (codeEl && (isEmpty || isAutoGenerated) && typeEl && typeEl.value) {
    let companyPrefix = 'CO';
    if (authUser && authUser.company_id && selectCache['my_company']) {
      const comp = selectCache['my_company'].find(c => String(c.my_company_id) === String(authUser.company_id));
      if (comp && comp.company_shortname) {
        companyPrefix = getCompanyAbbreviation(comp.company_shortname);
      }
    }

    const reqEl = document.getElementById('f-request');
    if (reqEl && reqEl.value && selectCache['request']) {
      const req = selectCache['request'].find(r => r.request_id === reqEl.value);
      if (req && req.company_id) {
        companyPrefix = getCompanyAbbreviation(req.company_id);
      }
    }

    let typePrefix = 'OTH';
    const val = typeEl.value.toLowerCase();
    if (val.includes('accessories')) {
      typePrefix = 'ACC';
    } else if (val.includes('nội thất') || val.includes('furniture')) {
      typePrefix = 'FUR';
    } else if (val.includes('electronics')) {
      typePrefix = 'ELE';
    }

    const vnDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
    const dd = String(vnDate.getDate()).padStart(2, '0');
    const mm = String(vnDate.getMonth() + 1).padStart(2, '0');
    const yy = String(vnDate.getFullYear()).slice(-2);
    const dateStr = `${dd}${mm}${yy}`;

    const rand = Math.floor(1000 + Math.random() * 9000);
    codeEl.value = `${companyPrefix}-${typePrefix}-${dateStr}-${rand}`;
    // Đánh dấu là auto-generated để lần đổi type tiếp theo vẫn cập nhật
    codeEl.dataset.autogenerated = 'true';
    // Khi user tự sửa field thì bỏ flag auto-generated
    codeEl.oninput = function () { codeEl.dataset.autogenerated = 'false'; };
  }
};

window.handleServiceTypeChange = function () {
  const codeEl = document.getElementById('f-service_id');
  const typeEl = document.getElementById('f-service_type');

  // Chỉ sinh lại nếu field trống HOẶC là ID đã được auto-generate trước đó
  const isEmpty = !codeEl.value || codeEl.value.trim() === '';
  const isAutoGenerated = codeEl && codeEl.dataset.autogenerated === 'true';

  if (codeEl && (isEmpty || isAutoGenerated) && typeEl && typeEl.value) {
    let companyPrefix = 'CO';
    const compEl = document.getElementById('f-my_company');
    if (compEl && compEl.value) {
      companyPrefix = getCompanyAbbreviation(compEl.value);
    } else if (authUser && authUser.company_id && selectCache['my_company']) {
      const comp = selectCache['my_company'].find(c => String(c.my_company_id) === String(authUser.company_id));
      if (comp && comp.company_shortname) {
        companyPrefix = getCompanyAbbreviation(comp.company_shortname);
      }
    }

    let typePrefix = 'OTH';
    const val = typeEl.value.toLowerCase();
    if (val.includes('subscription')) {
      typePrefix = 'SUB';
    } else if (val.includes('làm mới') || val.includes('renew')) {
      typePrefix = 'REN';
    } else if (val.includes('technical') || val.includes('support')) {
      typePrefix = 'TEC';
    }

    const vnDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
    const dd = String(vnDate.getDate()).padStart(2, '0');
    const mm = String(vnDate.getMonth() + 1).padStart(2, '0');
    const yy = String(vnDate.getFullYear()).slice(-2);
    const dateStr = `${dd}${mm}${yy}`;

    const rand = Math.floor(1000 + Math.random() * 9000);
    codeEl.value = `${companyPrefix}-${typePrefix}-${dateStr}-${rand}`;
    // Đánh dấu là auto-generated để lần đổi type tiếp theo vẫn cập nhật
    codeEl.dataset.autogenerated = 'true';
    // Khi user tự sửa field thì bỏ flag auto-generated
    codeEl.oninput = function () { codeEl.dataset.autogenerated = 'false'; };
  }
};

window.handleCounterPartyTypeChange = function (fieldKey) {
  const typeSelect = document.getElementById(`f-${fieldKey}-type`);
  const companySelect = document.getElementById(`f-${fieldKey}-company-select`);
  const employeeSelect = document.getElementById(`f-${fieldKey}-employee-select`);

  if (typeSelect && companySelect && employeeSelect) {
    if (typeSelect.value === 'company') {
      companySelect.style.setProperty('display', 'block', 'important');
      employeeSelect.style.setProperty('display', 'none', 'important');
    } else {
      companySelect.style.setProperty('display', 'none', 'important');
      employeeSelect.style.setProperty('display', 'block', 'important');
    }
    window.updateCounterPartyHiddenVal(fieldKey);
  }
};

window.updateCounterPartyHiddenVal = function (fieldKey) {
  const typeSelect = document.getElementById(`f-${fieldKey}-type`);
  const companySelect = document.getElementById(`f-${fieldKey}-company-select`);
  const employeeSelect = document.getElementById(`f-${fieldKey}-employee-select`);
  const hiddenInput = document.getElementById(`f-${fieldKey}`);

  if (typeSelect && companySelect && employeeSelect && hiddenInput) {
    const type = typeSelect.value;
    const id = type === 'company' ? companySelect.value : employeeSelect.value;

    if (!id) {
      hiddenInput.value = '';
    } else {
      hiddenInput.value = JSON.stringify({ type, id });
    }
  }
};

window.duplicateRecord = async function (moduleKey, pkVal) {
  const mod = MODULES[moduleKey];
  if (!mod) return;
  const endpointPath = getRecordEndpoint(moduleKey, pkVal);

  let record;
  try {
    record = await apiGet(endpointPath);
  } catch (err) {
    showToast(err.message, 'error');
    return;
  }

  const initialData = { ...record };
  if (mod.pk) {
    delete initialData[mod.pk];
  }

  // Strip audit/meta fields for a clean copy
  const auditFields = ['created_by', 'created_date', 'updated_by', 'updated_date', 'log', 'logs'];
  auditFields.forEach(f => delete initialData[f]);

  if (moduleKey === 'request' || ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
    delete initialData.request_id;
    initialData.sr_status = 'Draft';
    initialData.approval_status = 'Pending Approval';
    initialData.process_status = 'Not started yet';
    initialData.sr_submitted_date = new Date().toISOString().split('T')[0];
    for (let i = 1; i <= 3; i++) {
      delete initialData[`tier_${i}_approval`];
      delete initialData[`tier_${i}_status`];
      delete initialData[`tier_${i}_update_date`];
    }
  } else if (moduleKey === 'payment') {
    initialData.payment_status = 'Draft';
  }

  const resolvedAddKey = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey) ? 'request' : moduleKey;
  await openAddModal(resolvedAddKey, initialData);
};


// ============================================================
// DASHBOARD VIEWS (My Request, My Approval, My Task)
// ============================================================
const DASHBOARD_META = {
  my_request: { title: 'My Requests', subtitle: 'Requests you created or are the requester', apiPath: 'my-request', icon: 'description' },
  my_approval: { title: 'My Approval', subtitle: 'Requests pending your approval', apiPath: 'my-approval', icon: 'approval' },
  my_task: { title: 'My Tasks', subtitle: 'Requests assigned to you as SR Owner', apiPath: 'my-task', icon: 'task_alt' },
  my_team: { title: 'My Team', subtitle: 'Requests where you are Policy Lead or SR Owner\'s Direct Manager', apiPath: 'my-team', icon: 'group' }
};

let dashboardData = [];
let dashboardFilters = {};
window.dashboardFilterSidebarHidden = window.dashboardFilterSidebarHidden || {};
let currentDashboardPage = 1;
const DASHBOARD_PAGE_SIZE = 50;

function getFiscalYear(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'N/A';
  return String(d.getFullYear());
}

function getApprovalStatusForUser(record) {
  if (!record) return 'N/A';
  const email = (authUser && authUser.email) ? authUser.email.toLowerCase() : '';
  const empId = (authUser && authUser.employee_id) ? authUser.employee_id.toLowerCase() : '';
  const username = (authUser && authUser.username) ? authUser.username.toLowerCase() : '';
  if (!email && !empId && !username) return 'N/A';

  // Try parsing approval_flow first
  let flow = record.approval_flow;
  if (typeof flow === 'string') {
    try { flow = JSON.parse(flow); } catch (e) { }
  }
  if (flow && Array.isArray(flow.steps)) {
    const userStep = flow.steps.find(step => {
      const app = String(step.approver || '').toLowerCase().trim();
      return app === email || app === empId || app === username;
    });
    if (userStep) {
      return userStep.status || 'Not started yet';
    }
  }

  // Fallback to legacy fields
  if (record.tier_1_approval && [email, empId, username].includes(record.tier_1_approval.toLowerCase().trim())) {
    return record.tier_1_status || 'Not started yet';
  }
  if (record.tier_2_approval && [email, empId, username].includes(record.tier_2_approval.toLowerCase().trim())) {
    return record.tier_2_status || 'Not started yet';
  }
  if (record.tier_3_approval && [email, empId, username].includes(record.tier_3_approval.toLowerCase().trim())) {
    return record.tier_3_status || 'Not started yet';
  }
  return 'N/A';
}

function getHighestTierApprovalStatus(record) {
  if (!record) return 'Draft';
  const status = record.sr_status || 'Draft';
  if (status === 'Pending Approval' || status === 'Submitted' || status === 'Pending') return 'Pending Approval';
  return status;
}

function resolvePolicyName(policyId) {
  if (!policyId) return 'Unknown';
  if (selectCache['policy']) {
    if (!selectCache['policy_index_by_id'] || selectCache['policy_index_by_id'].size !== selectCache['policy'].length) {
      const m = new Map();
      selectCache['policy'].forEach(x => m.set(String(x.policy_id), x));
      selectCache['policy_index_by_id'] = m;
    }
    const p = selectCache['policy_index_by_id'].get(String(policyId));
    if (p) return p.policy_name;
  }
  return policyId;
}

function resolveEmployeeName(val) {
  if (!val) return '';
  if (selectCache['employee']) {
    if (!selectCache['employee_index_by_email'] || selectCache['employee_index_by_email'].size !== selectCache['employee'].length) {
      const m = new Map();
      selectCache['employee'].forEach(x => { if (x.email) m.set(x.email.toLowerCase(), x); });
      selectCache['employee_index_by_email'] = m;
    }
    if (!selectCache['employee_index_by_id'] || selectCache['employee_index_by_id'].size !== selectCache['employee'].length) {
      const m = new Map();
      selectCache['employee'].forEach(x => { if (x.employee_id) m.set(x.employee_id.toLowerCase(), x); });
      selectCache['employee_index_by_id'] = m;
    }
    const valLc = val.toLowerCase().trim();
    const e = selectCache['employee_index_by_id'].get(valLc) || selectCache['employee_index_by_email'].get(valLc);
    if (e) {
      const isInactive = String(e.status || '').toLowerCase() === 'inactive';
      if (isInactive) return e.email || val;
      return e.full_name || val;
    }
  }
  return val;
}

async function loadDashboardView(viewKey) {
  loadPersistedFilters(viewKey);
  const meta = DASHBOARD_META[viewKey];
  if (!meta) return;

  currentModule = viewKey;
  currentView = 'dashboard';

  // Clear old table summaries to prevent bug where dashboard shows previous view's summary
  currentTableSummary = null;
  currentFacetedSummary = null;
  originalFacetedSummary = {};

  // Update topbar
  const title = t(`nav.${viewKey}`, meta.title);
  const subtitle = t(`module.${viewKey}.subtitle`, meta.subtitle);
  const _tbTitle = document.getElementById('topbar-title'); if (_tbTitle) _tbTitle.innerHTML = title;
  const _tbSub = document.getElementById('topbar-subtitle'); if (_tbSub) _tbSub.textContent = subtitle;
  const _tbAct = document.getElementById('topbar-actions-custom'); if (_tbAct) _tbAct.innerHTML = '';
  updatePaneMeta(title);

  const content = document.getElementById('content');
  content.innerHTML = `<div class="loading"><div class="spinner"></div> Loading ${meta.title}...</div>`;

  try {
    // Start lookups prefetch and dashboard data fetch in parallel
    const promises = [];
    if (!selectCache['policy']) promises.push(getSelectOptions('policy'));
    if (!selectCache['employee']) promises.push(getSelectOptions('employee'));

    const serverSearch = (moduleStates[viewKey]?.serverSearch || '').trim();
    let url = `/my-views/${meta.apiPath}`;
    if (serverSearch) {
      url += `?search=${encodeURIComponent(serverSearch)}`;
    }
    const dataPromise = apiGet(url);
    promises.push(dataPromise);

    await Promise.all(promises);
    const res = await dataPromise;
    dashboardData = res.data || [];
    currentData = dashboardData;
    loadPersistedFilters(viewKey);

    // Pre-compute expensive resolved values once per record (major perf fix)
    dashboardData.forEach(r => {
      // sr_owner is TEXT[] — resolve each email to a name and join
      const srOwnerRaw = r.sr_owner;
      const srOwnerNames = Array.isArray(srOwnerRaw)
        ? srOwnerRaw.map(e => resolveEmployeeName(e) || e).join(', ')
        : (resolveEmployeeName(srOwnerRaw) || srOwnerRaw || '');
      r._cache = {
        requesterName: (resolveEmployeeName(r.requester) || '').toLowerCase(),
        srOwnerName: srOwnerNames,
        srOwnerNameLc: srOwnerNames.toLowerCase(),
        fy: getFiscalYear(r.sr_submitted_date || r.sr_created_date || r.created_date),
        approvalStatus: getApprovalStatusForUser(r),
        ratingStatus: (r.rating && typeof r.rating === 'object' && r.rating.point !== undefined && r.rating.point !== null) ? 'Rated' : 'Pending Rating',
      };
    });

    renderDashboardView(viewKey, dashboardData);
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-icon material-symbols-rounded">warning</div><div class="empty-title">Error Loading</div><div class="empty-desc">${err.message}</div></div>`;
    showToast(err.message, 'error');
  }
}

function renderDashboardView(viewKey, data) {
  const meta = DASHBOARD_META[viewKey];
  const content = document.getElementById('content');

  // Build status cards (no Total card)
  const statusCards = buildStatusCards(viewKey, data);
  updateGlobalStatusCards(statusCards);

  // Build filter sidebar
  const filterSidebar = buildFilterSidebar(viewKey, data);

  content.innerHTML = `
    <div class="view active" id="view-${viewKey}" style="display: flex; flex-direction: column; height: 100%; overflow: hidden; background: #FFFFFF; font-family: 'Inter', sans-serif;">
      <!-- Search Header (full width) -->
      <div class="dv-search-header" style="padding: 12px 24px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #E5E7EB; background: #ffffff; flex-shrink:0; height: 72px;">
        <div style="position: relative; flex: 1; min-width: 200px; height: 48px;">
          <span class="material-symbols-rounded" style="position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-size:18px; color: #6B7280;">search</span>
          <input type="text" id="dv-search-input-${viewKey}" class="form-input" placeholder="Search requests by policy, requester, owner, description..." value="${moduleStates[viewKey]?.search || ''}" oninput="filterDashboardTable('${viewKey}', this.value)" style="padding: 12px 16px 12px 44px; width: 100%; border-radius: 8px; border: 1px solid #E5E7EB; height: 48px; font-size: 13px; font-family: 'Inter', sans-serif; color: #111827; background: #FFFFFF;" />
        </div>
        <!-- Table Actions Inline -->
        <div class="table-actions-wrapper" id="table-actions-${viewKey}" style="display:flex; gap:8px; align-items:center;">
          <button class="btn dashboard-filter-toggle" id="dashboard-filter-toggle-${viewKey}" type="button" aria-expanded="${!window.dashboardFilterSidebarHidden[viewKey]}" onclick="toggleDashboardFilterSidebar('${viewKey}')"><span class="material-symbols-rounded">filter_list</span><span class="dashboard-filter-toggle-label">${window.dashboardFilterSidebarHidden[viewKey] ? t('table.show_filter', 'Hiện filter') : t('table.hide_filter', 'Ẩn filter')}</span></button>
          ${isActionAllowed(viewKey, 'add') && !['my_approval', 'my_task', 'my_team'].includes(viewKey) ?
      `<button class="btn" onclick="openAddModal('request')" style="background:#FF6A00 !important; color:#ffffff !important; border:none !important; border-radius:8px !important; padding:8px 24px !important; font-weight:600 !important; font-size:13px !important; height:40px !important; display:inline-flex !important; align-items:center !important; justify-content:center !important; box-shadow: 0 4px 12px rgba(255, 106, 0, 0.15) !important; transition: all 0.2s ease !important;" onmouseover="this.style.background='#ea580c !important'" onmouseout="this.style.background='#FF6A00 !important'">+ ${t('table.add', 'Add')}</button>` : ''
    }
        </div>
      </div>

      <!-- Split Area: Sidebar (left) + Table (right) -->
      <div class="dv-main-layout" style="flex: 1; display: flex; min-height: 0; overflow: hidden; background: #ffffff; gap: 0;">
        <!-- Left Filter Sidebar -->
        <div class="dv-filter-sidebar ${window.dashboardFilterSidebarHidden[viewKey] ? 'is-hidden' : ''}" id="dashboard-filter-sidebar-${viewKey}">
          <div class="dv-filter-header" onclick="toggleMobileFilterSidebarCollapse('${viewKey}', this)">
            <span class="material-symbols-rounded" style="font-size:14px; color:#FF6A00;">filter_list</span>
            <span style="font-family: 'Inter', sans-serif; text-transform: uppercase; font-size: 11.5px; letter-spacing: 0.5px;">Filters</span>
            <span id="dv-filter-collapse-btn" class="material-symbols-rounded" style="font-size:16px; color:#9CA3AF; transition: transform 0.2s; margin-left:4px;">expand_less</span>
            <button class="dv-filter-clear" onclick="event.stopPropagation(); clearDashboardFilters('${viewKey}')" style="margin-left:auto; background:none; border:none; color:#FF6A00; font-size:10px; font-weight:600; cursor:pointer; padding:2px 6px; border-radius:4px;">${t('table.clear_all', 'Clear all')}</button>
          </div>
          <div class="dv-filter-groups-container">
            ${filterSidebar}
          </div>
        </div>

        <!-- Right: Table Area -->
        <div style="flex: 1; display: flex; flex-direction: column; overflow: hidden; background: #ffffff;">
          <div class="dv-cards-list" id="dv-cards-list-${viewKey}" style="flex:1; overflow-y:auto; overflow-x:auto !important; display: block !important; padding: 0 !important;">
            <!-- Table rendered here -->
          </div>
          <div id="dv-pagination-${viewKey}" style="padding: 12px 16px; border-top: 1px solid #E5E7EB; display:flex; justify-content:space-between; align-items:center; background:#ffffff;">
            <!-- Pagination rendered here -->
          </div>
        </div>
      </div>

    </div>
  `;
  currentDashboardPage = 1;
  applyDashboardFilters(viewKey);
  initSidebarResizer(viewKey, true);
}

window.toggleDashboardFilterSidebar = function (viewKey) {
  const sidebar = document.getElementById(`dashboard-filter-sidebar-${viewKey}`);
  if (!sidebar) return;
  const isHidden = !sidebar.classList.contains('is-hidden');
  sidebar.classList.toggle('is-hidden', isHidden);
  window.dashboardFilterSidebarHidden[viewKey] = isHidden;

  const button = document.getElementById(`dashboard-filter-toggle-${viewKey}`);
  if (button) {
    button.setAttribute('aria-expanded', String(!isHidden));
    const label = button.querySelector('.dashboard-filter-toggle-label');
    if (label) label.textContent = isHidden ? t('table.show_filter', 'Hiện filter') : t('table.hide_filter', 'Ẩn filter');
  }
};

function buildStatusCards(viewKey, data) {
  const neutralColor = '#6B7280';
  let cardConfigs = [];

  if (viewKey === 'my_request') {
    let counts = {
      'Pending Approval': 0,
      'Approved': 0,
      'Completed': 0,
      'Rejected': 0,
      'Draft': 0
    };
    data.forEach(r => {
      const srStatus = r.sr_status || '';
      const procStatus = r.process_status || '';

      if (srStatus === 'Draft') {
        counts['Draft']++;
      } else if (srStatus === 'Rejected') {
        counts['Rejected']++;
      } else if (srStatus === 'Pending Approval' || srStatus === 'Submitted') {
        counts['Pending Approval']++;
      } else if (srStatus === 'Approved') {
        counts['Approved']++;
      } else if (procStatus === 'Completed' || srStatus === 'Closed') {
        counts['Completed']++;
      }
    });

    cardConfigs = [
      { key: 'Pending Approval', label: 'Pending Approval', count: counts['Pending Approval'], color: '#F59E0B', icon: 'hourglass_top', bgLight: '#FFFBEB' },
      { key: 'Approved', label: 'Approved', count: counts['Approved'], color: '#3B82F6', icon: 'thumb_up', bgLight: '#EFF6FF' },
      { key: 'Completed', label: 'Completed', count: counts['Completed'], color: '#10B981', icon: 'task_alt', bgLight: '#ECFDF5' },
      { key: 'Rejected', label: 'Rejected', count: counts['Rejected'], color: '#EF4444', icon: 'cancel', bgLight: '#FEF2F2' },
      { key: 'Draft', label: 'Draft', count: counts['Draft'], color: '#6B7280', icon: 'edit_note', bgLight: '#F3F4F6' }
    ];
  } else if (viewKey === 'my_approval') {
    let counts = {
      'Pending Approval': 0,
      'Approved': 0,
      'Rejected': 0,
      'Not started yet': 0
    };
    data.forEach(r => {
      const s = getApprovalStatusForUser(r);
      if (counts[s] !== undefined) {
        counts[s]++;
      } else if (s === 'Pending') {
        counts['Pending Approval']++;
      } else {
        counts['Not started yet']++;
      }
    });

    cardConfigs = [
      { key: 'Pending Approval', label: 'Pending Approval', count: counts['Pending Approval'], color: '#F59E0B', icon: 'hourglass_top', bgLight: '#FFFBEB' },
      { key: 'Approved', label: 'Approved', count: counts['Approved'], color: '#10B981', icon: 'task_alt', bgLight: '#ECFDF5' },
      { key: 'Rejected', label: 'Rejected', count: counts['Rejected'], color: '#EF4444', icon: 'cancel', bgLight: '#FEF2F2' },
      { key: 'Not started yet', label: 'Not started yet', count: counts['Not started yet'], color: '#6B7280', icon: 'schedule', bgLight: '#F3F4F6' }
    ];
  } else if (viewKey === 'my_task' || viewKey === 'my_team') {
    let counts = {
      'Not started yet': 0,
      'Processing': 0,
      'Completed': 0
    };
    data.forEach(r => {
      const s = r.process_status || 'Not started yet';
      if (counts[s] !== undefined) {
        counts[s]++;
      } else {
        counts['Not started yet']++;
      }
    });

    cardConfigs = [
      { key: 'Not started yet', label: 'Not started yet', count: counts['Not started yet'], color: '#6B7280', icon: 'schedule', bgLight: '#F3F4F6' },
      { key: 'Processing', label: 'Processing', count: counts['Processing'], color: '#3B82F6', icon: 'sync', bgLight: '#EFF6FF' },
      { key: 'Completed', label: 'Completed', count: counts['Completed'], color: '#10B981', icon: 'task_alt', bgLight: '#ECFDF5' }
    ];
  }

  if (cardConfigs.length === 0) return '';

  let html = '<div class="dv-kpi-cards-row" style="display:flex; gap:12px; width: 100%; overflow-x: auto; padding-bottom: 2px;">';
  for (const card of cardConfigs) {
    html += `
      <div class="dv-kpi-card" style="flex:1; min-width:120px; height:64px; background:#ffffff; border:1px solid #E5E7EB; border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:12px; box-shadow: 0 1px 2px rgba(16,24,40,0.04); border-bottom: 3px solid ${card.color}; transition: all 0.2s ease;">
        <div class="dv-card-icon" style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${card.bgLight}; color:${card.color}; flex-shrink:0;">
          <span class="material-symbols-rounded" style="font-size:14px;">${card.icon}</span>
        </div>
        <div class="dv-card-info" style="display:flex; flex-direction:column; gap:2px; min-width:0;">
          <div class="dv-card-count" style="font-size:16px; font-weight:700; color:#111827; line-height:1; font-family:Inter, sans-serif;">${formatNumber(card.count)}</div>
          <div class="dv-card-label" style="font-size:11px; font-weight:500; color:#6B7280; font-family:Inter, sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.3; text-transform:none !important; letter-spacing:normal !important;">${card.label}</div>
        </div>
      </div>
    `;
  }
  html += '</div>';
  return html;
}

function buildFilterSidebar(viewKey, data) {
  let filterGroups = [];

  // FY Filter (always first)
  const fyCounts = {};
  data.forEach(r => {
    const fy = getFiscalYear(r.sr_submitted_date || r.sr_created_date || r.created_date);
    fyCounts[fy] = (fyCounts[fy] || 0) + 1;
  });
  filterGroups.push({ key: 'fy', label: 'FY', values: fyCounts });

  if (viewKey === 'my_request') {
    // SR Status filter
    const srCounts = {};
    data.forEach(r => { const s = r.sr_status_key || r.sr_status || 'Unknown'; srCounts[s] = (srCounts[s] || 0) + 1; });
    filterGroups.push({ key: 'sr_status', label: 'SR Status', values: srCounts });

    // Process Status filter
    const psCounts = {};
    data.forEach(r => { const s = r.process_status_key || r.process_status || 'Unknown'; psCounts[s] = (psCounts[s] || 0) + 1; });
    filterGroups.push({ key: 'process_status', label: 'Process Status', values: psCounts });

    // Rating Status filter
    const ratingCounts = {};
    data.forEach(r => {
      const isRated = (r.rating && typeof r.rating === 'object' && r.rating.point !== undefined && r.rating.point !== null);
      const s = isRated ? 'Rated' : 'Pending Rating';
      ratingCounts[s] = (ratingCounts[s] || 0) + 1;
    });
    filterGroups.push({ key: 'rating_status', label: 'Rating', values: ratingCounts });
  } else if (viewKey === 'my_approval') {
    // SR Status filter
    const srCounts = {};
    data.forEach(r => { const s = r.sr_status_key || r.sr_status || 'Unknown'; srCounts[s] = (srCounts[s] || 0) + 1; });
    filterGroups.push({ key: 'sr_status', label: 'SR Status', values: srCounts });

    // Process Status
    const psCounts = {};
    data.forEach(r => { const s = r.process_status_key || r.process_status || 'Unknown'; psCounts[s] = (psCounts[s] || 0) + 1; });
    filterGroups.push({ key: 'process_status', label: 'Process Status', values: psCounts });
  } else if (viewKey === 'my_task') {
    // Process Status
    const psCounts = {};
    data.forEach(r => { const s = r.process_status_key || r.process_status || 'Unknown'; psCounts[s] = (psCounts[s] || 0) + 1; });
    filterGroups.push({ key: 'process_status', label: 'Process Status', values: psCounts });

    // SR Status filter
    const srCounts = {};
    data.forEach(r => { const s = r.sr_status_key || r.sr_status || 'Unknown'; srCounts[s] = (srCounts[s] || 0) + 1; });
    filterGroups.push({ key: 'sr_status', label: 'SR Status', values: srCounts });
  } else if (viewKey === 'my_team') {
    // SR Owner filter — sr_owner is TEXT[], handle array
    const ownerCounts = {};
    data.forEach(r => {
      const owners = Array.isArray(r.sr_owner) ? r.sr_owner : (r.sr_owner ? [r.sr_owner] : []);
      if (owners.length === 0) {
        ownerCounts['Unknown'] = (ownerCounts['Unknown'] || 0) + 1;
      } else {
        owners.forEach(ownerEmail => {
          const s = resolveEmployeeName(ownerEmail) || ownerEmail || 'Unknown';
          ownerCounts[s] = (ownerCounts[s] || 0) + 1;
        });
      }
    });
    filterGroups.push({ key: 'sr_owner', label: 'SR Owner', values: ownerCounts });

    // Process Status filter
    const psCounts = {};
    data.forEach(r => { const s = r.process_status_key || r.process_status || 'Unknown'; psCounts[s] = (psCounts[s] || 0) + 1; });
    filterGroups.push({ key: 'process_status', label: 'Process Status', values: psCounts });
  }

  let html = '';
  for (const group of filterGroups) {
    if (dashboardFilters[group.key] instanceof Set) {
      dashboardFilters[group.key].forEach(val => {
        if (group.values[val] === undefined) {
          group.values[val] = 0;
        }
      });
    }

    const sortedEntries = Object.entries(group.values).sort((a, b) => b[1] - a[1]);
    const groupUniqueKey = `${viewKey}_${group.key}`;

    const hasCheckedInRemaining = sortedEntries.slice(5).some(([val]) => isFilterValueChecked(dashboardFilters[group.key], val));
    if (hasCheckedInRemaining) {
      if (!window.expandedFilterGroups) window.expandedFilterGroups = new Set();
      window.expandedFilterGroups.add(groupUniqueKey);
    }

    const isExpanded = window.expandedFilterGroups && window.expandedFilterGroups.has(groupUniqueKey);
    const showMore = sortedEntries.length > 5;
    const first5 = showMore ? sortedEntries.slice(0, 5) : sortedEntries;
    const remaining = showMore ? sortedEntries.slice(5) : [];

    html += `
      <div class="dv-filter-group">
        <div class="dv-filter-group-title">${typeof t === 'function' ? (t('filter.' + group.key) !== ('filter.' + group.key) ? t('filter.' + group.key) : group.label) : group.label}</div>
        ${first5.map(([val, count]) => {
      const isChecked = isFilterValueChecked(dashboardFilters[group.key], val) ? 'checked' : '';
      return `
            <label class="dv-filter-option">
              <input type="checkbox" data-filter-key="${group.key}" data-filter-value="${escapeHTML(val)}" ${isChecked}
                onchange="toggleDashboardFilter('${viewKey}', '${group.key}', '${val.replace(/'/g, "\\'")}', this.checked)" />
              <span class="dv-filter-checkbox"></span>
              <span class="dv-filter-text">${escapeHTML(t_val(val))}</span>
              <span class="dv-filter-count">${formatNumber(count)}</span>
            </label>
          `;
    }).join('')}

        ${showMore ? `
          <div class="dv-filter-more-options" style="display: ${isExpanded ? 'block' : 'none'};">
            ${remaining.map(([val, count]) => {
      const isChecked = dashboardFilters[group.key] instanceof Set && dashboardFilters[group.key].has(val) ? 'checked' : '';
      return `
                <label class="dv-filter-option">
                  <input type="checkbox" data-filter-key="${group.key}" data-filter-value="${escapeHTML(val)}" ${isChecked}
                    onchange="toggleDashboardFilter('${viewKey}', '${group.key}', '${val.replace(/'/g, "\\'")}', this.checked)" />
                  <span class="dv-filter-checkbox"></span>
                  <span class="dv-filter-text">${escapeHTML(t_val(val))}</span>
                  <span class="dv-filter-count">${formatNumber(count)}</span>
                </label>
              `;
    }).join('')}
          </div>
          <div class="dv-filter-more-btn" onclick="toggleMoreFilterOptions(this, '${groupUniqueKey}')" style="color:#FF6A00; font-size:11px; font-weight:600; cursor:pointer; padding:4px 0px; display:inline-block;">${isExpanded ? 'less' : 'more ...'}</div>
        ` : ''}
      </div>
    `;
  }
  return html;
}

function getDashboardFilterValue(viewKey, row, filterKey) {
  if (filterKey === 'fy') return row._cache?.fy || getFiscalYear(row.sr_submitted_date || row.sr_created_date || row.created_date);
  if (filterKey === 'sr_status') return row.sr_status_key || row.sr_status || 'Unknown';
  if (filterKey === 'process_status') return row.process_status_key || row.process_status || 'Unknown';
  if (filterKey === 'approval_status') return row._cache?.approvalStatus || getApprovalStatusForUser(row);
  if (filterKey === 'rating_status') {
    return row._cache?.ratingStatus || ((row.rating && typeof row.rating === 'object' && row.rating.point !== undefined && row.rating.point !== null) ? 'Rated' : 'Pending Rating');
  }
  if (filterKey === 'sr_owner') {
    let owners = [];
    if (Array.isArray(row.sr_owner)) {
      owners = row.sr_owner;
    } else if (typeof row.sr_owner === 'string') {
      owners = row.sr_owner.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
    }
    const ownerNames = owners.map(email => resolveEmployeeName(email) || email || 'Unknown');
    return ownerNames.length > 0 ? ownerNames : ['Unknown'];
  }
  return row[filterKey] || 'Unknown';
}

function rowMatchesDashboardFilters(viewKey, row, { searchQuery = '', excludeFilterKey = null } = {}) {
  if (searchQuery) {
    const requestId = (row.request_id || '').toLowerCase();
    const policyName = (row.policy_name || '').toLowerCase();
    const requester = (row.requester || '').toLowerCase();
    const srOwner = Array.isArray(row.sr_owner) ? row.sr_owner.join(', ').toLowerCase() : (row.sr_owner || '').toLowerCase();
    const description = (row.description || '').toLowerCase();
    const requesterName = row._cache?.requesterName || '';
    const srOwnerName = row._cache?.srOwnerNameLc || '';
    const matches = requestId.includes(searchQuery) ||
      policyName.includes(searchQuery) ||
      requester.includes(searchQuery) ||
      srOwner.includes(searchQuery) ||
      description.includes(searchQuery) ||
      requesterName.includes(searchQuery) ||
      srOwnerName.includes(searchQuery);
    if (!matches) return false;
  }

  for (const [filterKey, filterValues] of Object.entries(dashboardFilters)) {
    if (filterKey === excludeFilterKey || !(filterValues instanceof Set) || filterValues.size === 0) continue;
    const value = getDashboardFilterValue(viewKey, row, filterKey);
    const values = Array.isArray(value) ? value : [value];
    if (!values.some(v => isFilterValueChecked(filterValues, v))) return false;
  }
  return true;
}

function getCurrentStep(r) {
  if (Number(r.process_status) === 9 || Number(r.sr_status) === 5) {
    if (Number(r.process_status) === 9) return 'Completed';
    return 'Final Review';
  }
  if (Number(r.sr_status) === 1) return 'Not started';
  if (Number(r.process_status) === 7) return 'Not started';

  let flow = r.approval_flow;
  if (typeof flow === 'string') {
    try { flow = JSON.parse(flow); } catch (e) { }
  }
  if (flow && Array.isArray(flow.steps) && flow.steps.length > 0) {
    const pendingStep = flow.steps.find(s => s.status && s.status.toLowerCase() === 'pending approval');
    if (pendingStep) return `Tier ${pendingStep.level} Approval`;
  }
  return 'Processing';
}

function formatDateOnly(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthStr = months[d.getMonth()];
    const year = d.getFullYear();
    return `${day}-${monthStr}-${year}`;
  } catch (e) {
    return dateStr;
  }
}

function buildRequestCards(viewKey, data) {
  const isDashboard = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(viewKey);
  const showDashboardActions = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(viewKey);

  if (data.length === 0) {
    if (isDashboard) {
      const emptyColspan = viewKey === 'my_request' ? 8 : (showDashboardActions ? 7 : 5);
      return `<tr><td colspan="${emptyColspan}" style="padding:40px; text-align:center; color:var(--text-muted);"><div class="empty-state"><div class="empty-icon material-symbols-rounded">inbox</div><div class="empty-title">${t('table.no_records', 'No records found')}</div></div></td></tr>`;
    }
    return `<div class="empty-state" style="padding:40px;"><div class="empty-icon material-symbols-rounded">inbox</div><div class="empty-title">No requests found</div></div>`;
  }

  return data.map(r => {
    let policyName = r.policy_name || resolvePolicyName(r.request_type);
    if (typeof policyName === 'string' && policyName.toUpperCase().includes('OPPORTUNITY')) {
      policyName = 'Opportunity';
    }
    const desc = r.description || 'No description';
    const createdDate = (viewKey === 'my_team' || viewKey === 'my_request')
      ? (r.sr_created_date ? formatDateTime(r.sr_created_date) : (r.created_date ? formatDateTime(r.created_date) : 'N/A'))
      : (r.sr_submitted_date ? formatDateTime(r.sr_submitted_date) : (r.sr_created_date ? formatDateTime(r.sr_created_date) : (r.created_date ? formatDateTime(r.created_date) : 'N/A')));
    const requesterName = r._cache?.requesterName ? (r._cache.requesterName.length > 0 ? resolveEmployeeName(r.requester) : '') : resolveEmployeeName(r.requester);
    const processStatus = r.process_status_key || r.process_status || 'N/A';
    const srStatus = r.sr_status_key || r.sr_status || 'Unknown';
    const requestId = r.request_id;

    const approvalDisplay = getHighestTierApprovalStatus(r);
    const fy = r._cache?.fy || getFiscalYear(r.sr_submitted_date || r.sr_created_date || r.created_date);
    const userApprovalStatus = r._cache?.approvalStatus || getApprovalStatusForUser(r);

    if (isDashboard) {
      const createdDateOnly = (viewKey === 'my_team' || viewKey === 'my_request')
        ? (r.sr_created_date ? formatDateTime(r.sr_created_date) : (r.created_date ? formatDateTime(r.created_date) : 'N/A'))
        : (r.sr_submitted_date ? formatDateTime(r.sr_submitted_date) : (r.sr_created_date ? formatDateTime(r.sr_created_date) : (r.created_date ? formatDateTime(r.created_date) : 'N/A')));

      const getBadgeStyles = (status, customColor) => {
        const hex = (customColor && String(customColor).startsWith('#')) ? customColor 
                  : (typeof status === 'string' && status.startsWith('#')) ? status : null;
        if (hex) {
          return `background: ${hex}15; color: ${hex}; border: 1px solid ${hex}33;`;
        }
        const s = String(status || '').toLowerCase().trim();
        if (['active', 'approved', 'completed', 'ready for payment', 'ready to issue', 'issued', 'paid', 'yes', 'true', 'success'].includes(s) || s.includes('approved') || s.includes('completed')) {
          return 'background: #ECFDF5; color: #10B981; border: 1px solid rgba(16, 185, 129, 0.2);';
        }
        if (['inactive', 'resigned', 'rejected', 'cancelled', 'failed', 'no', 'false', 'void', 'closed'].includes(s) || s.includes('rejected') || s.includes('cancel')) {
          return 'background: #FEF2F2; color: #EF4444; border: 1px solid rgba(239, 68, 68, 0.2);';
        }
        if (s.includes('approval') || s.includes('warn')) {
          return 'background: #FFFBEB; color: #F59E0B; border: 1px solid rgba(245, 158, 11, 0.2);';
        }
        if (['processing', 'pending'].includes(s) || s.includes('pending') || s.includes('processing')) {
          return 'background: #EFF6FF; color: #3B82F6; border: 1px solid rgba(59, 130, 246, 0.2);';
        }
        if (s.includes('draft') || s.includes('not started')) {
          return 'background: #F3F4F6; color: #6B7280; border: 1px solid rgba(107, 114, 128, 0.2);';
        }
        return 'background: #FFF1E8; color: #F97316; border: 1px solid rgba(249, 115, 22, 0.2);';
      };

      const ratingPt = (r.rating && typeof r.rating === 'object') ? (r.rating.point || 0) : 0;
      const ratingHTML = `
        <div style="display:flex; align-items:center; gap:2px;">
          ${[1, 2, 3, 4, 5].map(i => `<span class="material-symbols-rounded" style="font-size:14px; color:${i <= ratingPt ? '#F59E0B' : '#D1D5DB'}">${i <= ratingPt ? 'star' : 'star_border'}</span>`).join('')}
        </div>
      `;
      const showRatingCell = !['my_team', 'my_task', 'my_approval'].includes(viewKey);
      const ratingCellHTML = showRatingCell ? `<td style="padding: 12px 16px; font-size: 13px; font-family: 'Inter', sans-serif; white-space: nowrap;">${ratingHTML}</td>` : '';

      const isDeleted = !!r.deleted_at;
      const rowMenuCellHTML = showDashboardActions ? `
          <td class="request-row-menu-cell" onclick="event.stopPropagation();">
            <button class="row-action-menu-btn" title="Quick actions" onclick="toggleRowActionMenu('${viewKey}', '${requestId}', this, event)">
              <span class="material-symbols-rounded" style="font-size:18px; pointer-events:none; color: #64748B;">more_vert</span>
            </button>
          </td>` : '';
      const actionCellHTML = showDashboardActions && !['my_request', 'my_approval', 'my_task', 'my_team'].includes(viewKey) ? `
          <td style="padding: 12px 16px; text-align: center; white-space: nowrap;" onclick="event.stopPropagation();">
            <button class="btn-table-action" onclick="event.stopPropagation(); duplicateRecord('request', '${requestId}')" title="Duplicate" style="margin-right: 4px;">
              <span class="material-symbols-rounded" style="font-size: 14px;">content_copy</span>
            </button>
          </td>` : '';
      return `
        <tr onclick="window.location.hash='${viewKey}/${requestId}'" class="${isDeleted ? 'soft-deleted-row' : ''}" style="height: 56px; border-bottom: 1px solid #F1F5F9; cursor: pointer; transition: background 0.2s ease;" onmouseover="this.style.background='#F8FAFC'" onmouseout="this.style.background='transparent'">
          ${rowMenuCellHTML}
          <td style="padding: 12px 16px; font-size: 13px; font-weight: 400; color: #111827; font-family: 'Inter', sans-serif; max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHTML(desc)}">
            ${isDeleted ? `<span class="material-symbols-rounded" style="font-size:16px; color:#EF4444; margin-right:6px; vertical-align:middle;" title="Soft Deleted">block</span>` : ''}${escapeHTML(desc)}
          </td>
          <td style="padding: 12px 16px; font-size: 13px; font-weight: 400; color: #111827; font-family: 'Inter', sans-serif; white-space: nowrap;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span class="material-symbols-rounded" style="font-size:14px; color:#FF6A00;">label</span>
              <span>${escapeHTML(policyName)}</span>
            </div>
          </td>
          <!-- <td style="padding: 12px 16px; font-size: 13px; font-weight: 400; color: #6B7280; font-family: 'Inter', sans-serif; white-space: nowrap;">${escapeHTML(requesterName || '-')}</td> -->
          <td style="padding: 12px 16px; font-size: 13px; font-family: 'Inter', sans-serif; white-space: nowrap;">
            <span style="display:inline-flex; align-items:center; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:500; ${getBadgeStyles(processStatus, r.process_status_color)}">${escapeHTML(t_val(processStatus))}</span>
          </td>
          <td style="padding: 12px 16px; font-size: 13px; font-family: 'Inter', sans-serif; white-space: nowrap;">
            <span style="display:inline-flex; align-items:center; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:500; ${getBadgeStyles(approvalDisplay)}">${escapeHTML(t_val(approvalDisplay))}</span>
          </td>
          ${ratingCellHTML}
          <td style="padding: 12px 16px; font-size: 13px; font-weight: 400; color: #6B7280; font-family: 'Inter', sans-serif; white-space: nowrap;">${escapeHTML(createdDateOnly)}</td>
        </tr>
      `;
    }
    return '';
  }).join('');
}

window.toggleDashboardFilter = function (viewKey, filterKey, filterValue, checked) {
  if (!dashboardFilters[filterKey]) dashboardFilters[filterKey] = new Set();
  if (checked) {
    dashboardFilters[filterKey].add(filterValue);
  } else {
    dashboardFilters[filterKey].delete(filterValue);
    if (dashboardFilters[filterKey].size === 0) delete dashboardFilters[filterKey];
  }
  savePersistedFilters(viewKey);
  currentDashboardPage = 1;
  applyDashboardFilters(viewKey);
};

window.clearDashboardFilters = function (viewKey) {
  dashboardFilters = {};
  savePersistedFilters(viewKey);
  currentDashboardPage = 1;
  // Uncheck all checkboxes
  document.querySelectorAll('.dv-filter-option input[type="checkbox"]').forEach(cb => cb.checked = false);
  applyDashboardFilters(viewKey);
};

function applyDashboardFilters(viewKey) {
  const container = document.getElementById(`dv-cards-list-${viewKey}`);
  const pagination = document.getElementById(`dv-pagination-${viewKey}`);
  if (!container) return;

  const showDashboardActions = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(viewKey);

  const searchQuery = (moduleStates[viewKey]?.search || '').toLowerCase().trim();

  const filteredData = dashboardData.filter(r => rowMatchesDashboardFilters(viewKey, r, { searchQuery }));

  // Paginate
  const total = filteredData.length;
  const totalPages = Math.ceil(total / DASHBOARD_PAGE_SIZE) || 1;
  if (currentDashboardPage > totalPages) currentDashboardPage = totalPages;
  if (currentDashboardPage < 1) currentDashboardPage = 1;

  const start = (currentDashboardPage - 1) * DASHBOARD_PAGE_SIZE;
  const paginatedData = filteredData.slice(start, start + DASHBOARD_PAGE_SIZE);

  // Render cards
  if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(viewKey)) {
    const showRatingHeader = !['my_team', 'my_task', 'my_approval'].includes(viewKey);
    const colspanVal = showRatingHeader ? 7 : 6;
    const ratingHeaderHTML = showRatingHeader ? `<th style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #6B7280; text-align: left; font-family: 'Inter', sans-serif; border-bottom: 1px solid #E5E7EB;">${typeof t === 'function' ? t('col.rating', 'Rating') : 'Rating'}</th>` : '';
    const actionMenuHeaderHTML = showDashboardActions ? `<th style="width: 44px; padding: 12px 6px; text-align: center; border-bottom: 1px solid #E5E7EB;"></th>` : '';
    const actionHeaderHTML = showDashboardActions ? `<th style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #6B7280; text-align: center; font-family: 'Inter', sans-serif; border-bottom: 1px solid #E5E7EB;">${t('col.actions', 'Actions')}</th>` : '';
    const dateHeaderLabel = ['my_task', 'my_approval'].includes(viewKey) ? (typeof t === 'function' ? t('col.submit_date', 'Submit Date') : 'Submit Date') : (typeof t === 'function' ? t('col.created_date', 'Created Date') : 'Created Date');

    if (paginatedData.length === 0) {
      container.innerHTML = `<table class="data-table modern-table dv-table-container" style="width: 100%; border-collapse: collapse; background: #ffffff; font-family: 'Inter', sans-serif;"><tbody><tr><td colspan="${colspanVal}" style="padding:40px; text-align:center; color:var(--text-muted);"><div class="empty-state"><div class="empty-icon material-symbols-rounded">inbox</div><div class="empty-title">No requests found</div></div></td></tr></tbody></table>`;
    } else {
      container.innerHTML = `
        <table class="data-table modern-table dv-table-container" style="width: 100%; border-collapse: collapse; background: #ffffff; font-family: 'Inter', sans-serif;">
          <thead>
            <tr style="height: 48px; border-bottom: 1px solid #E5E7EB; background: #F8FAFC;">
              ${actionMenuHeaderHTML}
              <th style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #6B7280; text-align: left; font-family: 'Inter', sans-serif; border-bottom: 1px solid #E5E7EB;">${t('col.description', 'Description')}</th>
              <th style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #6B7280; text-align: left; font-family: 'Inter', sans-serif; border-bottom: 1px solid #E5E7EB;">${t('col.type', 'Type')}</th>
              <!-- <th style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #6B7280; text-align: left; font-family: 'Inter', sans-serif; border-bottom: 1px solid #E5E7EB;">Requester</th> -->
              <th style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #6B7280; text-align: left; font-family: 'Inter', sans-serif; border-bottom: 1px solid #E5E7EB;">${t('col.process_status', 'Process Status')}</th>
              <th style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #6B7280; text-align: left; font-family: 'Inter', sans-serif; border-bottom: 1px solid #E5E7EB;">${t('col.sr_status', 'SR Status')}</th>
              ${ratingHeaderHTML}
              <th style="padding: 12px 16px; font-size: 13px; font-weight: 600; color: #6B7280; text-align: left; font-family: 'Inter', sans-serif; border-bottom: 1px solid #E5E7EB;">${dateHeaderLabel}</th>
            </tr>
          </thead>
          <tbody>
            ${buildRequestCards(viewKey, paginatedData)}
          </tbody>
        </table>
      `;
    }
  } else {
    const cardsHTML = buildRequestCards(viewKey, paginatedData);
    container.innerHTML = Array.isArray(cardsHTML) ? cardsHTML.join('') : cardsHTML;
  }
  container.scrollTop = 0;

  // Update Status Cards dynamically based on filtered data
  const statusCardsHTML = buildStatusCards(viewKey, filteredData);
  updateGlobalStatusCards(statusCardsHTML);
  const statusContainer = document.querySelector(`#view-${viewKey} .dv-status-cards-outer`);
  if (statusContainer) {
    statusContainer.innerHTML = statusCardsHTML;
  }

  // Render pagination controls
  if (pagination) {
    if (['my_request', 'my_approval', 'my_task', 'my_team'].includes(viewKey)) {
      let paginationHTML = `
        <div style="font-size:13px; font-weight: 500; color: #6B7280; font-family: 'Inter', sans-serif;">
          Showing <strong style="color: #111827;">${start + 1}-${Math.min(start + DASHBOARD_PAGE_SIZE, total)}</strong> of <strong style="color: #111827;">${total}</strong> records
        </div>
        <div style="display: flex; gap: 8px; align-items: center; height: 48px;">
          <button class="btn" onclick="changeDashboardPage('${viewKey}', ${currentDashboardPage - 1})" ${currentDashboardPage <= 1 ? 'disabled' : ''} style="height: 36px !important; padding: 6px 12px !important; font-size: 13px !important; border: 1px solid #E5E7EB !important; border-radius: 6px !important; background: #FFFFFF !important; color: #374151 !important; font-weight: 500 !important; cursor: pointer; transition: all 0.2s ease;">${t('table.prev', 'Prev')}</button>
          
          ${Array.from({ length: totalPages }).map((_, i) => {
        const pageNum = i + 1;
        const isActive = pageNum === currentDashboardPage;
        if (totalPages > 5 && pageNum !== 1 && pageNum !== totalPages && Math.abs(pageNum - currentDashboardPage) > 1) {
          if (pageNum === 2 || pageNum === totalPages - 1) {
            return `<span style="color: #9CA3AF; padding: 0 4px;">...</span>`;
          }
          return '';
        }
        return `
              <button class="btn" onclick="changeDashboardPage('${viewKey}', ${pageNum})" style="height: 36px !important; width: 36px !important; padding: 0 !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; font-size: 13px !important; border: 1px solid ${isActive ? '#FF6A00' : '#E5E7EB'} !important; border-radius: 6px !important; background: ${isActive ? '#FFF1E8' : '#FFFFFF'} !important; color: ${isActive ? '#FF6A00' : '#374151'} !important; font-weight: ${isActive ? '600' : '500'} !important; cursor: pointer; transition: all 0.2s ease;">${pageNum}</button>
            `;
      }).join('')}
          
          <button class="btn" onclick="changeDashboardPage('${viewKey}', ${currentDashboardPage + 1})" ${currentDashboardPage >= totalPages ? 'disabled' : ''} style="height: 36px !important; padding: 6px 12px !important; font-size: 13px !important; border: 1px solid #E5E7EB !important; border-radius: 6px !important; background: #FFFFFF !important; color: #374151 !important; font-weight: 500 !important; cursor: pointer; transition: all 0.2s ease;">${t('table.next', 'Next')}</button>
        </div>
      `;
      pagination.innerHTML = paginationHTML;
      pagination.style.background = '#FFFFFF';
      pagination.style.borderTop = '1px solid #E5E7EB';
      pagination.style.padding = '12px 16px';
    } else {
      pagination.innerHTML = `
        <div style="font-size:12px; color: var(--text-muted);">
          Page <strong style="color: var(--text-primary);">${currentDashboardPage}</strong> of <strong>${totalPages}</strong>
          <span style="margin: 0 8px;">|</span> Total <strong>${total}</strong> records
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-outline btn-sm" onclick="changeDashboardPage('${viewKey}', ${currentDashboardPage - 1})" ${currentDashboardPage <= 1 ? 'disabled' : ''}>Prev</button>
          <button class="btn btn-outline btn-sm" onclick="changeDashboardPage('${viewKey}', ${currentDashboardPage + 1})" ${currentDashboardPage >= totalPages ? 'disabled' : ''}>Next</button>
        </div>
      `;
    }
  }

  // Faceted Search: Update Dropdown Filter counts dynamically
  const filterInputs = document.querySelectorAll(`#view-${viewKey} .dv-filter-option input`);
  if (filterInputs.length > 0) {
    const countsByFilterKey = {};
    const filterKeys = [...new Set(Array.from(filterInputs).map(input => input.dataset.filterKey).filter(Boolean))];
    filterKeys.forEach(filterKey => {
      const counts = {};
      dashboardData.forEach(r => {
        if (!rowMatchesDashboardFilters(viewKey, r, { searchQuery, excludeFilterKey: filterKey })) return;
        const value = getDashboardFilterValue(viewKey, r, filterKey);
        const values = Array.isArray(value) ? value : [value];
        values.forEach(v => {
          const key = String(v);
          counts[key] = (counts[key] || 0) + 1;
        });
      });
      countsByFilterKey[filterKey] = counts;
    });

    filterInputs.forEach(input => {
      const key = input.dataset.filterKey;
      const val = input.dataset.filterValue;
      const newCount = countsByFilterKey[key]?.[String(val)] || 0;
      const countEl = input.parentElement.querySelector('.dv-filter-count');
      if (countEl) countEl.textContent = formatNumber(newCount);
    });
  }
}

window.changeDashboardPage = function (viewKey, page) {
  currentDashboardPage = page;
  applyDashboardFilters(viewKey);
};

const debouncedFilterDashboardTable = debounce((viewKey, query) => {
  if (!moduleStates[viewKey]) moduleStates[viewKey] = {};
  moduleStates[viewKey].search = query;
  moduleStates[viewKey].serverSearch = query.trim();
  currentDashboardPage = 1;
  savePersistedFilters(viewKey);
  loadDashboardView(viewKey);
}, 400);

window.filterDashboardTable = function (viewKey, query) {
  debouncedFilterDashboardTable(viewKey, query);
};

window.triggerDashboardGlobalSearch = function (viewKey, query) {
  if (!moduleStates[viewKey]) moduleStates[viewKey] = {};
  moduleStates[viewKey].serverSearch = query;
  savePersistedFilters(viewKey);
  loadDashboardView(viewKey);
};

// Fix 1: Track table scroll position
document.addEventListener('scroll', (e) => {
  if (currentView === 'table' && currentModule) {
    if (e.target.classList && e.target.classList.contains('table-wrapper')) {
      if (!moduleStates[currentModule]) moduleStates[currentModule] = {};
      moduleStates[currentModule].scrollTop = e.target.scrollTop;
    }
  }
}, true);

window.toggleSelectAllRows = function (moduleKey, selectAllCb) {
  const checkboxes = document.querySelectorAll('#tbody-' + moduleKey + ' .row-bulk-checkbox');
  checkboxes.forEach(cb => {
    cb.checked = selectAllCb.checked;
  });
  handleRowCheckboxChange(moduleKey);
};

window.handleRowCheckboxChange = async function (moduleKey) {
  const checkboxes = document.querySelectorAll('#tbody-' + moduleKey + ' .row-bulk-checkbox:checked');
  const ids = Array.from(checkboxes).map(cb => cb.dataset.pk);

  // 1. Bulk edit button handling (legacy)
  const bulkEditBtn = document.getElementById('bulk-edit-btn');
  if (bulkEditBtn) {
    if (checkboxes.length > 0 && ['permissions', 'exception_rules', 'action_rules'].includes(moduleKey)) {
      bulkEditBtn.style.display = 'inline-flex';
      bulkEditBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size:14px; margin-right:4px;">edit_note</span> Bulk Edit (${checkboxes.length})`;
    } else {
      bulkEditBtn.style.display = 'none';
    }
  }

  // 2. Bulk actions container handling
  let container = document.getElementById(`bulk-actions-container-${moduleKey}`);
  if (!container) {
    const actionsWrapper = document.getElementById(`table-actions-${moduleKey}`);
    if (actionsWrapper) {
      container = document.createElement('div');
      container.id = `bulk-actions-container-${moduleKey}`;
      container.className = 'bulk-actions-container';
      container.style.display = 'none';
      container.style.alignItems = 'center';
      container.style.gap = '8px';
      actionsWrapper.insertBefore(container, actionsWrapper.firstChild);
    }
  }

  if (container) {
    if (ids.length > 0) {
      container.style.display = 'inline-flex';
      container.innerHTML = `
        <span class="material-symbols-rounded" style="font-size:14px; animation:spin 0.8s linear infinite; color: var(--text-muted);">sync</span>
        <span style="font-size: 11px; color: var(--text-muted);">Loading actions...</span>
      `;

      try {
        const resolvedTable = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey) ? 'request' : moduleKey;
        const promises = ids.map(id => apiGet(`/actions/${resolvedTable}/${id}?view=${moduleKey}`).catch(() => []));
        const results = await Promise.all(promises);

        const actionIdsLists = results.map(list => (Array.isArray(list) ? list.map(a => a.action_id || a.id) : []));
        let commonActionIds = [];
        if (actionIdsLists.length > 0) {
          commonActionIds = actionIdsLists[0].filter(actId => actionIdsLists.every(list => list.includes(actId)));
        }

        const firstList = results[0] || [];
        const commonActions = firstList.filter(a => {
          const actionId = a.action_id || a.id;
          if (['allocate_contract', 'allocate_invoice', 'split_payment'].includes(actionId)) return false;
          return commonActionIds.includes(actionId);
        });

        let actionsHTML = '';
        if (commonActions.length > 0) {
          actionsHTML = commonActions.map(act => {
            const actionId = act.action_id || act.id;
            const label = (typeof t === 'function') ? t('action.' + actionId, act.label || act.display_name || act.name) : (act.label || act.display_name || act.name);
            const color = act.color || '#3B82F6';
            return `
              <button class="btn btn-sm" style="background: ${color}; color: white; border: none; display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 12px; border-radius: 6px; font-size: 12px; font-weight: 500; cursor: pointer; transition: opacity 0.2s;" onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'" onclick="executeBulkAction('${moduleKey}', '${actionId}', ${JSON.stringify(ids).replace(/"/g, '&quot;')})">
                ${act.icon || ''}
                <span>${escapeHTML(label)} (${ids.length})</span>
              </button>
            `;
          }).join('');
        }

        if (['contract', 'invoice', 'payment'].includes(moduleKey)) {
          const allocateActionId = moduleKey === 'payment' ? 'split_payment' : `allocate_${moduleKey}`;
          if (window.isActionAllowed(moduleKey, allocateActionId)) {
            actionsHTML += `
              <button class="btn btn-sm" style="background: #2563EB; color: white; border: none; display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 12px; border-radius: 6px; font-size: 12px; font-weight: 500; cursor: pointer; transition: opacity 0.2s;" onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'" onclick="openBulkAllocateProgramModal('${moduleKey}', ${JSON.stringify(ids).replace(/"/g, '&quot;')})">
                <span class="material-symbols-rounded" style="font-size:15px; color: white;">more_vert</span>
                <span>Quick Allocate (${ids.length})</span>
              </button>
            `;
          }
        }

        if (window.isActionAllowed(moduleKey, 'delete')) {
          actionsHTML += `
            <button class="btn btn-sm" style="background: #EF4444; color: white; border: none; display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 12px; border-radius: 6px; font-size: 12px; font-weight: 500; cursor: pointer; transition: opacity 0.2s;" onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'" onclick="deleteSelected('${moduleKey}', ${JSON.stringify(ids).replace(/"/g, '&quot;')})">
              <span class="material-symbols-rounded" style="font-size:15px; color: white;">delete_sweep</span>
              <span>Delete (${ids.length})</span>
            </button>
          `;
          const isSuperAdmin = authUser && authUser.role && authUser.role.toUpperCase() === 'SUPER ADMIN';
          if (isSuperAdmin) {
            actionsHTML += `
              <button class="btn btn-sm" style="background: #FFF5F5; border: 1px solid #FECACA; color: #EF4444; display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 12px; border-radius: 6px; font-size: 12px; font-weight: 700; cursor: pointer; transition: opacity 0.2s;" onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'" onclick="deleteSelected('${moduleKey}', ${JSON.stringify(ids).replace(/"/g, '&quot;')}, true)">
                <span class="material-symbols-rounded" style="font-size:15px; color: #EF4444;">delete_forever</span>
                <span>Hard Delete (${ids.length})</span>
              </button>
            `;
          }
        }

        if (actionsHTML) {
          container.innerHTML = actionsHTML;
        } else {
          container.innerHTML = `<span style="font-size: 11px; color: var(--text-muted);">Không có hành động chung khả dụng</span>`;
        }
      } catch (err) {
        console.error("Error loading bulk actions:", err);
        container.innerHTML = `<span style="font-size: 11px; color: var(--accent-red);">Lỗi tải hành động</span>`;
      }
    } else {
      container.style.display = 'none';
      container.innerHTML = '';
    }
  }
};

window.executeBulkAction = async function (moduleKey, actionId, ids) {
  const label = (typeof t === 'function') ? t('action.' + actionId, actionId) : actionId;
  showCustomConfirm(
    'Xác nhận hành động',
    `Bạn có chắc chắn muốn thực hiện hành động "${label}" cho ${ids.length} dòng đã chọn?`,
    'Thực hiện',
    async () => {
      showToast(`Đang thực hiện hành động cho ${ids.length} dòng...`, 'info');

      const resolvedTable = ['my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey) ? 'request' : moduleKey;
      let successCount = 0;
      let failCount = 0;
      let lastError = '';

      for (const id of ids) {
        try {
          await apiPost('/actions/execute', {
            action_id: actionId,
            table_name: resolvedTable,
            record_id: id,
            view: moduleKey
          });
          successCount++;
        } catch (e) {
          failCount++;
          lastError = e.message;
        }
      }

      if (failCount === 0) {
        showToast(`Đã thực hiện thành công "${label}" cho ${successCount} dòng!`, 'success');
      } else {
        showToast(`Đã thực hiện cho ${successCount} dòng thành công, ${failCount} dòng thất bại. Lỗi cuối: ${lastError}`, 'warning');
      }

      applyAllFilters(moduleKey);

      const selectAll = document.getElementById('bulk-select-all');
      if (selectAll) selectAll.checked = false;
      const checkboxes = document.querySelectorAll('#tbody-' + moduleKey + ' .row-bulk-checkbox');
      checkboxes.forEach(cb => cb.checked = false);
      handleRowCheckboxChange(moduleKey);
    }
  );
};


async function buildBulkEditFormHTML(moduleKey) {
  const mod = MODULES[moduleKey];
  const targetFields = mod.fields.filter(f => ['levels', 'positions', 'roles', 'exceptions', 'display', 'display_name'].includes(f.key));

  let html = '<div class="form-grid" style="display: grid; gap: 16px;">';

  for (const field of targetFields) {
    if (field.key === 'display') {
      html += `
        <div class="form-group" style="border: 1px solid var(--border); border-radius: 8px; padding: 12px; background: rgba(255,255,255,0.02);">
          <label style="display: flex; align-items: center; justify-content: space-between; font-weight: 600; margin-bottom: 8px;">
            <span>${field.label}</span>
          </label>
          <select id="bulk-select-${field.key}" name="bulk-${field.key}" class="form-select" style="width: 100%; outline: none;">
            <option value="">-- Keep current (Không thay đổi) --</option>
            <option value="true">Active (Show)</option>
            <option value="false">Inactive (Hide)</option>
          </select>
        </div>
      `;
      continue;
    }

    if (field.key === 'display_name') {
      html += `
        <div class="form-group" style="border: 1px solid var(--border); border-radius: 8px; padding: 12px; background: rgba(255,255,255,0.02);">
          <label style="display: flex; align-items: center; justify-content: space-between; font-weight: 600; margin-bottom: 8px;">
            <span>${field.label}</span>
          </label>
          <input type="text" id="bulk-input-${field.key}" name="bulk-${field.key}" class="form-input" style="width: 100%; outline: none;" placeholder="-- Keep current (Không thay đổi) --" />
        </div>
      `;
      continue;
    }

    html += `
      <div class="form-group" style="border: 1px solid var(--border); border-radius: 8px; padding: 12px; background: rgba(255,255,255,0.02);">
        <label style="display: flex; align-items: center; justify-content: space-between; font-weight: 600; margin-bottom: 8px;">
          <span>${field.label}</span>
          <span style="display:flex;gap:6px;">
            <a href="#" onclick="event.preventDefault(); document.querySelectorAll('input[name=\\'bulk-multi-${field.key}\\']').forEach(cb => cb.checked = true);" style="font-size:10px;color:var(--accent);text-decoration:none;">Chọn tất cả</a>
            <a href="#" onclick="event.preventDefault(); document.querySelectorAll('input[name=\\'bulk-multi-${field.key}\\']').forEach(cb => cb.checked = false);" style="font-size:10px;color:var(--text-muted);text-decoration:none;">Bỏ chọn</a>
          </span>
        </label>
        <div id="bulk-container-${field.key}" style="max-height: 150px; overflow-y: auto; padding: 4px; border: 1px dashed var(--border); border-radius: 6px;">
    `;

    let opts = [];
    if (field.staticOptions) {
      field.optionValue = field.optionValue || 'value';
      field.optionLabel = field.optionLabel || 'label';
      opts.push(...field.staticOptions.map(o => ({
        [field.optionValue]: typeof o === 'object' ? o.value : o,
        [field.optionLabel]: typeof o === 'object' ? (o.label || o.value) : o
      })));
    }
    if (field.optionsFrom) {
      opts = opts.concat(await getSelectOptions(field.optionsFrom));
    } else if (field.options) {
      opts = opts.concat(field.options.map(o => ({ [field.key]: o, label: o })));
      field.optionValue = field.key;
      field.optionLabel = 'label';
    }

    const uniqueOpts = [];
    const seen = new Set();
    opts.forEach(o => {
      let ov = String(o[field.optionValue]).trim().replace(/^\[|\]$/g, '');
      if (ov.toLowerCase() === 'staff') ov = 'Staff';
      const ovLower = ov.toLowerCase();
      if (ov && !seen.has(ovLower) && ovLower !== 'null' && ovLower !== 'undefined') {
        seen.add(ovLower);
        o[field.optionValue] = ov;
        if (field.optionLabel && o[field.optionLabel]) o[field.optionLabel] = ov;
        uniqueOpts.push(o);
      }
    });

    const optStr = uniqueOpts.map(o => {
      const ov = String(o[field.optionValue]);
      const ol = o[field.optionLabel] || ov;
      return `
        <label style="display:flex;align-items:center;gap:6px;font-size:11px;cursor:pointer;margin-bottom:4px;padding:2px 4px;border-radius:4px;" onmouseover="this.style.background='var(--bg-hover)'" onmouseout="this.style.background='transparent'">
          <input type="checkbox" name="bulk-multi-${field.key}" value="${ov}" style="width:14px;height:14px;cursor:pointer;accent-color:var(--accent);" />
          <span>${ol}</span>
        </label>
      `;
    }).join('');

    if (uniqueOpts.length === 0) {
      html += '<div style="color:var(--text-muted);font-size:11px;padding:8px;">Không có dữ liệu</div>';
    } else {
      html += optStr;
    }

    html += `
        </div>
      </div>
    `;
  }

  html += '<div style="font-size:10px;color:var(--text-muted);margin-top:4px;padding:4px 8px;background:var(--bg-hover);border-radius:6px;">💡 Chỉ những nhóm có ít nhất 1 giá trị được chọn mới được cập nhật. Các nhóm không chọn sẽ giữ nguyên.</div>';
  html += '</div>';
  return html;
}

window.openBulkEditModal = async function (moduleKey) {
  const checkedCbs = document.querySelectorAll('.row-bulk-checkbox:checked');
  const ids = Array.from(checkedCbs).map(cb => cb.getAttribute('data-pk'));

  if (ids.length === 0) {
    showToast('Vui lòng chọn ít nhất một bản ghi để chỉnh sửa hàng loạt.', 'error');
    return;
  }

  document.getElementById('form-modal-title').textContent = `Bulk Edit ${ids.length} Records`;
  const body = await buildBulkEditFormHTML(moduleKey);
  document.getElementById('form-modal-body').innerHTML = body;
  initializeSearchableDropdowns(document.getElementById('form-modal-body'));

  // Restore default buttons
  setFormModalButtons(moduleKey, null);

  submitCallback = () => submitBulkEdit(moduleKey, ids);
  openModal('form-modal');
};

window.submitBulkEdit = async function (moduleKey, ids) {
  const mod = MODULES[moduleKey];
  const saveBtn = document.getElementById('form-modal-save');
  saveBtn.disabled = true;
  saveBtn.textContent = t('form.saving', 'Saving...');

  const fieldsToApply = {};
  const targetFields = ['levels', 'positions', 'roles', 'exceptions', 'display', 'display_name'];

  for (const key of targetFields) {
    if (key === 'display') {
      const selectEl = document.getElementById(`bulk-select-${key}`);
      if (selectEl && selectEl.value !== '') {
        fieldsToApply[key] = selectEl.value === 'true';
      }
      continue;
    }
    if (key === 'display_name') {
      const inputEl = document.getElementById(`bulk-input-${key}`);
      if (inputEl && inputEl.value.trim() !== '') {
        fieldsToApply[key] = inputEl.value.trim();
      }
      continue;
    }
    const checkboxes = document.querySelectorAll(`input[name="bulk-multi-${key}"]:checked`);
    if (checkboxes.length > 0) {
      const selectedVals = Array.from(checkboxes).map(cb => cb.value);
      fieldsToApply[key] = selectedVals;
    }
  }

  if (Object.keys(fieldsToApply).length === 0) {
    showToast('Vui lòng chọn ít nhất một giá trị trong bất kỳ nhóm nào để áp dụng thay đổi.', 'error');
    saveBtn.disabled = false;
    saveBtn.textContent = t('form.save', 'Save');
    return;
  }

  try {
    const updatePromises = ids.map(async (id) => {
      const getEndpoint = getRecordEndpoint(moduleKey, id);

      const record = await apiGet(getEndpoint);
      const payload = { ...record };

      for (const [key, selectedVals] of Object.entries(fieldsToApply)) {
        if (moduleKey === 'permissions') {
          payload[key] = selectedVals;
        } else if (key === 'display') {
          payload[key] = selectedVals;
        } else if (key === 'display_name') {
          payload[key] = selectedVals;
        } else {
          payload[key] = selectedVals.length > 0 ? selectedVals.map(v => `[${v}]`).join(', ') : null;
        }
      }

      delete payload.created_by;
      delete payload.created_date;
      delete payload.updated_by;
      delete payload.updated_date;

      const putEndpoint = getRecordEndpoint(moduleKey, id);

      await apiPut(putEndpoint, payload);
    });

    await Promise.all(updatePromises);

    closeModal('form-modal');
    showToast(`Đã cập nhật hàng loạt ${ids.length} bản ghi thành công!`, 'success');

    delete selectCache[moduleKey];
    await refreshTableData(moduleKey, true);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = t('form.save', 'Save');
  }
};

// ============================================================
// SETUP WIZARD & TRAINING DASHBOARD
// ============================================================
window.loadSetupView = async function () {
  currentModule = 'setup';
  currentView = 'setup';

  // Update nav UI directly (deactivate all except setup)
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.id === 'nav-setup');
  });

  // Update topbar title & subtitle
  const titleEl = document.getElementById('topbar-title');
  if (titleEl) titleEl.textContent = t('setup.title', 'Setup Wizard & Training Dashboard');
  const subtitleEl = document.getElementById('topbar-subtitle');
  if (subtitleEl) {
    subtitleEl.textContent = t('setup.subtitle', 'Thiết lập dữ liệu ban đầu để kích hoạt hệ thống');
    subtitleEl.style.display = 'block';
  }

  // Clear custom actions
  const actionsEl = document.getElementById('topbar-actions-custom');
  if (actionsEl) actionsEl.innerHTML = '';

  // Hide tabs bar & status cards
  updateGlobalStatusCards('');
  const tabsBar = document.getElementById('tabs-bar');
  if (tabsBar) tabsBar.style.display = 'none';

  // Render the setup view contents
  await renderSetupContent();
};

window.renderSetupContent = async function () {
  const contentEl = document.getElementById('content');
  if (!contentEl) return;

  contentEl.innerHTML = `
    <div style="padding: 40px; text-align: center; color: white;">
      <div class="spinner" style="margin: 0 auto 12px;"></div> ${t('setup.loading', 'Đang tải thông tin thiết lập...')}
    </div>
  `;

  let setupStatus;
  try {
    setupStatus = await apiGet('/system-setup/status');
    window.setupCompleted = setupStatus.setupCompleted;
    window.setupTableCounts = setupStatus.tableCounts;
  } catch (err) {
    contentEl.innerHTML = `
      <div style="padding: 40px; text-align: center; color: var(--accent-red);">
        <span class="material-symbols-rounded" style="font-size:43px;">error</span>
        <div style="font-size:14px; font-weight: 600; margin-top: 10px;">${t('setup.error_load', 'Lỗi tải dữ liệu trạng thái setup')}</div>
        <div style="font-size:12px; margin-top: 5px;">${escapeHTML(err.message)}</div>
      </div>
    `;
    return;
  }

  const counts = window.setupTableCounts || {};

  const steps = [
    {
      key: 'my_company',
      title: t('setup.step.my_company.title', '1. My Company (Công ty của bạn)'),
      desc: t('setup.step.my_company.desc', 'Thông tin công ty nội bộ (Tên ngắn, Tên đầy đủ, Mã số thuế, Website, Địa chỉ, Quốc gia...)'),
      dep: t('setup.step.my_company.dep', 'Bắt đầu ở đây. Cần thiết cho Nhân sự và Quy trình.'),
      icon: '🏢',
      count: counts.my_company || 0,
      req: true
    },
    {
      key: 'my_location',
      title: t('setup.step.my_location.title', '2. Locations (Địa điểm)'),
      desc: t('setup.step.my_location.desc', 'Danh sách địa điểm làm việc/văn phòng của công ty.'),
      dep: t('setup.step.my_location.dep', 'Yêu cầu: My Company.'),
      icon: 'location_on',
      count: counts.my_location || 0,
      req: false
    },
    {
      key: 'department',
      title: t('setup.step.department.title', '3. Departments (Phòng ban)'),
      desc: t('setup.step.department.desc', 'Danh sách phòng ban/đội nhóm thuộc các công ty.'),
      dep: t('setup.step.department.dep', 'Yêu cầu: My Company.'),
      icon: 'account_tree',
      count: counts.department || 0,
      req: false
    },
    {
      key: 'employee',
      title: t('setup.step.employee.title', '4. Employees (Nhân viên)'),
      desc: t('setup.step.employee.desc', 'Danh sách nhân viên, tài khoản email, chức vụ, phòng ban, người quản lý trực tiếp.'),
      dep: t('setup.step.employee.dep', 'Yêu cầu: My Company (để liên kết company_id).'),
      icon: 'group',
      count: counts.employee || 0,
      req: true
    },
    {
      key: 'policy',
      title: t('setup.step.policy.title', '5. Process (Quy trình phê duyệt)'),
      desc: t('setup.step.policy.desc', 'Quy trình xét duyệt yêu cầu (SR), chỉ định người phê duyệt Tier 1, 2, 3 và chủ sở hữu.'),
      dep: t('setup.step.policy.dep', 'Yêu cầu: Employee (để chọn người phê duyệt).'),
      icon: 'policy',
      count: counts.policy_and_program || 0,
      req: false
    },
    {
      key: 'account',
      title: t('setup.step.account.title', '6. Account (Tài khoản Giao dịch)'),
      desc: t('setup.step.account.desc', 'Danh sách tài khoản ngân hàng, ví/quỹ tiền mặt của công ty để quản lý dòng tiền.'),
      dep: t('setup.step.account.dep', 'Yêu cầu: My Company, Employee.'),
      icon: 'account_balance',
      count: counts.account || 0,
      req: false
    },
    {
      key: 'company',
      title: t('setup.step.company.title', '7. Customer / Supplier (Khách hàng & Nhà cung cấp)'),
      desc: t('setup.step.company.desc', 'Danh sách các công ty đối tác, nhà cung cấp, khách hàng giao dịch bên ngoài.'),
      dep: t('setup.step.company.dep', 'Bảng độc lập. Có thể import bất kỳ lúc nào.'),
      icon: 'corporate_fare',
      count: counts.company || 0,
      req: false
    },
    {
      key: 'contact',
      title: t('setup.step.contact.title', '8. Contacts (Người liên hệ đối tác)'),
      desc: t('setup.step.contact.desc', 'Thông tin liên hệ của nhân sự thuộc các công ty đối tác bên ngoài.'),
      dep: t('setup.step.contact.dep', 'Yêu cầu: Customer / Supplier.'),
      icon: 'contacts',
      count: counts.contact || 0,
      req: false
    },
    {
      key: 'service',
      title: t('setup.step.service.title', '9. Services (Dịch vụ)'),
      desc: t('setup.step.service.desc', 'Các gói dịch vụ công ty cung cấp hoặc sử dụng (Subscription, bảo trì, hỗ trợ...).'),
      dep: t('setup.step.service.dep', 'Yêu cầu: Employee.'),
      icon: 'settings_suggest',
      count: counts.service || 0,
      req: false
    },
    {
      key: 'asset',
      title: t('setup.step.asset.title', '10. Assets (Tài sản văn phòng)'),
      desc: t('setup.step.asset.desc', 'Danh sách trang thiết bị, máy móc công ty sở hữu, kèm theo người quản lý/sử dụng.'),
      dep: t('setup.step.asset.dep', 'Yêu cầu: Employee.'),
      icon: 'inventory_2',
      count: counts.asset || 0,
      req: false
    }
  ];

  const totalSteps = steps.length;
  const completedSteps = steps.filter(s => s.count > 0).length;
  const coreCompleted = (counts.my_company > 0 && counts.employee > 0);

  let html = `
    <div class="detail-scroll" style="max-width: 1200px; margin: 0 auto; width: 100%;">
      <!-- Welcome Banner -->
      <div style="background: linear-gradient(135deg, rgba(15, 23, 42, 0.75) 0%, rgba(30, 41, 59, 0.75) 100%); border: 1px solid rgba(255,255,255,0.1); border-radius: var(--radius); padding: 24px; margin-bottom: 24px; color: white; backdrop-filter: blur(10px); box-shadow: var(--shadow);">
        <h2 style="font-size:20px; font-weight: 700; margin-bottom: 8px; display: flex; align-items: center; gap: 10px;">
          <span class="material-symbols-rounded" style="color: #f97316; font-size:27px;">auto_awesome</span>
          ${t('setup.title', 'TeraX App Setup Wizard & Training')}
        </h2>
        <p style="font-size:12.5px; line-height: 1.6; color: var(--text-light-muted); max-width: 900px; margin-bottom: 16px;">
          ${t('setup.desc', 'Hệ thống đang chạy ở chế độ cấu hình ban đầu. Bạn cần thiết lập dữ liệu mẫu hoặc thông tin thực tế cho các bảng chính của doanh nghiệp trước khi bắt đầu sử dụng app. Vui lòng tải các file Excel mẫu (.xlsx) bên dưới, điền dữ liệu theo các cột định sẵn và tải lên hệ thống.')}
        </p>
        <div style="display: flex; gap: 16px; align-items: center; flex-wrap: wrap; font-size:12px;">
          <div style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.1); padding: 8px 16px; border-radius: 20px; display: flex; align-items: center; gap: 8px;">
            <span class="material-symbols-rounded" style="color: #3b82f6; font-size:16px;">info</span>
            <span>${t('setup.req_rule', 'Quy định bắt buộc: Cần tối thiểu dữ liệu My Company và Employees.')}</span>
          </div>
          
          <button class="btn btn-outline" style="color: #f43f5e; border-color: rgba(244,63,94,0.3); background: rgba(244,63,94,0.05); padding: 6px 12px; font-size:11px;" onclick="resetSetupStatusDev()">
            <span class="material-symbols-rounded" style="font-size:14px;">restart_alt</span> ${t('setup.reset_dev', 'Khôi phục chế độ Setup (Dev)')}
          </button>
        </div>
      </div>

      <!-- Grid of Cards -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; margin-bottom: 30px;">
  `;

  steps.forEach(s => {
    const isCompleted = s.count > 0;
    const statusText = isCompleted ? t('setup.imported', 'Đã nhập ({{count}} dòng)').replace('{{count}}', s.count) : t('setup.no_data', 'Chưa có dữ liệu');
    const statusColor = isCompleted ? 'var(--accent-green)' : 'var(--text-muted)';
    const iconClass = s.icon.length > 2 ? 'material-symbols-rounded' : '';
    const reqBadge = s.req ? `<span style="background: rgba(239, 68, 68, 0.15); color: var(--accent-red); font-size:9px; padding: 2px 6px; border-radius: 4px; font-weight: 600; margin-left: 8px;">${t('setup.required_badge', 'BẮT BUỘC')}</span>` : '';

    html += `
      <div style="background: var(--bg-card); border: 1px solid ${isCompleted ? 'rgba(22, 163, 74, 0.3)' : 'var(--border)'}; border-radius: var(--radius); padding: 20px; display: flex; flex-direction: column; gap: 14px; position: relative; box-shadow: var(--shadow-sm); backdrop-filter: blur(10px); transition: all 0.2s ease;">
        
        <!-- Header Info -->
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div style="display:flex; align-items:center; gap:10px;">
            <div style="width:40px; height:40px; border-radius:10px; background: ${isCompleted ? 'rgba(22, 163, 74, 0.1)' : 'rgba(255, 255, 255, 0.15)'}; border: 1px solid ${isCompleted ? 'rgba(22, 163, 74, 0.2)' : 'var(--border-light)'}; display:flex; align-items:center; justify-content:center;">
              <span class="${iconClass}" style="font-size:18px; color: ${isCompleted ? 'var(--accent-green)' : 'var(--accent)'};">${s.icon}</span>
            </div>
            <div>
              <div style="font-size:13px; font-weight: 700; color: var(--text-primary); display:flex; align-items:center; flex-wrap:wrap;">
                ${s.title}
                ${reqBadge}
              </div>
              <div style="font-size:10px; color: ${statusColor}; font-weight: 600; margin-top: 2px; display: flex; align-items: center; gap: 4px;">
                <span style="display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: ${statusColor};"></span>
                ${statusText}
              </div>
            </div>
          </div>
        </div>

        <!-- Description -->
        <p style="font-size:11.5px; color: var(--text-secondary); line-height: 1.5; flex: 1;">
          ${s.desc}
        </p>

        <!-- Dependencies -->
        <div style="font-size:10.5px; background: rgba(0,0,0,0.03); border: 1px solid rgba(0,0,0,0.05); padding: 8px 10px; border-radius: 8px; color: var(--text-muted); display:flex; align-items:center; gap:6px;">
          <span class="material-symbols-rounded" style="font-size:13px;">link</span>
          <span style="font-style: italic;">${s.dep}</span>
        </div>

        <!-- Actions -->
        <div style="display: flex; gap: 8px; margin-top: auto; border-top: 1px solid var(--border-light); padding-top: 12px;">
          <button class="btn btn-secondary btn-sm" style="flex: 1; justify-content: center;" onclick="downloadSetupTemplate('${s.key}')">
            <span class="material-symbols-rounded" style="font-size:14px;">download</span> ${t('setup.template', 'Mẫu')}
          </button>
          
          <button class="btn btn-primary btn-sm" style="flex: 1; justify-content: center; background: ${isCompleted ? 'rgba(22, 163, 74, 0.15)' : 'var(--accent)'}; color: ${isCompleted ? 'var(--accent-green)' : 'white'}; border: ${isCompleted ? '1px solid rgba(22, 163, 74, 0.3)' : 'none'};" onclick="document.getElementById('setup-file-input-${s.key}').click()">
            <span class="material-symbols-rounded" style="font-size:14px;">upload</span> ${isCompleted ? t('setup.reupload', 'Tải lại') : t('setup.upload', 'Tải lên')}
          </button>
          <input type="file" id="setup-file-input-${s.key}" accept=".xlsx,.csv" onchange="importSetupFile(event, '${s.key}')" style="display:none;" />
        </div>
      </div>
    `;
  });

  const progressStatusText = t('setup.completed_status', 'Hoàn thành: {{completed}} / {{total}} bảng dữ liệu.')
    .replace('{{completed}}', completedSteps)
    .replace('{{total}}', totalSteps);

  const reqStatusText = coreCompleted
    ? t('setup.min_met', '🟢 Đã đủ điều kiện tối thiểu để kích hoạt dùng thử!')
    : t('setup.min_not_met', '🔴 Cần hoàn thành ít nhất My Company và Employees.');

  html += `
      </div>

      <!-- Sticky Setup Progress & Complete Action -->
      <div style="background: linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 41, 59, 0.8) 100%); border: 1px solid rgba(255,255,255,0.1); border-radius: var(--radius); padding: 20px; display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; box-shadow: var(--shadow); color: white; backdrop-filter: blur(10px);">
        <div>
          <div style="font-size:14px; font-weight: 700; margin-bottom: 6px; display: flex; align-items: center; gap: 8px;">
            <span class="material-symbols-rounded" style="color: #fbbf24; font-size:18px;">progress_activity</span>
            ${t('setup.progress', 'Tiến trình thiết lập hệ thống')}
          </div>
          <div style="font-size:12px; color: var(--text-light-muted);">
            ${progressStatusText} 
            ${reqStatusText}
          </div>
        </div>
        
        <div style="display: flex; align-items: center; gap: 16px;">
          <button class="btn btn-primary" id="btn-start-trial" style="padding: 12px 24px; font-size:13.5px; border-radius: var(--radius); gap: 10px; background: ${coreCompleted ? 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)' : '#475569'}; cursor: ${coreCompleted ? 'pointer' : 'not-allowed'}; box-shadow: ${coreCompleted ? '0 8px 20px rgba(234, 88, 12, 0.3)' : 'none'}; border: none;" ${coreCompleted ? '' : 'disabled'} onclick="completeSetupWizard()">
            <span class="material-symbols-rounded" style="font-size:18px;">rocket_launch</span>
            🚀 ${t('setup.start_app', 'Bắt đầu dùng thử App')}
          </button>
        </div>
      </div>
    </div>
  `;

  contentEl.innerHTML = html;
};

window.downloadSetupTemplate = function (moduleKey) {
  let configKey = moduleKey;
  const mod = MODULES[configKey];
  if (!mod) return;

  const headers = mod.fields
    .filter(f => !f.section && f.key && f.type !== 'file' && !f.hidden)
    .map(f => f.key);

  if (headers.length === 0) {
    showToast('Không tìm thấy trường cấu hình cho bảng này.', 'warning');
    return;
  }

  const worksheet = XLSX.utils.json_to_sheet([{}], { header: headers });
  const workbook = XLSX.utils.book_new();
  const sheetName = mod.label.substring(0, 30);
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const filename = `${moduleKey}_template.xlsx`;
  XLSX.writeFile(workbook, filename);
  showToast(`Đã tải xuống mẫu Excel: ${filename}`, 'success');
};

window.importSetupFile = async function (event, moduleKey) {
  const file = event.target.files[0];
  if (!file) return;

  showToast(t('toast.parsing_file', 'Đang phân tích...'), 'info');

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

      let jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (jsonData.length === 0) {
        showToast(t('toast.empty_file', 'Tệp trống.'), 'warning');
        return;
      }

      showToast(t('toast.importing', 'Đang nhập {{count}} bản ghi...').replace('{{count}}', jsonData.length), 'info');

      let tableName = moduleKey;
      if (moduleKey === 'policy') tableName = 'policy_and_program';

      const bulkEndpoint = `/table/${tableName}/bulk`;
      const res = await apiPost(bulkEndpoint, jsonData);
      showToast(res.message || t('toast.import_success', 'Nhập thành công!'), 'success');

      await renderSetupContent();
    } catch (err) {
      showToast(`Tải lên thất bại: ${err.message}`, 'error');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
};

window.completeSetupWizard = async function () {
  try {
    showToast('Đang kích hoạt hệ thống...', 'info');
    const res = await apiPost('/system-setup/complete');
    if (res.success) {
      showToast(t('setup.activate_success', 'Kích hoạt dùng thử thành công!'), 'success');
      window.setupCompleted = true;
      document.body.classList.remove('setup-active');
      const navSetup = document.getElementById('nav-setup');
      if (navSetup) navSetup.style.display = 'none';

      window.location.hash = 'employee';
    } else {
      showToast('Lỗi kích hoạt: ' + (res.message || 'Unknown error'), 'error');
    }
  } catch (err) {
    showToast('Lỗi server: ' + err.message, 'error');
  }
};

window.resetSetupStatusDev = async function () {
  try {
    if (!confirm(t('setup.reset_confirm', 'Bạn có chắc chắn muốn khôi phục lại chế độ Setup không? Hành động này sẽ khóa các chức năng của ứng dụng cho đến khi bạn hoàn thành lại.'))) return;
    const res = await apiPost('/system-setup/reset');
    if (res.success) {
      showToast(t('setup.reset_success', 'Đã khôi phục chế độ setup.'), 'success');
      window.setupCompleted = false;
      document.body.classList.add('setup-active');
      const navSetup = document.getElementById('nav-setup');
      if (navSetup) navSetup.style.display = 'flex';
      window.location.hash = 'setup';
      await renderSetupContent();
    }
  } catch (err) {
    showToast('Lỗi khôi phục: ' + err.message, 'error');
  }
};

window.switchFormTab = function (btn, tabId) {
  const container = btn.closest('.modal-body') || document;
  container.querySelectorAll('.form-tab-btn').forEach(b => b.classList.remove('active'));
  container.querySelectorAll('.form-tab-pane').forEach(p => p.classList.remove('active'));

  btn.classList.add('active');
  const targetPane = container.querySelector('#' + tabId);
  if (targetPane) targetPane.classList.add('active');
};

window.switchDetailLeftTab = function (btn, tabId) {
  const container = btn.closest('.detail-left') || document;
  container.querySelectorAll('.detail-left-tab-btn').forEach(b => b.classList.remove('active'));
  container.querySelectorAll('.detail-left-tab-pane').forEach(p => p.classList.remove('active'));

  btn.classList.add('active');
  const targetPane = container.querySelector('#' + tabId);
  if (targetPane) targetPane.classList.add('active');
};

// Initialize searchable dropdowns for selects with 5+ options (supporting lazy dynamic loading)
// Behaviour: type-to-search only (list hidden when empty), no limit on result count
window.initializeSearchableDropdowns = function (container = document) {
  // Initialize Searchable Multiselect Dropdowns
  const multiselects = container.querySelectorAll('.searchable-multiselect-container');
  multiselects.forEach(msContainer => {
    if (msContainer.dataset.initialized === 'true') return;
    msContainer.dataset.initialized = 'true';

    const fieldKey = msContainer.dataset.fieldKey;
    const trigger = msContainer.querySelector('.multiselect-trigger');
    const searchInput = msContainer.querySelector('.multiselect-search-input');
    const dropdownList = msContainer.querySelector('.multiselect-dropdown-list');
    const pillsContainer = msContainer.querySelector('.selected-pills');
    const checkboxStore = msContainer.querySelector('.checkbox-store');

    const isTargetMultiselect = msContainer.classList.contains('target-record-multiselect');
    if (isTargetMultiselect) {
      const getSelectedSet = () => {
        const selected = new Set();
        checkboxStore.querySelectorAll('input[type="checkbox"]:checked').forEach(cb => {
          selected.add(cb.value);
        });
        return selected;
      };

      const getPkName = (tbl) => {
        if (tbl === 'employee') return 'employee_id';
        if (tbl === 'my_company') return 'my_company_id';
        if (tbl === 'company') return 'company_id';
        if (tbl === 'asset') return 'office_asset_id';
        if (tbl === 'service') return 'service_id';
        if (tbl === 'contact') return 'contact_id';
        if (tbl === 'policy') return 'policy_id';
        return 'id';
      };

      const getRecordLabel = (tbl, item) => {
        if (tbl === 'employee') return `${item.full_name || ''} (${item.email || ''})`.trim();
        if (tbl === 'my_company') return item.company_shortname || item.company_fullname || '';
        if (tbl === 'company') return item.company_shortname || item.company_fullname || '';
        if (tbl === 'asset') return `${item.asset_name || ''} [${item.office_asset_id || ''}]`.trim();
        if (tbl === 'service') return item.service_name || item.service_id || '';
        if (tbl === 'contact') return `${item.full_name || ''} (${item.email || ''})`.trim();
        if (tbl === 'policy') return item.policy_name || item.policy_id || '';
        return item.id || '';
      };

      const selectedIds = JSON.parse(msContainer.dataset.selected || '[]');
      const currentTableEl = document.getElementById('f-table_name');
      const currentTable = currentTableEl ? currentTableEl.value : '';

      let localOptions = [];
      const renderPills = () => {
        pillsContainer.innerHTML = '';
        const selected = getSelectedSet();
        selected.forEach(val => {
          const opt = localOptions.find(o => o.value === val);
          const label = opt ? opt.label : val;
          const pill = document.createElement('span');
          pill.className = 'multiselect-pill';
          pill.innerHTML = `
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(label)}</span>
            <span class="remove-pill-btn">✕</span>
          `;
          pill.querySelector('.remove-pill-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            const cb = checkboxStore.querySelector(`input[type="checkbox"][value="${val}"]`);
            if (cb) {
              cb.remove();
            }
            renderPills();
          });
          pillsContainer.appendChild(pill);
        });
        searchInput.placeholder = selected.size > 0 ? '' : 'Search and select...';
      };

      if (currentTable && selectedIds.length > 0) {
        const pk = getPkName(currentTable);
        const endpoint = currentTable === 'policy' ? '/policies' : `/table/${currentTable}`;
        apiGet(`${endpoint}?${pk}=${selectedIds.join(',')}&limit=1000`).then(res => {
          const rows = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
          checkboxStore.innerHTML = '';
          localOptions = rows.map(item => {
            const val = String(item[pk]);
            const lbl = getRecordLabel(currentTable, item);
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.name = `multi-${fieldKey}`;
            cb.value = val;
            cb.checked = true;
            cb.style.display = 'none';
            checkboxStore.appendChild(cb);
            return { value: val, label: lbl };
          });
          renderPills();
        }).catch(err => console.warn('Failed to resolve target record labels:', err));
      }

      let searchTimeout = null;
      const renderDropdownItems = async (query = '') => {
        dropdownList.innerHTML = '';
        const selectedTableEl = document.getElementById('f-table_name');
        const selectedTable = selectedTableEl ? selectedTableEl.value : '';
        if (!selectedTable) {
          dropdownList.innerHTML = `<div class="searchable-dropdown-no-results">Vui lòng chọn bảng mục tiêu trước</div>`;
          return;
        }

        dropdownList.innerHTML = `<div class="searchable-dropdown-no-results">Đang tìm kiếm...</div>`;
        try {
          const pk = getPkName(selectedTable);
          const endpoint = selectedTable === 'policy' ? '/policies' : `/table/${selectedTable}`;
          const res = await apiGet(`${endpoint}?search=${encodeURIComponent(query)}&limit=50`);
          const rows = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);

          dropdownList.innerHTML = '';
          if (rows.length === 0) {
            dropdownList.innerHTML = `<div class="searchable-dropdown-no-results">No results found</div>`;
            return;
          }

          const selected = getSelectedSet();
          rows.forEach(item => {
            const val = String(item[pk]);
            const lbl = getRecordLabel(selectedTable, item);
            const isChecked = selected.has(val);

            if (!localOptions.some(o => o.value === val)) {
              localOptions.push({ value: val, label: lbl });
            }

            const div = document.createElement('div');
            div.className = 'searchable-dropdown-item';
            div.style.cssText = `
              display: flex;
              align-items: center;
              gap: 8px;
              padding: 8px 12px;
              font-size: 13px;
              color: #1f2937;
              cursor: pointer;
              transition: background 0.15s ease;
              text-align: left;
            `;
            div.innerHTML = `
              <input type="checkbox" style="cursor: pointer; pointer-events: none;" ${isChecked ? 'checked' : ''} />
              <span style="pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(lbl)}</span>
            `;

            div.addEventListener('click', (e) => {
              e.stopPropagation();
              let cb = checkboxStore.querySelector(`input[type="checkbox"][value="${val}"]`);
              if (!cb) {
                cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.name = `multi-${fieldKey}`;
                cb.value = val;
                cb.style.display = 'none';
                checkboxStore.appendChild(cb);
              }
              cb.checked = !cb.checked;
              cb.dispatchEvent(new Event('change', { bubbles: true }));

              renderPills();
              const chk = div.querySelector('input[type="checkbox"]');
              if (chk) chk.checked = cb.checked;
            });

            dropdownList.appendChild(div);
          });
        } catch (err) {
          console.error('Search target records error:', err);
          dropdownList.innerHTML = `<div class="searchable-dropdown-no-results" style="color:red;">Lỗi tải dữ liệu</div>`;
        }
      };

      trigger.addEventListener('click', (e) => {
        if (e.target !== searchInput) {
          searchInput.focus();
        }
      });

      searchInput.addEventListener('focus', () => {
        dropdownList.style.display = 'block';
        renderDropdownItems(searchInput.value.trim());
      });

      searchInput.addEventListener('input', () => {
        dropdownList.style.display = 'block';
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          renderDropdownItems(searchInput.value.trim());
        }, 300);
      });

      renderPills();
      return;
    }



    // Build the list of options from checkboxes
    const checkboxes = Array.from(checkboxStore.querySelectorAll('input[type="checkbox"]'));
    const optionsFrom = msContainer.dataset.optionsFrom;

    // Resolve options
    const resolvedOptions = checkboxes.map(cb => {
      const val = cb.value;
      let label = val;
      if (optionsFrom === 'employee') {
        const empMatch = selectCache['employee'] ? selectCache['employee'].find(x =>
          x.employee_id && String(x.employee_id).toLowerCase() === val.toLowerCase()
        ) : null;
        if (empMatch) {
          label = formatEmployeeLabel(empMatch);
        }
      } else if (optionsFrom) {
        label = resolveLookupValue(currentModule, fieldKey, val) || val;
      }
      return { value: val, label: label, checkbox: cb };
    });

    const getSelectedSet = () => {
      const selected = new Set();
      checkboxes.forEach(cb => {
        if (cb.checked) selected.add(cb.value);
      });
      return selected;
    };

    const renderPills = () => {
      pillsContainer.innerHTML = '';
      const selected = getSelectedSet();
      selected.forEach(val => {
        const opt = resolvedOptions.find(o => o.value === val);
        const label = opt ? opt.label : val;
        const pill = document.createElement('span');
        pill.className = 'multiselect-pill';
        pill.innerHTML = `
          <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(label)}</span>
          <span class="remove-pill-btn">✕</span>
        `;
        pill.querySelector('.remove-pill-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          const optMatch = resolvedOptions.find(o => o.value === val);
          if (optMatch) {
            optMatch.checkbox.checked = false;
            optMatch.checkbox.dispatchEvent(new Event('change', { bubbles: true }));
          }
          renderPills();
          renderDropdownItems(searchInput.value.trim());
        });
        pillsContainer.appendChild(pill);
      });

      if (selected.size > 0) {
        searchInput.placeholder = '';
      } else {
        searchInput.placeholder = 'Search and select...';
      }
    };

    const renderDropdownItems = (query = '') => {
      dropdownList.innerHTML = '';
      const selected = getSelectedSet();
      const filtered = resolvedOptions.filter(opt => {
        return opt.label.toLowerCase().includes(query.toLowerCase()) ||
          opt.value.toLowerCase().includes(query.toLowerCase());
      });

      if (filtered.length === 0) {
        dropdownList.innerHTML = `<div class="searchable-dropdown-no-results">No results found</div>`;
        return;
      }

      filtered.forEach(opt => {
        const isChecked = selected.has(opt.value);
        const item = document.createElement('div');
        item.className = 'searchable-dropdown-item';
        item.style.cssText = `
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          font-size: 13px;
          color: #1f2937;
          cursor: pointer;
          transition: background 0.15s ease;
          text-align: left;
        `;

        item.innerHTML = `
          <input type="checkbox" style="cursor: pointer; pointer-events: none;" ${isChecked ? 'checked' : ''} />
          <span style="pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(opt.label)}</span>
        `;

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          opt.checkbox.checked = !opt.checkbox.checked;
          opt.checkbox.dispatchEvent(new Event('change', { bubbles: true }));

          renderPills();
          const chk = item.querySelector('input[type="checkbox"]');
          if (chk) chk.checked = opt.checkbox.checked;
        });

        dropdownList.appendChild(item);
      });
    };

    trigger.addEventListener('click', (e) => {
      if (e.target !== searchInput) {
        searchInput.focus();
      }
    });

    searchInput.addEventListener('focus', () => {
      dropdownList.style.display = 'block';
      renderDropdownItems(searchInput.value.trim());
    });

    searchInput.addEventListener('input', () => {
      dropdownList.style.display = 'block';
      renderDropdownItems(searchInput.value.trim());
    });

    const clickOutsideHandler = (e) => {
      if (!document.body.contains(msContainer)) {
        document.removeEventListener('click', clickOutsideHandler);
        return;
      }
      if (!msContainer.contains(e.target)) {
        dropdownList.style.display = 'none';
        searchInput.value = '';
      }
    };
    document.addEventListener('click', clickOutsideHandler);

    renderPills();
  });

  const selects = container.querySelectorAll('select.form-select');
  selects.forEach(select => {
    if (select.dataset.searchableInitialized) return;

    const morphToSearchable = () => {
      if (select.dataset.searchableInitialized === 'true') return;
      select.dataset.searchableInitialized = 'true';

      // Capture initial inline display BEFORE wrapping (avoids getComputedStyle on hidden parent)
      const initialDisplay = select.style.display === 'none' ? 'none' : '';

      // Create wrapper
      const wrapper = document.createElement('div');
      wrapper.className = 'searchable-dropdown-container';
      wrapper.style.display = initialDisplay;

      select.parentNode.insertBefore(wrapper, select);
      wrapper.appendChild(select);

      // Search input
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'form-input searchable-dropdown-input';
      input.autocomplete = 'off';
      input.placeholder = select.options[0]?.textContent || t('form.search_placeholder', 'Type to search...');
      const isSelectDisabled = () => select.disabled || select.readOnly || select.hasAttribute('disabled') || select.hasAttribute('readonly');
      if (isSelectDisabled()) {
        input.disabled = true;
        input.style.cursor = 'not-allowed';
        input.style.background = 'var(--bg-hover)';
        input.style.opacity = '0.8';
      }

      // Arrow icon
      const arrow = document.createElement('span');
      arrow.className = 'material-symbols-rounded searchable-dropdown-arrow';
      arrow.textContent = 'arrow_drop_down';
      if (isSelectDisabled()) {
        arrow.style.display = 'none';
      }

      // Result list
      const list = document.createElement('div');
      list.className = 'searchable-dropdown-list';
      list.style.display = 'none'; // Hidden by default

      // Toggle list on arrow click
      arrow.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isSelectDisabled() || input.disabled || input.readOnly) return;
        if (list.style.display === 'block') {
          list.style.display = 'none';
        } else {
          list.style.display = 'block';
          renderSuggestions('');
          input.focus();
        }
      });

      wrapper.appendChild(input);
      wrapper.appendChild(arrow);
      wrapper.appendChild(list);

      let highlightedIndex = -1;

      // Sync text input with the currently selected <option> label
      const syncSearchInput = () => {
        const selectedOpt = select.options[select.selectedIndex];
        if (selectedOpt && selectedOpt.value !== '') {
          let text = selectedOpt.textContent;
          if (selectedOpt.value.includes('@') && !selectedOpt.textContent.toLowerCase().includes(selectedOpt.value.toLowerCase())) {
            text = `${selectedOpt.textContent} (${selectedOpt.value})`;
          }
          input.value = text;
        } else {
          input.value = '';
        }
      };

      // Render ALL matching suggestions (no limit)
      const renderSuggestions = (query = '') => {
        list.innerHTML = '';
        highlightedIndex = -1;

        if (select.dataset.searchRequired === 'true' && query.trim() === '') {
          list.innerHTML = `<div class="searchable-dropdown-no-results">${typeof t === 'function' ? t('form.type_to_search', 'Type to search...') : 'Type to search...'}</div>`;
          return;
        }

        const filtered = Array.from(select.options).filter(opt => {
          if (opt.value === '') return false;
          const labelMatch = opt.textContent.toLowerCase().includes(query.toLowerCase());
          const valueMatch = opt.value.toLowerCase().includes(query.toLowerCase());
          return labelMatch || valueMatch;
        });

        if (filtered.length === 0) {
          list.innerHTML = `<div class="searchable-dropdown-no-results">${t('form.no_results', 'No results found')}</div>`;
          return;
        }

        filtered.forEach((opt) => {
          const item = document.createElement('div');
          item.className = 'searchable-dropdown-item';

          let displayLabel = opt.textContent;
          if (opt.value.includes('@') && !opt.textContent.toLowerCase().includes(opt.value.toLowerCase())) {
            displayLabel = `${opt.textContent} (${opt.value})`;
          }
          item.textContent = displayLabel;
          item.dataset.value = opt.value;
          if (opt.selected) item.classList.add('selected');

          item.addEventListener('click', (e) => {
            e.stopPropagation();
            select.value = opt.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            syncSearchInput();
            list.style.display = 'none'; // Close list on item selection
          });

          list.appendChild(item);
        });
      };

      // On focus/click: show full list immediately (all options)
      const showAllOptions = () => {
        list.style.display = 'block';
        renderSuggestions('');
      };
      input.addEventListener('focus', () => {
        if (isSelectDisabled() || input.disabled || input.readOnly) return;
        input.select();
        showAllOptions();
      });
      input.addEventListener('click', () => {
        if (isSelectDisabled() || input.disabled || input.readOnly) return;
        showAllOptions();
      });

      // Filter while typing; show all when cleared
      input.addEventListener('input', () => {
        if (isSelectDisabled() || input.disabled || input.readOnly) return;
        const val = input.value.trim();
        list.style.display = 'block';
        renderSuggestions(val);
      });

      // Keyboard navigation: Arrow / Enter / Escape
      input.addEventListener('keydown', (e) => {
        if (isSelectDisabled() || input.disabled || input.readOnly) return;
        const items = list.querySelectorAll('.searchable-dropdown-item');
        if (list.style.display === 'none') {
          if (e.key === 'ArrowDown') {
            list.style.display = 'block';
            renderSuggestions(input.value.trim());
            e.preventDefault();
          }
          return;
        }

        if (e.key === 'ArrowDown') {
          highlightedIndex = (highlightedIndex + 1) % items.length;
          updateHighlight(items);
          e.preventDefault();
        } else if (e.key === 'ArrowUp') {
          highlightedIndex = (highlightedIndex - 1 + items.length) % items.length;
          updateHighlight(items);
          e.preventDefault();
        } else if (e.key === 'Enter') {
          if (highlightedIndex >= 0 && highlightedIndex < items.length) {
            items[highlightedIndex].click();
          } else if (items.length > 0) {
            items[0].click();
          }
          e.preventDefault();
        } else if (e.key === 'Escape') {
          list.style.display = 'none'; // Close list on escape
          syncSearchInput(); // restore original selected label on escape
          e.preventDefault();
        }
      });

      const updateHighlight = (items) => {
        items.forEach((item, idx) => {
          item.classList.toggle('highlighted', idx === highlightedIndex);
          if (idx === highlightedIndex) item.scrollIntoView({ block: 'nearest' });
        });
      };

      // Redirect programmatic .focus() to the search input
      select.focus = () => input.focus();

      // ── Display sync: intercept style changes so wrapper follows show/hide ──
      const originalSetProperty = select.style.setProperty.bind(select.style);
      select.style.setProperty = function (prop, val, priority) {
        if (prop === 'display') {
          wrapper.style.display = val;
          // Always keep the raw <select> hidden regardless
          originalSetProperty('display', 'none', 'important');
          return;
        }
        originalSetProperty(prop, val, priority);
      };

      Object.defineProperty(select.style, 'display', {
        get() { return wrapper.style.display; },
        set(val) { wrapper.style.display = val; },
        configurable: true
      });

      // ── Value sync: update text input whenever .value is set programmatically ──
      const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
      Object.defineProperty(select, 'value', {
        get() { return valueDescriptor.get.call(this); },
        set(val) {
          valueDescriptor.set.call(this, val);
          syncSearchInput();
        },
        configurable: true
      });

      // Watch for options being added/removed or disabled changes
      const observer = new MutationObserver(() => {
        syncSearchInput();
        if (list.style.display === 'block') {
          renderSuggestions(input.value);
        }
      });
      observer.observe(select, { childList: true, attributes: true, attributeFilter: ['disabled'] });

      // Hide the raw <select> using the original (pre-intercept) setter
      originalSetProperty('display', 'none', 'important');

      // Populate input with current selection (if any) and pre-render suggestions
      syncSearchInput();
      renderSuggestions();
    };

    morphToSearchable();
  });
};

window.handleTargetTableChange = function () {
  const multiselectContainer = document.querySelector('.target-record-multiselect');
  if (!multiselectContainer) return;
  const checkboxStore = multiselectContainer.querySelector('.checkbox-store');
  const pillsContainer = multiselectContainer.querySelector('.selected-pills');
  const searchInput = multiselectContainer.querySelector('.multiselect-search-input');
  
  if (checkboxStore) checkboxStore.innerHTML = '';
  if (pillsContainer) pillsContainer.innerHTML = '';
  if (searchInput) {
    searchInput.value = '';
    searchInput.placeholder = 'Search and select...';
  }
  multiselectContainer.dataset.selected = '[]';
};

// Close any open suggestion list when clicking outside
document.addEventListener('click', (e) => {
  document.querySelectorAll('.searchable-dropdown-container').forEach(c => {
    if (!c.contains(e.target)) {
      const l = c.querySelector('.searchable-dropdown-list');
      if (l) l.style.display = 'none';
    }
  });
});

// ============================================================
// CUSTOM WORKFLOW ACTIONS & DYNAMIC FORM FILTERING HELPERS
// ============================================================

function setFormModalButtons(moduleKey, pkVal = null) {
  const footer = document.querySelector('#form-modal .modal-footer');
  if (!footer) return;

  if (['request', 'my_request', 'my_approval', 'my_task', 'my_team'].includes(moduleKey)) {
    footer.innerHTML = `
      <button class="btn btn-secondary" onclick="handleFormClose('form-modal')" data-i18n="form.cancel">${t('form.cancel', 'Cancel')}</button>
      <button class="btn btn-secondary" style="border: 1px solid #CBD5E1; background: #F8FAFC;" id="form-modal-draft" onclick="submitRequestForm('Draft', '${moduleKey}', ${pkVal ? `'${pkVal}'` : 'null'})">${t('form.save_draft', 'Save Draft')}</button>
      <button class="btn btn-primary" id="form-modal-save" onclick="submitRequestForm('Submitted', '${moduleKey}', ${pkVal ? `'${pkVal}'` : 'null'})">${t('form.submit', 'Submit')}</button>
    `;
  } else {
    footer.innerHTML = `
      <button class="btn btn-secondary" onclick="handleFormClose('form-modal')" data-i18n="form.cancel">${t('form.cancel', 'Cancel')}</button>
      <button class="btn btn-primary" id="form-modal-save" onclick="submitForm()" data-i18n="form.save">${t('form.save', 'Save')}</button>
    `;
  }
}

window.submitRequestForm = async function (status, moduleKey, pkVal) {
  const statusInput = document.getElementById('f-sr_status');
  if (statusInput) {
    statusInput.value = status;
  }
  const requestSubmitData = ['Submitted', 'Pending Approval', 'Submit'].includes(status)
    ? { sr_status: 'Pending Approval' }
    : { sr_status: status };

  const draftBtn = document.getElementById('form-modal-draft');
  const saveBtn = document.getElementById('form-modal-save');

  if (status === 'Draft' && draftBtn) {
    draftBtn.disabled = true;
    draftBtn.textContent = t('form.saving', 'Saving...');
    if (saveBtn) saveBtn.disabled = true;
  } else if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = t('form.saving', 'Saving...');
    if (draftBtn) draftBtn.disabled = true;
  }

  try {
    if (pkVal) {
      await submitEdit(moduleKey, pkVal, requestSubmitData);
    } else {
      await submitAdd(moduleKey, requestSubmitData);
    }
  } catch (err) {
    console.error(err);
  } finally {
    if (saveBtn) {
      saveBtn.textContent = 'Submit';
    }
    if (draftBtn) {
      draftBtn.textContent = 'Save Draft';
      draftBtn.disabled = false;
    }
  }
};

window.handleRequestCompanyChange = async function () {
  const companyEl = document.getElementById('f-company_id');
  const typeEl = document.getElementById('f-request_type');
  if (!companyEl || !typeEl) return;

  const selectedCompany = companyEl.value;

  try {
    const policies = await getSelectOptions('policy');
    const companies = await getSelectOptions('my_company');

    const compObj = companies.find(c => c.company_shortname === selectedCompany);
    const companyId = compObj ? String(compObj.my_company_id) : null;

    const filteredPolicies = policies;
    const currentVal = typeEl.value;

    typeEl.innerHTML = '<option value="">-- Select --</option>' +
      filteredPolicies.map(p => `<option value="${p.policy_id}">${escapeHTML(window.formatProcessLabel(p))}</option>`).join('');

    if (currentVal && filteredPolicies.some(p => String(p.policy_id) === String(currentVal))) {
      typeEl.value = currentVal;
    } else {
      typeEl.value = '';
      // Reset policy details and visibility if policy selection is no longer valid
      updateProcessDescriptionDetails(null);
      updateApprovalLevelVisibility(null);
    }

    // Reinitialize searchable dropdown for f-request_type if it is searchable
    const container = typeEl.closest('.searchable-dropdown-container');
    if (container && typeof initializeSearchableDropdowns === 'function') {
      initializeSearchableDropdowns(container.parentElement);
    }
  } catch (err) {
    console.error('Error in handleRequestCompanyChange:', err);
  }
};

window.handlePaymentCompanyChange = async function () {
  const companyEl = document.getElementById('f-my_company');
  const currencyEl = document.getElementById('f-currency');
  if (!companyEl || !currencyEl) return;

  const companyShortname = companyEl.value;
  if (!companyShortname) return;

  try {
    const companies = await getSelectOptions('my_company');
    const comp = companies.find(c => c.company_shortname === companyShortname);
    if (comp && comp.base_currency) {
      currencyEl.value = comp.base_currency;

      // Update searchable dropdown representation
      const container = currencyEl.closest('.searchable-dropdown-container');
      if (container && typeof initializeSearchableDropdowns === 'function') {
        initializeSearchableDropdowns(container.parentElement);
      }

      if (window.handlePaymentValueChange) {
        window.handlePaymentValueChange();
      }
    }
  } catch (err) {
    console.warn('Error in handlePaymentCompanyChange:', err);
  }
};

window.openChangePasswordModal = function () {
  const form = document.getElementById('change-password-form');
  if (form) form.reset();
  const errorMsg = document.getElementById('cp-error-msg');
  if (errorMsg) {
    errorMsg.style.display = 'none';
    errorMsg.textContent = '';
  }
  openModal('change-password-modal');
};

window.submitChangePassword = async function (event) {
  event.preventDefault();
  const oldPassword = document.getElementById('cp-old-password').value;
  const newPassword = document.getElementById('cp-new-password').value;
  const confirmPassword = document.getElementById('cp-confirm-password').value;
  const errorMsg = document.getElementById('cp-error-msg');

  if (newPassword !== confirmPassword) {
    errorMsg.textContent = (typeof t === 'function' ? t('toast.passwords_do_not_match', 'Mật khẩu mới không trùng khớp!') : 'Mật khẩu mới không trùng khớp!');
    errorMsg.style.display = 'block';
    return;
  }

  try {
    const res = await apiPost('/auth/change-password', { oldPassword, newPassword });
    closeModal('change-password-modal');
    showToast(res.message || 'Đổi mật khẩu thành công!', 'success');
  } catch (err) {
    errorMsg.textContent = err.message || 'Có lỗi xảy ra.';
    errorMsg.style.display = 'block';
  }
};

window.releaseTenantUserSeat = async function (email) {
  const confirmMsg = typeof t === 'function'
    ? t('seat.confirm_release', 'Bạn có chắc chắn muốn giải phóng seat cho user này không?')
    : 'Bạn có chắc chắn muốn giải phóng seat cho user này không?';

  if (!confirm(confirmMsg)) return;

  try {
    const releasingMsg = typeof t === 'function' ? t('seat.releasing', 'Đang giải phóng seat...') : 'Đang giải phóng seat...';
    showToast(releasingMsg, 'info');

    await apiPost('/employees/tenant-seats/release', { email });

    const successMsg = typeof t === 'function' ? t('seat.release_success', 'Giải phóng seat thành công') : 'Giải phóng seat thành công';
    showToast(successMsg, 'success');

    // Refresh the detail view if we are still on the cms_tenant_info tab
    const hash = window.location.hash;
    const parts = hash.replace('#', '').split('/');
    if (parts[0] === 'cms_tenant_info' && parts[1]) {
      openDetailInternal('cms_tenant_info', parts[1], true);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.resolveFinanceAccountLabel = function (fcid) {
  if (typeof selectCache !== 'undefined' && selectCache['finance']) {
    const matched = selectCache['finance'].find(f => String(f.fcid) === String(fcid));
    if (matched) {
      return matched.finance_account_number + ' | ' + matched.finance_account_name;
    }
  }
  return fcid || '';
};

window.toggleTableSort = function (moduleKey, colKey) {
  if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
  const currentState = moduleStates[moduleKey];
  if (currentState.sort_by === colKey) {
    currentState.sort_dir = currentState.sort_dir === 'ASC' ? 'DESC' : 'ASC';
  } else {
    currentState.sort_by = colKey;
    currentState.sort_dir = 'DESC';
  }
  renderTableView(moduleKey, 1, false);
};

window.getSortIcon = function (moduleKey, colKey) {
  const state = moduleStates[moduleKey];
  if (!state || state.sort_by !== colKey) return ' <span style="font-size:10px; opacity:0.3;">↕</span>';
  return state.sort_dir === 'ASC' ? ' <span style="font-size:10px; color:var(--accent);">↑</span>' : ' <span style="font-size:10px; color:var(--accent);">↓</span>';
};

window.setFinanceDateFilter = function (moduleKey, field, value) {
  if (!moduleStates[moduleKey]) moduleStates[moduleKey] = {};
  if (value) {
    moduleStates[moduleKey][field] = value;
  } else {
    delete moduleStates[moduleKey][field];
  }
  moduleStates[moduleKey].page = 1;
  moduleStates[moduleKey].scrollTop = 0;
  renderTableView(moduleKey, 1, false);
};

window.initFinanceMappingsEditor = async function () {
  const container = document.getElementById('finance-mappings-rows');
  if (!container) return;

  if (!selectCache['finance']) {
    try {
      await getSelectOptions('finance');
    } catch (e) {
      console.error('Failed to load finance options:', e);
    }
  }

  window.renderFinanceMappingsEditorUI();
};

window.renderFinanceMappingsEditorUI = function () {
  const container = document.getElementById('finance-mappings-rows');
  if (!container) return;

  const hiddenInput = document.getElementById('f-finance_mappings');
  if (!hiddenInput) return;

  let mappings = [];
  try {
    mappings = JSON.parse(hiddenInput.value || '[]');
  } catch (e) {
    mappings = [];
  }

  const financeOpts = selectCache['finance'] || [];

  if (mappings.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:16px; color:var(--text-muted); font-style:italic;">
        No accounts mapped yet. Add a mapping below.
      </div>
    `;
    return;
  }

  let html = '';
  mappings.forEach((m, idx) => {
    const matchedCategory = financeOpts.find(o => String(o.fcid) === String(m.finance_category_id));
    const financeType = matchedCategory ? String(matchedCategory.finance_type || '').trim() : '';

    // Resolve fallback nature but always allow manual selection
    const resolvedNature = m.nature || (['dư nợ', 'debit'].includes(financeType.toLowerCase()) ? 'Debit' : (['dư có', 'credit'].includes(financeType.toLowerCase()) ? 'Credit' : 'Debit'));

    const accOptionsHTML = financeOpts.map(o => {
      const label = `${o.finance_account_number} - ${o.finance_account_name}`;
      return `<option value="${o.fcid}" ${String(o.fcid) === String(m.finance_category_id) ? 'selected' : ''}>${escapeHTML(label)}</option>`;
    }).join('');

    html += `
      <div class="mapping-row" style="display:flex; align-items:center; gap:8px; padding:8px; border:1px solid var(--border-light); border-radius:6px; background:var(--bg-card-light);">
        <div style="flex:2; display:flex; flex-direction:column; gap:4px;">
          <label style="font-size:10px; font-weight:600; color:var(--text-secondary);">FINANCE ACCOUNT</label>
          <select class="form-select mapping-finance-select" style="font-size:12px; height:34px; padding:4px 8px;" onchange="updateFinanceMappingRow(${idx}, 'finance_category_id', this.value)">
            <option value="">— Select Account —</option>
            ${accOptionsHTML}
          </select>
        </div>
        
        <div style="flex:1; display:flex; flex-direction:column; gap:4px;">
          <label style="font-size:10px; font-weight:600; color:var(--text-secondary);">NATURE</label>
          <select class="form-select mapping-nature-select" style="font-size:12px; height:34px; padding:4px 8px;" onchange="updateFinanceMappingRow(${idx}, 'nature', this.value)">
            <option value="Debit" ${resolvedNature === 'Debit' ? 'selected' : ''}>Debit</option>
            <option value="Credit" ${resolvedNature === 'Credit' ? 'selected' : ''}>Credit</option>
          </select>
        </div>

        <div style="flex:1; display:flex; flex-direction:column; gap:4px;">
          <label style="font-size:10px; font-weight:600; color:var(--text-secondary);">VALUE COLUMN</label>
          <select class="form-select mapping-value-select" style="font-size:12px; height:34px; padding:4px 8px;" onchange="updateFinanceMappingRow(${idx}, 'value', this.value)">
            <option value="WO VAT" ${m.value === 'WO VAT' ? 'selected' : ''}>WO VAT</option>
            <option value="VAT" ${m.value === 'VAT' ? 'selected' : ''}>VAT</option>
            <option value="TOTAL VALUE" ${m.value === 'TOTAL VALUE' ? 'selected' : ''}>TOTAL VALUE</option>
          </select>
        </div>

        <button type="button" class="btn btn-icon is-danger" style="margin-top:16px; padding:8px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center;" onclick="deleteFinanceMappingRow(${idx})">
          <span class="material-symbols-rounded" style="font-size:18px;">delete</span>
        </button>
      </div>
    `;
  });

  container.innerHTML = html;
};

window.addFinanceMappingRow = function () {
  const hiddenInput = document.getElementById('f-finance_mappings');
  if (!hiddenInput) return;

  let mappings = [];
  try {
    mappings = JSON.parse(hiddenInput.value || '[]');
  } catch (e) {
    mappings = [];
  }

  mappings.push({
    finance_category_id: "",
    nature: "Debit",
    value: "WO VAT"
  });

  hiddenInput.value = JSON.stringify(mappings);
  window.renderFinanceMappingsEditorUI();
};

window.updateFinanceMappingRow = function (idx, key, val) {
  const hiddenInput = document.getElementById('f-finance_mappings');
  if (!hiddenInput) return;

  let mappings = [];
  try {
    mappings = JSON.parse(hiddenInput.value || '[]');
  } catch (e) {
    mappings = [];
  }

  if (mappings[idx]) {
    mappings[idx][key] = val;

    if (key === 'finance_category_id') {
      const financeOpts = selectCache['finance'] || [];
      const matchedCategory = financeOpts.find(o => String(o.fcid) === String(val));
      if (matchedCategory) {
        const type = String(matchedCategory.finance_type || '').trim().toLowerCase();
        if (type === 'debit' || type === 'dư nợ') {
          mappings[idx].nature = 'Debit';
        } else if (type === 'credit' || type === 'dư có') {
          mappings[idx].nature = 'Credit';
        } else {
          mappings[idx].nature = 'Debit';
        }
      }
    }
  }

  hiddenInput.value = JSON.stringify(mappings);
  window.renderFinanceMappingsEditorUI();
};

window.deleteFinanceMappingRow = function (idx) {
  const hiddenInput = document.getElementById('f-finance_mappings');
  if (!hiddenInput) return;

  let mappings = [];
  try {
    mappings = JSON.parse(hiddenInput.value || '[]');
  } catch (e) {
    mappings = [];
  }

  mappings.splice(idx, 1);

  hiddenInput.value = JSON.stringify(mappings);
  window.renderFinanceMappingsEditorUI();
};

window.openAllocateProgramModal = function (moduleKey, pkVal) {
  return new Promise(async (resolve) => {
    // 1. Fetch the target record
    let record;
    try {
      const endpoint = getRecordEndpoint(moduleKey, pkVal);
      record = await apiGet(endpoint);
    } catch (e) {
      showToast('Failed to fetch record details: ' + e.message, 'error');
      resolve(false);
      return;
    }

    if (!record) {
      showToast('Record not found', 'error');
      resolve(false);
      return;
    }

    // 2. Fetch compatible operation programs
    let allPrograms = [];
    try {
      allPrograms = await getSelectOptions('operation_program');
    } catch (e) {
      console.warn('Failed to load operation programs:', e);
    }

    // Filter compatible programs based on module key and record attributes
    const compatiblePrograms = allPrograms.filter(op => {
      if (!op.payment_type) return false;
      if (moduleKey === 'contract') {
        const typeVal = record.type || '';
        const isSelling = Number(typeVal) === 69 || String(typeVal).toLowerCase() === 'selling';
        const isBuying = Number(typeVal) === 70 || String(typeVal).toLowerCase() === 'buying';
        if (isSelling) {
          return op.payment_type.includes('Contract - Selling') || op.payment_type.includes('Selling');
        } else if (isBuying) {
          return op.payment_type.includes('Contract - Buying') || op.payment_type.includes('Buying');
        }
        return op.payment_type.includes('Contract');
      } else if (moduleKey === 'invoice') {
        return op.payment_type.includes('Invoice');
      } else if (moduleKey === 'payment') {
        return op.payment_type.includes('Payment');
      }
      return true;
    });

    // 3. Make sure finance accounts list is pre-fetched
    if (!selectCache || !selectCache['finance']) {
      try {
        await getSelectOptions('finance');
      } catch (e) { }
    }
    const financeList = (selectCache && selectCache['finance']) || [];

    // Calculate record values for projection
    let val = 0;
    let vat = 0;
    let total = 0;
    let currency = 'VND';

    const exchangeRate = parseFloat(record.exchange_rate || record.exchance_rate) || 1.0;

    if (moduleKey === 'contract' || moduleKey === 'invoice') {
      val = (parseFloat(record.value_before_vat) || 0) * exchangeRate;
      vat = (parseFloat(record.vat_value) || 0) * exchangeRate;
      total = val + vat;
      currency = 'VND';
    } else if (moduleKey === 'payment') {
      val = (parseFloat(record.value) || 0) * exchangeRate;
      vat = (parseFloat(record.vat) || 0) * exchangeRate;
      total = (parseFloat(record.total_value) || ((parseFloat(record.value) || 0) + (parseFloat(record.vat) || 0))) * exchangeRate;
      currency = 'VND';
    }

    // Create modal DOM structure
    const modalId = 'allocate-program-modal';
    const existingModal = document.getElementById(modalId);
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = modalId;
    modal.className = 'modal-overlay open';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;z-index:9999;font-family:inherit;';

    const programOptionsHTML = compatiblePrograms.map(op => {
      const code = op.payment_code || '';
      const name = op.payment_name || '';
      const desc = op.description || '';
      const label = `[${code}] ${name} (${desc})`;
      const isSelected = String(record.operation_program_id) === String(op.oper_id);
      return `<option value="${op.oper_id}" ${isSelected ? 'selected' : ''}>${escapeHTML(label)}</option>`;
    }).join('');

    modal.innerHTML = `
      <div style="background:#fff;border-radius:12px;padding:28px;width:800px;max-width:95vw;max-height:90vh;box-shadow:0 20px 60px rgba(0,0,0,0.2);display:flex;flex-direction:column;gap:20px;overflow:hidden;text-align:left;">
        <div style="display:flex;flex-direction:column;border-bottom:1px solid #E5E7EB;padding-bottom:16px;flex-shrink:0;">
          <h3 style="margin:0;font-size:16px;font-weight:700;color:#111827;">Quick Allocate Operation Program</h3>
          <p style="margin:4px 0 0;font-size:12px;color:#6B7280;">Link this record to a pre-defined operation program, auto-generate splits, and adjust them manually.</p>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          <label style="font-size:11px;font-weight:700;color:#374151;text-transform:uppercase;">Select Accounting Rule</label>
          <select id="alloc-program-select" style="width:100%;height:38px;padding:6px 12px;border:1px solid #D1D5DB;border-radius:6px;font-size:13px;background:#FFF;" onchange="window.updateAllocatePreview('${moduleKey}', ${val}, ${vat}, ${total}, '${currency}')">
            <option value="">— Select Accounting Rule —</option>
            ${programOptionsHTML}
          </select>
        </div>

        <div style="flex:1;overflow-y:auto;min-height:0;">
          <div style="font-size:11px;font-weight:700;color:#374151;text-transform:uppercase;margin-bottom:8px;">Expected Allocation Preview</div>
          <div id="alloc-preview-container" style="border:1px solid #E5E7EB;border-radius:8px;padding:12px;background:#F9FAFB;min-height:100px;display:flex;align-items:center;justify-content:center;color:#6B7280;font-size:12px;">
            Select a program above to preview allocations.
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:12px;border-top:1px solid #E5E7EB;padding-top:16px;flex-shrink:0;">
          <button id="alloc-cancel-btn" style="padding:8px 18px;border:1px solid #D1D5DB;background:#fff;color:#374151;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;">${t('form.cancel', 'Cancel')}</button>
          <button id="alloc-save-btn" disabled style="padding:8px 18px;background:#9CA3AF;color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:600;cursor:not-allowed;">${t('allocation.confirm_accept', 'Confirm & Accept')}</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    let activeSplits = [];

    window.updateAllocatePreview = function (modKey, valAmt, vatAmt, totAmt, curr) {
      const select = document.getElementById('alloc-program-select');
      const container = document.getElementById('alloc-preview-container');
      if (!select || !container) return;

      const programId = select.value;
      if (!programId) {
        container.innerHTML = 'Select a program above to preview allocations.';
        container.style.display = 'flex';
        container.style.alignItems = 'center';
        container.style.justifyContent = 'center';
        activeSplits = [];
        window.validateAllocatePreview(totAmt, curr);
        return;
      }

      const prog = compatiblePrograms.find(p => String(p.oper_id) === String(programId));
      if (!prog) return;

      let mappings = [];
      try {
        mappings = typeof prog.finance_mappings === 'string' ? JSON.parse(prog.finance_mappings) : prog.finance_mappings;
      } catch (e) { }

      activeSplits = mappings.map(m => {
        const factor = m.value === 'WO VAT' ? valAmt : m.value === 'VAT' ? vatAmt : totAmt;
        return {
          finance_category_id: m.finance_category_id,
          nature: m.nature || 'Debit',
          value: factor
        };
      });

      window.renderAllocatePreviewTable(totAmt, curr);
    };

    window.renderAllocatePreviewTable = function (totAmt, curr) {
      const container = document.getElementById('alloc-preview-container');
      if (!container) return;

      if (activeSplits.length === 0) {
        container.innerHTML = `
          <div style="text-align:center;color:#6B7280;padding:12px;">
            No allocations generated. Click "Add Row" to create manual entries.
          </div>
        `;
      } else {
        const accOptionsHTML = financeList.map(f => {
          const code = f.finance_account_number || '';
          const name = f.finance_account_name || '';
          const label = [code, name].filter(Boolean).join(' - ');
          return { fcid: f.fcid, label };
        });

        const rowsHTML = activeSplits.map((s, idx) => {
          const selectOptions = accOptionsHTML.map(opt => {
            const selected = String(opt.fcid) === String(s.finance_category_id) ? 'selected' : '';
            return `<option value="${opt.fcid}" ${selected}>${escapeHTML(opt.label)}</option>`;
          }).join('');

          return `
            <tr style="border-bottom:1px solid #E5E7EB;">
              <td style="padding:6px 4px;">
                <select style="width:100%;height:32px;padding:4px;border:1px solid #D1D5DB;border-radius:4px;font-size:12px;background:#FFF;box-sizing:border-box;" onchange="window.updateAllocateRow(${idx}, 'finance_category_id', this.value); window.validateAllocatePreview(${totAmt}, '${curr}')">
                  <option value="">— Select Account —</option>
                  ${selectOptions}
                </select>
              </td>
              <td style="padding:6px 4px;">
                <select style="width:100%;height:32px;padding:4px;border:1px solid #D1D5DB;border-radius:4px;font-size:12px;background:#FFF;box-sizing:border-box;" onchange="window.updateAllocateRow(${idx}, 'nature', this.value); window.validateAllocatePreview(${totAmt}, '${curr}')">
                  <option value="Debit" ${s.nature === 'Debit' ? 'selected' : ''}>Debit</option>
                  <option value="Credit" ${s.nature === 'Credit' ? 'selected' : ''}>Credit</option>
                </select>
              </td>
              <td style="padding:6px 4px;">
                <input type="text" class="form-input" value="${formatNumber(s.value)}" style="width:100%;height:32px;padding:4px 8px;border:1px solid #D1D5DB;border-radius:4px;text-align:right;font-size:12px;font-weight:600;box-sizing:border-box;" oninput="window.updateAllocateRow(${idx}, 'value', this.value); window.validateAllocatePreview(${totAmt}, '${curr}')" onchange="window.renderAllocatePreviewTable(${totAmt}, '${curr}')" />
              </td>
              <td style="text-align:center;padding:6px 4px;">
                <button type="button" onclick="window.deleteAllocateRow(${idx}, ${totAmt}, '${curr}')" style="border:none;background:none;color:#EF4444;cursor:pointer;padding:4px;display:inline-flex;align-items:center;justify-content:center;" title="Delete row">
                  <span class="material-symbols-rounded" style="font-size:18px;">delete</span>
                </button>
              </td>
            </tr>
          `;
        }).join('');

        container.style.display = 'block';
        container.innerHTML = `
          <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:left;">
            <thead>
              <tr style="border-bottom:2px solid #E5E7EB;height:30px;color:#475569;font-weight:600;">
                <th style="padding:4px;width:50%;">Account</th>
                <th style="padding:4px;width:20%;">Nature</th>
                <th style="padding:4px;width:20%;text-align:right;">Expected Value</th>
                <th style="padding:4px;width:10%;text-align:center;">Delete</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHTML}
            </tbody>
          </table>

          <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center;">
            <button type="button" onclick="window.addAllocateRow(${totAmt}, '${curr}')" style="display:inline-flex; align-items:center; gap:4px; padding:6px 12px; font-size:12px; font-weight:600; border:1px solid #D1D5DB; border-radius:6px; background:#fff; cursor:pointer; color:#374151;">
              <span class="material-symbols-rounded" style="font-size:14px;">add</span> Add Row
            </button>
            <div id="alloc-validation-msg" style="font-size:12px; font-weight:600; display:flex; align-items:center; gap:4px;"></div>
          </div>
        `;
      }

      window.validateAllocatePreview(totAmt, curr);
    };

    window.updateAllocateRow = function (idx, field, val) {
      if (field === 'value') {
        const numeric = parseFloat(String(val).replace(/[^0-9.-]/g, '')) || 0;
        activeSplits[idx].value = numeric;
      } else {
        activeSplits[idx][field] = val;
      }
    };

    window.addAllocateRow = function (totAmt, curr) {
      activeSplits.push({
        finance_category_id: '',
        nature: 'Debit',
        value: 0
      });
      window.renderAllocatePreviewTable(totAmt, curr);
    };

    window.deleteAllocateRow = function (idx, totAmt, curr) {
      activeSplits.splice(idx, 1);
      window.renderAllocatePreviewTable(totAmt, curr);
    };

    window.validateAllocatePreview = function (totAmt, curr) {
      const saveBtn = document.getElementById('alloc-save-btn');
      const valMsg = document.getElementById('alloc-validation-msg');
      if (!saveBtn || !valMsg) return;

      const sumDebit = activeSplits.filter(s => s.nature === 'Debit').reduce((acc, s) => acc + (parseFloat(s.value) || 0), 0);
      const sumCredit = activeSplits.filter(s => s.nature === 'Credit').reduce((acc, s) => acc + (parseFloat(s.value) || 0), 0);

      const hasInvalidAccounts = activeSplits.some(s => !s.finance_category_id);

      const diffDebit = Math.abs(sumDebit - totAmt);
      const diffCredit = Math.abs(sumCredit - totAmt);
      const isMatched = diffDebit < 0.5 && diffCredit < 0.5 && !hasInvalidAccounts && activeSplits.length > 0;

      if (isMatched) {
        valMsg.style.color = '#10B981';
        valMsg.innerHTML = `<span class="material-symbols-rounded" style="font-size:16px;">check_circle</span> Allocation correct!`;
        saveBtn.disabled = false;
        saveBtn.style.background = 'var(--accent,#F97316)';
        saveBtn.style.cursor = 'pointer';
      } else {
        valMsg.style.color = '#EF4444';
        if (hasInvalidAccounts) {
          valMsg.innerHTML = `<span class="material-symbols-rounded" style="font-size:16px;">warning</span> Select finance accounts!`;
        } else if (activeSplits.length === 0) {
          valMsg.innerHTML = `<span class="material-symbols-rounded" style="font-size:16px;">warning</span> No allocation rows!`;
        } else {
          const expectedStr = `${formatNumber(totAmt)} ${curr}`;
          valMsg.innerHTML = `<span class="material-symbols-rounded" style="font-size:16px;">warning</span> Dr/Cr sum must equal ${expectedStr}! (Dr: ${formatNumber(sumDebit)} | Cr: ${formatNumber(sumCredit)})`;
        }
        saveBtn.disabled = true;
        saveBtn.style.background = '#9CA3AF';
        saveBtn.style.cursor = 'not-allowed';
      }
    };

    // Load initial program splits if already set
    if (record.operation_program_id) {
      // Find the selected program splits or generate new ones
      let currentSplits = [];
      if (record.finance_splits) {
        try {
          currentSplits = typeof record.finance_splits === 'string' ? JSON.parse(record.finance_splits) : record.finance_splits;
        } catch (e) { }
      }
      if (Array.isArray(currentSplits) && currentSplits.length > 0) {
        activeSplits = currentSplits.map(s => ({
          finance_category_id: s.finance_category_id || s.finance_account || s.finance_id,
          nature: s.nature || 'Debit',
          value: parseFloat(s.value) || 0
        }));
        window.renderAllocatePreviewTable(total, currency);
      } else {
        window.updateAllocatePreview(moduleKey, val, vat, total, currency);
      }
    }

    const cleanUp = () => {
      modal.remove();
      delete window.updateAllocatePreview;
      delete window.renderAllocatePreviewTable;
      delete window.updateAllocateRow;
      delete window.addAllocateRow;
      delete window.deleteAllocateRow;
      delete window.validateAllocatePreview;
    };

    document.getElementById('alloc-cancel-btn').onclick = () => {
      cleanUp();
      resolve(false);
    };

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        cleanUp();
        resolve(false);
      }
    });

    document.getElementById('alloc-save-btn').onclick = async () => {
      const select = document.getElementById('alloc-program-select');
      const programId = select ? select.value : '';
      if (!programId) return;

      showToast('Saving allocations...', 'info');

      try {
        const payload = {
          operation_program_id: programId,
          finance_splits: activeSplits
        };
        const endpoint = getRecordEndpoint(moduleKey, pkVal);
        await apiPut(endpoint, payload);

        showToast('Operation program allocated successfully!', 'success');
        cleanUp();

        // Refresh active views
        if (typeof currentView !== 'undefined') {
          await loadView(currentView);
        } else {
          location.reload();
        }
        resolve(true);
      } catch (err) {
        showToast('Failed to save allocation: ' + err.message, 'error');
        resolve(false);
      }
    };
  });
};

window.openBulkAllocateProgramModal = function (moduleKey, ids) {
  return new Promise(async (resolve) => {
    showToast('Fetching details for selected records...', 'info');

    // 1. Fetch all selected records
    let records = [];
    try {
      const endpoints = ids.map(id => getRecordEndpoint(moduleKey, id));
      records = await Promise.all(endpoints.map(ep => apiGet(ep)));
    } catch (e) {
      showToast('Failed to fetch details: ' + e.message, 'error');
      resolve(false);
      return;
    }

    // 2. Fetch compatible operation programs
    let allPrograms = [];
    try {
      allPrograms = await getSelectOptions('operation_program');
    } catch (e) {
      console.warn('Failed to load operation programs:', e);
    }

    // Filter compatible programs for each record and find the intersection
    const programSets = records.map(record => {
      return allPrograms.filter(op => {
        if (!op.payment_type) return false;
        if (moduleKey === 'contract') {
          const typeVal = record.type || '';
          const isSelling = Number(typeVal) === 69 || String(typeVal).toLowerCase() === 'selling';
          const isBuying = Number(typeVal) === 70 || String(typeVal).toLowerCase() === 'buying';
          if (isSelling) {
            return op.payment_type.includes('Contract - Selling') || op.payment_type.includes('Selling');
          } else if (isBuying) {
            return op.payment_type.includes('Contract - Buying') || op.payment_type.includes('Buying');
          }
          return op.payment_type.includes('Contract');
        } else if (moduleKey === 'invoice') {
          return op.payment_type.includes('Invoice');
        } else if (moduleKey === 'payment') {
          return op.payment_type.includes('Payment');
        }
        return true;
      });
    });

    // Find intersection of compatible programs
    let compatiblePrograms = [];
    if (programSets.length > 0) {
      compatiblePrograms = programSets[0].filter(op =>
        programSets.every(set => set.some(s => String(s.oper_id) === String(op.oper_id)))
      );
    }

    if (compatiblePrograms.length === 0) {
      showToast('Không tìm thấy chương trình thanh toán chung phù hợp với tất cả bản ghi đã chọn.', 'warning');
      resolve(false);
      return;
    }

    // Create modal DOM structure
    const modalId = 'bulk-allocate-program-modal';
    const existingModal = document.getElementById(modalId);
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = modalId;
    modal.className = 'modal-overlay open';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;z-index:9999;font-family:inherit;';

    const programOptionsHTML = compatiblePrograms.map(op => {
      const code = op.payment_code || '';
      const name = op.payment_name || '';
      const desc = op.description || '';
      const label = `[${code}] ${name} (${desc})`;
      return `<option value="${op.oper_id}">${escapeHTML(label)}</option>`;
    }).join('');

    // Render list of records with their values
    const recordsListHTML = records.map(r => {
      let val = 0;
      let vat = 0;
      let currency = 'VND';
      if (moduleKey === 'contract' || moduleKey === 'invoice') {
        val = parseFloat(r.value_before_vat) || 0;
        vat = parseFloat(r.vat_value) || 0;
        currency = r.currency || 'VND';
      } else if (moduleKey === 'payment') {
        val = parseFloat(r.value) || 0;
        vat = parseFloat(r.vat) || 0;
        currency = r.currency || 'VND';
      }
      const total = val + vat;
      const title = r.contract_name_or_description || r.description || r.invoice_no || r.payment_id || '';
      const code = r.contract_id || r.invoice_id || r.payment_id || '';
      return `
        <div style="display:flex; justify-content:space-between; padding:8px 12px; background:#fff; border:1px solid #E5E7EB; border-radius:6px; font-size:12px; align-items:center;">
          <div style="font-weight:600; color:#374151;">${escapeHTML(code)} - ${escapeHTML(title)}</div>
          <div style="font-weight:700; color:var(--primary);">${formatNumber(total)} ${escapeHTML(currency)}</div>
        </div>
      `;
    }).join('');

    modal.innerHTML = `
      <div style="background:#fff;border-radius:12px;padding:28px;width:700px;max-width:95vw;max-height:90vh;box-shadow:0 20px 60px rgba(0,0,0,0.2);display:flex;flex-direction:column;gap:20px;overflow:hidden;text-align:left;">
        <div style="display:flex;flex-direction:column;border-bottom:1px solid #E5E7EB;padding-bottom:16px;flex-shrink:0;">
          <h3 style="margin:0;font-size:16px;font-weight:700;color:#111827;">Bulk Allocate Operation Program (${records.length} records)</h3>
          <p style="margin:4px 0 0;font-size:12px;color:#6B7280;">Link all selected records to a single operation program and generate splits automatically.</p>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
          <label style="font-size:11px;font-weight:700;color:#374151;text-transform:uppercase;">Select Accounting Rule</label>
          <select id="bulk-alloc-program-select" style="width:100%;height:38px;padding:6px 12px;border:1px solid #D1D5DB;border-radius:6px;font-size:13px;background:#FFF;">
            <option value="">— Select Accounting Rule —</option>
            ${programOptionsHTML}
          </select>
        </div>

        <div style="flex:1;overflow-y:auto;min-height:0;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:11px;font-weight:700;color:#374151;text-transform:uppercase;">Selected Records to Allocate</div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${recordsListHTML}
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:12px;border-top:1px solid #E5E7EB;padding-top:16px;flex-shrink:0;">
          <button id="bulk-alloc-cancel-btn" style="padding:8px 18px;border:1px solid #D1D5DB;background:#fff;color:#374151;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;">${t('form.cancel', 'Cancel')}</button>
          <button id="bulk-alloc-save-btn" style="padding:8px 18px;background:#2563EB;color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;">${t('allocation.confirm_allocate_all', 'Confirm & Allocate All')}</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cleanUp = () => {
      modal.remove();
    };

    document.getElementById('bulk-alloc-cancel-btn').onclick = () => {
      cleanUp();
      resolve(false);
    };

    document.getElementById('bulk-alloc-save-btn').onclick = async () => {
      const select = document.getElementById('bulk-alloc-program-select');
      const programId = select ? select.value : '';
      if (!programId) {
        showToast('Please select a program first', 'warning');
        return;
      }

      const prog = compatiblePrograms.find(p => String(p.oper_id) === String(programId));
      if (!prog) return;

      let mappings = [];
      try {
        mappings = typeof prog.finance_mappings === 'string' ? JSON.parse(prog.finance_mappings) : prog.finance_mappings;
      } catch (e) { }

      showToast(`Allocating program to ${records.length} records...`, 'info');
      cleanUp();

      let successCount = 0;
      let failCount = 0;
      let lastError = '';

      for (const record of records) {
        try {
          // Calculate values for this specific record
          let valAmt = 0;
          let vatAmt = 0;
          let totAmt = 0;

          const exchangeRate = parseFloat(record.exchange_rate || record.exchance_rate) || 1.0;

          if (moduleKey === 'contract' || moduleKey === 'invoice') {
            valAmt = (parseFloat(record.value_before_vat) || 0) * exchangeRate;
            vatAmt = (parseFloat(record.vat_value) || 0) * exchangeRate;
            totAmt = valAmt + vatAmt;
          } else if (moduleKey === 'payment') {
            valAmt = (parseFloat(record.value) || 0) * exchangeRate;
            vatAmt = (parseFloat(record.vat) || 0) * exchangeRate;
            totAmt = (parseFloat(record.total_value) || ((parseFloat(record.value) || 0) + (parseFloat(record.vat) || 0))) * exchangeRate;
          }

          const splits = mappings.map(m => {
            const factor = m.value === 'WO VAT' ? valAmt : m.value === 'VAT' ? vatAmt : totAmt;
            return {
              finance_category_id: m.finance_category_id,
              nature: m.nature || 'Debit',
              value: factor
            };
          });

          const endpoint = getRecordEndpoint(moduleKey, record.contract_id || record.invoice_id || record.payment_id);
          await apiPut(endpoint, {
            operation_program_id: programId,
            finance_splits: splits
          });
          successCount++;
        } catch (err) {
          failCount++;
          lastError = err.message;
        }
      }

      if (failCount === 0) {
        showToast(`Successfully allocated operation program to ${successCount} records!`, 'success');
      } else {
        showToast(`Allocated successfully to ${successCount} records, ${failCount} failed. Last error: ${lastError}`, 'warning');
      }

      // Refresh active views
      if (typeof currentView !== 'undefined') {
        await loadView(currentView);
      } else {
        location.reload();
      }
      resolve(true);
    };
  });
};

window.loadTargetTableActualRecords = async function (configRecord) {
  const container = document.getElementById('target-table-actual-records-container');
  if (!container) return;

  container.innerHTML = `<div style="padding:20px;text-align:center;color:#64748B;font-size:12px;">Loading target records...</div>`;
  
  try {
    const parentRequestVal = configRecord.request;
    let processStatus = 'Draft';
    if (parentRequestVal) {
      try {
        const reqRes = await apiGet(`/table/request/${parentRequestVal}`);
        if (reqRes && reqRes.process_status) {
          processStatus = reqRes.process_status;
        }
      } catch (e) {
        console.warn('Failed to load parent request process status:', e);
      }
    }

    const isProcessing = processStatus === 'Processing';
    const isClosed = ['completed', 'closed'].includes(String(processStatus).toLowerCase());

    const targetTable = configRecord.table_name;
    const actionType = configRecord.type || 'Edit';
    const recordIds = Array.isArray(configRecord.record_ids)
      ? configRecord.record_ids
      : (typeof configRecord.record_ids === 'string'
          ? configRecord.record_ids.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean)
          : []);

    // Update tab badge count
    const countBadge = document.getElementById('tab-count-target_records');
    if (countBadge) {
      countBadge.textContent = recordIds.length > 0 ? recordIds.length : '';
    }

    if (recordIds.length === 0) {
      const noRecordsMsg = typeof t === 'function' ? t('target_table.no_records', 'Chưa cấu hình bản ghi mục tiêu nào. Bấm Edit bên trên để chọn bản ghi.') : 'Chưa cấu hình bản ghi mục tiêu nào. Bấm Edit bên trên để chọn bản ghi.';
      container.innerHTML = `
        <div style="padding:16px; border:1px dashed #CBD5E1; border-radius:8px; text-align:center; color:#64748B; font-size:12.5px;">
          ${noRecordsMsg}
        </div>
      `;
      return;
    }

    const getPkName = (tbl) => {
      if (tbl === 'employee') return 'employee_id';
      if (tbl === 'my_company') return 'my_company_id';
      if (tbl === 'company') return 'company_id';
      if (tbl === 'asset') return 'office_asset_id';
      if (tbl === 'service') return 'service_id';
      if (tbl === 'contact') return 'contact_id';
      if (tbl === 'policy') return 'policy_id';
      return 'id';
    };

    const getRecordLabel = (tbl, item) => {
      if (tbl === 'employee') return `${item.full_name || ''} (${item.email || ''})`.trim();
      if (tbl === 'my_company') return item.company_shortname || item.company_fullname || '';
      if (tbl === 'company') return item.company_shortname || item.company_fullname || '';
      if (tbl === 'asset') return `${item.asset_name || ''} [${item.office_asset_id || ''}]`.trim();
      if (tbl === 'service') return item.service_name || item.service_id || '';
      if (tbl === 'contact') return `${item.full_name || ''} (${item.email || ''})`.trim();
      if (tbl === 'policy') return item.policy_name || item.policy_id || '';
      return item.id || '';
    };

    const pk = getPkName(targetTable);
    const endpoint = targetTable === 'policy' ? '/policies' : `/table/${targetTable}`;
    
    let records = [];
    try {
      const recordsRes = await apiGet(`${endpoint}?${pk}=${recordIds.join(',')}&limit=1000`);
      records = recordsRes.data && Array.isArray(recordsRes.data) ? recordsRes.data : (Array.isArray(recordsRes) ? recordsRes : []);
    } catch (err) {
      console.warn(`Failed to load target records for table ${targetTable}:`, err);
    }

    const displayTableName = targetTable.toUpperCase().replace(/_/g, ' ');
    const badgeColor = actionType === 'Edit' ? '#2563EB' : '#DC2626';
    const recordsPrefix = typeof t === 'function' ? t('target_table.records_prefix', 'Bản ghi mục tiêu: ') : 'Bản ghi mục tiêu: ';
    const colDetail = typeof t === 'function' ? t('target_table.col_detail', 'Thông tin chi tiết') : 'Thông tin chi tiết';
    const colStatus = typeof t === 'function' ? t('target_table.col_status', 'Trạng thái') : 'Trạng thái';
    const colAction = typeof t === 'function' ? t('target_table.col_action', 'Thao tác') : 'Thao tác';

    let htmlBlock = `
      <div style="background:#FFF; border:1px solid #E2E8F0; border-radius:12px; box-shadow:0 1px 3px rgba(0,0,0,0.05); overflow:hidden;">
        <div style="padding:14px 18px; background:#F8FAFC; border-bottom:1px solid #E2E8F0; display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="badge" style="background:${badgeColor}; color:#FFF; font-weight:600; padding:3px 8px; border-radius:6px; font-size:11px;">${actionType}</span>
            <span style="font-weight:700; font-size:13px; color:#1E293B;">${recordsPrefix}${escapeHTML(displayTableName)}</span>
          </div>
        </div>
        
        <div style="overflow-x:auto;">
          <table style="width:100%; border-collapse:collapse; font-size:12.5px; text-align:left;">
            <thead>
              <tr style="background:#FFF; border-bottom:1px solid #F1F5F9; color:#475569;">
                <th style="padding:10px 18px; font-weight:600;">ID</th>
                <th style="padding:10px 18px; font-weight:600;">${colDetail}</th>
                <th style="padding:10px 18px; font-weight:600;">${colStatus}</th>
                <th style="padding:10px 18px; font-weight:600; text-align:right;">${colAction}</th>
              </tr>
            </thead>
            <tbody>
              ${recordIds.map(rowId => {
                const row = records.find(r => String(r[pk]) === String(rowId));
                
                // Tracing edit/delete status
                const logs = Array.isArray(configRecord.log) ? configRecord.log : [];
                const logEntry = logs.find(l => String(l.record_id) === String(rowId));
                
                let statusText = typeof t === 'function' ? t('target_table.status_not_edited', 'Chưa chỉnh sửa') : 'Chưa chỉnh sửa';
                let statusStyle = 'color: #64748B; font-style: italic;';
                if (logEntry) {
                  if (logEntry.action === 'Delete') {
                    statusText = typeof t === 'function' ? t('target_table.status_deleted', 'Đã xóa') : 'Đã xóa';
                    statusStyle = 'color: #EF4444; font-weight: 600;';
                  } else {
                    statusText = typeof t === 'function' ? t('target_table.status_edited', 'Đã chỉnh sửa') : 'Đã chỉnh sửa';
                    statusStyle = 'color: #10B981; font-weight: 600;';
                  }
                }

                const isDeletedState = logEntry && logEntry.action === 'Delete';
                const rowLabel = isDeletedState
                  ? (typeof t === 'function' ? t('target_table.deleted_fallback', 'Bản ghi ID {id} (Đã xóa)').replace('{id}', rowId) : `Bản ghi ID ${rowId} (Đã xóa)`)
                  : (row ? getRecordLabel(targetTable, row) : (typeof t === 'function' ? t('target_table.general_fallback', 'Bản ghi ID {id}').replace('{id}', rowId) : `Bản ghi ID ${rowId}`));

                let actionBtn = '';
                if (isProcessing) {
                  if (isDeletedState) {
                    actionBtn = `<span style="font-size:11px; color:#EF4444; font-style:italic;">${typeof t === 'function' ? t('target_table.status_deleted', 'Đã xóa') : 'Đã xóa'}</span>`;
                  } else {
                    if (actionType === 'Edit') {
                      actionBtn = `
                        <button class="btn" onclick="openEditModal('${targetTable}', '${rowId}')" style="background:#2563EB; color:#FFF; border:none; padding:4px 10px; font-size:11.5px; font-weight:600; border-radius:6px; height:28px; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                          <span class="material-symbols-rounded" style="font-size:14px;">edit</span> Edit Record
                        </button>
                      `;
                    } else {
                      actionBtn = `
                        <button class="btn" onclick="confirmDelete('${targetTable}', '${rowId}', '${escapeHTML(rowLabel)}')" style="background:#DC2626; color:#FFF; border:none; padding:4px 10px; font-size:11.5px; font-weight:600; border-radius:6px; height:28px; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                          <span class="material-symbols-rounded" style="font-size:14px;">delete</span> Delete Record
                        </button>
                      `;
                    }
                  }
                } else {
                  const lockedText = typeof t === 'function' ? t('target_table.locked_draft', 'Khóa (Chờ Processing)') : 'Khóa (Chờ Processing)';
                  actionBtn = `
                    <span style="font-size:11px; color:#94A3B8; font-style:italic;">${lockedText}</span>
                  `;
                }

                return `
                  <tr style="border-bottom:1px solid #F1F5F9; transition:background 0.1s;" onmouseover="this.style.background='#F8FAFC'" onmouseout="this.style.background='none'">
                    <td style="padding:10px 18px; font-family:monospace; color:#64748B;">${escapeHTML(rowId)}</td>
                    <td style="padding:10px 18px; font-weight:600; color:#1E293B;">${escapeHTML(rowLabel)}</td>
                    <td style="padding:10px 18px; font-size:12px; ${statusStyle}">${escapeHTML(statusText)}</td>
                    <td style="padding:10px 18px; text-align:right;">${actionBtn}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = htmlBlock;
  } catch (err) {
    console.error('Error rendering target table actual records:', err);
    container.innerHTML = `<div style="padding:16px; color:#DC2626; font-size:12.5px;">Lỗi tải bản ghi thực tế: ${err.message}</div>`;
  }
};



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
  
  const activeBtn = document.querySelector(`.wizard-tab[onclick*="${tabName}"]`);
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

  if (tabName === 'assign' && typeof window.initEmbeddedAssignTask === 'function') {
    const container = document.getElementById('embedded-assign-task-wizard-container');
    if (container && (!container.innerHTML || container.innerHTML.trim() === '')) {
      if (container._cleanup) { try { container._cleanup(); } catch(e) {} }
      window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
    }
  }
};

window.initEmbeddedAssignTask = async function(containerId) {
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

  container.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:16px; padding: 4px 0; min-height: 480px; position: relative;">
      <div>
        <label style="display:block;font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">${typeof t === 'function' ? t('assign_task.select_assignees', 'CHỌN NHÂN VIÊN GIAO VIỆC') : 'SELECT ASSIGNEES'} <span style="color:#EF4444;">*</span></label>
        <div class="searchable-multiselect-container" style="position: relative; width: 100%;">
          <div class="multiselect-trigger" style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 44px; padding: 6px 12px; cursor: pointer; background: var(--bg-primary); border: 1px solid var(--border); border-radius: 8px; box-sizing: border-box;">
            <div class="selected-pills" style="display: flex; flex-wrap: wrap; gap: 6px;"></div>
            <input type="text" class="multiselect-search-input" placeholder="${typeof t === 'function' ? t('assign_task.search_placeholder', 'Tìm kiếm và chọn nhân viên...') : 'Search and select employees...'}" style="border: none; outline: none; background: transparent; flex: 1; min-width: 120px; font-size: 13px; padding: 0; margin: 0; height: 28px; color: var(--text-primary); font-family: inherit;" autocomplete="off" />
            <span class="material-symbols-rounded" style="color: var(--text-muted); margin-left: auto; font-size: 20px; pointer-events: none;">arrow_drop_down</span>
          </div>
          <div class="multiselect-dropdown-list" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; margin-top: 4px; max-height: 180px; overflow-y: auto; z-index: 10000; box-shadow: var(--shadow); box-sizing: border-box; text-align: left;">
          </div>
        </div>
      </div>

      <!-- Dynamic Assignee Cards Container -->
      <div id="atm-assignees-container" style="display:flex; flex-direction:column; gap:16px;"></div>
    </div>
  `;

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
        const card = assigneesContainer.querySelector(`.assignee-card[data-employee-id="${id}"]`);
        if (card) card.remove();
      }
    });
    
    selectedEmployees.forEach(val => {
      const opt = resolvedOptions.find(o => o.value === val);
      const label = opt ? opt.label : val;
      
      const pill = document.createElement('span');
      pill.className = 'multiselect-pill';
      pill.style.cssText = 'display:inline-flex;align-items:center;gap:4px;background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:500;max-width:180px;white-space:nowrap;overflow:hidden;';
      pill.innerHTML = `
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;">${escapeHTML(label)}</span>
        <span class="remove-pill-btn" style="cursor:pointer;font-weight:700;margin-left:4px;opacity:0.6;flex-shrink:0;" onmouseover="this.style.opacity=1" onmouseout="this.style.opacity=0.6">✕</span>
      `;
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
        card.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
            <span style="font-weight: 700; font-size: 13px; color: var(--text-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1; padding-right:8px;">👤 ${escapeHTML(label)}</span>
            <button type="button" class="remove-assignee-card-btn" style="background: none; border: none; cursor: pointer; color: #EF4444; padding: 2px; display: inline-flex; flex-shrink: 0;" title="Remove employee"><span class="material-symbols-rounded" style="font-size: 16px;">delete</span></button>
          </div>
          
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
            <div>
              <label style="display:block; font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px;">DEADLINE</label>
              <input type="date" class="assignee-deadline" min="${new Date().toISOString().split('T')[0]}" style="width:100%; padding:8px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; outline:none; box-sizing:border-box; background:var(--bg-secondary); color:var(--text-primary);" />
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
        `;
        
        const fileInput = card.querySelector('.assignee-guide-file');
        const uploadBtn = card.querySelector('.assignee-upload-btn');
        const fileNameSpan = card.querySelector('.assignee-file-name');
        const fileB64Hidden = card.querySelector('.assignee-guide-file-b64');
        
        uploadBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => {
          const file = e.target.files[0];
          if (file) {
            fileNameSpan.textContent = `${file.name}`;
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
      dropdownList.innerHTML = `<div style="padding:10px 12px;font-size:13px;color:#9CA3AF;text-align:center;">No matching employees found</div>`;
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
};;





// Universal Dropdown Auto-closer on clicking outside or switching columns
document.addEventListener('click', function(e) {
  // Close any searchable dropdowns if not clicked inside
  document.querySelectorAll('.searchable-dropdown-container').forEach(c => {
    if (!c.contains(e.target)) {
      const list = c.querySelector('.searchable-dropdown-list');
      if (list) list.style.display = 'none';
    }
  });

  // Close any multiselect dropdowns if not clicked inside
  document.querySelectorAll('.searchable-multiselect-container').forEach(c => {
    if (!c.contains(e.target)) {
      const list = c.querySelector('.multiselect-dropdown-list');
      if (list) list.style.display = 'none';
    }
  });

  // Close row action menus if not clicked inside
  if (window.__rowActionDropdown && !window.__rowActionDropdown.contains(e.target) && !e.target.closest('.row-action-menu-btn')) {
    if (typeof closeRowActionDropdown === 'function') closeRowActionDropdown();
  }

  // Close table column filter panels if clicking on table headers or cells
  if (e.target.closest('th') || e.target.closest('td')) {
    document.querySelectorAll('.multiselect-dropdown-list, .searchable-dropdown-list').forEach(el => {
      el.style.display = 'none';
    });
  }
}, true);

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

  content.innerHTML = `<div class="loading"><div class="spinner"></div> Loading Tasks...</div>`;

  try {
    const promises = [
      apiGet('/table/assigned_task?slice=assigned_task&limit=1000')
    ];
    if (!selectCache['employee']) promises.push(getSelectOptions('employee'));
    if (!selectCache['request']) promises.push(getSelectOptions('request').catch(() => []));

    const [res] = await Promise.all(promises);
    const tasks = res.data && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
    currentData = tasks;

    let parentRequestsMap = new Map();
    try {
      const reqList = selectCache['request'] || [];
      reqList.forEach(r => parentRequestsMap.set(String(r.request_id || r.id), r));
    } catch(e) {}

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
        const isParentCompleted = String(parentStatus).toLowerCase() === 'completed' || String(parentStatus).toLowerCase() === 'closed' || String(parentStatus) === '9';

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

        let deadlineHtml = '';
        if (task.deadline) {
          const dlDate = new Date(task.deadline);
          const isOverdue = !isNaN(dlDate.getTime()) && dlDate < new Date() && col.id !== 'Completed';
          const dlColor = isOverdue ? '#EF4444' : '#64748B';
          const dlBg = isOverdue ? '#FEF2F2' : '#F1F5F9';
          deadlineHtml = `
            <div style="display:inline-flex; align-items:center; gap:4px; font-size:11px; color:${dlColor}; background:${dlBg}; padding:2px 8px; border-radius:6px; font-weight:500;">
              <span class="material-symbols-rounded" style="font-size:13px;">calendar_today</span>
              <span>${formatDateMON(task.deadline)}</span>
              ${isOverdue ? '<span style="font-weight:700; font-size:10px; text-transform:uppercase; margin-left:2px;">Overdue</span>' : ''}
            </div>
          `;
        }

        let attachmentsHtml = '';
        if (task.task_info_guide_file) {
          attachmentsHtml += `
            <span title="Attached File: ${escapeHTML(task.task_info_guide_file)}" style="display:inline-flex; align-items:center; color:#2563EB; background:#EFF6FF; padding:3px 6px; border-radius:4px; font-size:11px; gap:2px;">
              <span class="material-symbols-rounded" style="font-size:13px;">attach_file</span>
              <span>File</span>
            </span>
          `;
        }
        if (task.task_info_link) {
          attachmentsHtml += `
            <a href="${escapeHTML(task.task_info_link)}" target="_blank" onclick="event.stopPropagation();" title="Link: ${escapeHTML(task.task_info_link)}" style="display:inline-flex; align-items:center; color:#059669; background:#ECFDF5; padding:3px 6px; border-radius:4px; font-size:11px; gap:2px; text-decoration:none;">
              <span class="material-symbols-rounded" style="font-size:13px;">link</span>
              <span>Link</span>
            </a>
          `;
        }

        let actionsHtml = '';
        if (canUpdate) {
          if (col.id === 'Not started yet') {
            actionsHtml = `
              <div style="display:flex; gap:6px; margin-top:10px; border-top:1px solid #F1F5F9; padding-top:8px;" onclick="event.stopPropagation();">
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('${taskId}', 'Processing', event)" style="flex:1; height:26px !important; font-size:11px !important; background:#EFF6FF !important; color:#1D4ED8 !important; border:1px solid #BFDBFE !important; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; gap:4px; font-weight:600; cursor:pointer;">
                  <span class="material-symbols-rounded" style="font-size:14px;">play_arrow</span> Start
                </button>
              </div>
            `;
          } else if (col.id === 'Processing') {
            actionsHtml = `
              <div style="display:flex; gap:6px; margin-top:10px; border-top:1px solid #F1F5F9; padding-top:8px;" onclick="event.stopPropagation();">
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('${taskId}', 'Not started yet', event)" title="Move back" style="width:32px; height:26px !important; padding:0 !important; background:#F8FAFC !important; color:#64748B !important; border:1px solid #CBD5E1 !important; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; cursor:pointer;">
                  <span class="material-symbols-rounded" style="font-size:14px;">undo</span>
                </button>
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('${taskId}', 'Completed', event)" style="flex:1; height:26px !important; font-size:11px !important; background:#ECFDF5 !important; color:#047857 !important; border:1px solid #A7F3D0 !important; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; gap:4px; font-weight:600; cursor:pointer;">
                  <span class="material-symbols-rounded" style="font-size:14px;">check_circle</span> Complete
                </button>
              </div>
            `;
          } else if (col.id === 'Completed') {
            actionsHtml = `
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; border-top:1px solid #F1F5F9; padding-top:6px;" onclick="event.stopPropagation();">
                <span style="font-size:11px; color:#059669; display:inline-flex; align-items:center; gap:4px; font-weight:600;">
                  <span class="material-symbols-rounded" style="font-size:14px;">verified</span> Completed
                </span>
                <button type="button" class="btn btn-sm" onclick="quickUpdateTaskStatus('${taskId}', 'Processing', event)" style="height:22px !important; font-size:10px !important; background:none !important; border:none !important; color:#64748B !important; text-decoration:underline; cursor:pointer; padding:0 4px;">Reopen</button>
              </div>
            `;
          }
        } else if (isParentCompleted) {
          actionsHtml = `
            <div style="margin-top:8px; border-top:1px solid #F1F5F9; padding-top:6px; font-size:10.5px; color:#94A3B8; font-style:italic; display:flex; align-items:center; gap:4px;">
              <span class="material-symbols-rounded" style="font-size:12px;">lock</span> Parent request completed (Locked)
            </div>
          `;
        }

        cardsHtml += `
          <div class="task-kanban-card task-card" id="task-card-${taskId}" data-status="${col.id}" draggable="${canUpdate ? 'true' : 'false'}" ondragstart="handleTaskDragStart(event, '${taskId}')" ondragend="handleTaskDragEnd(event)" onclick="showUpdateTaskStatusModal('${taskId}')" style="background:#FFFFFF; border:1px solid #E2E8F0; border-radius:10px; padding:12px; margin-bottom:12px; box-shadow:0 1px 3px rgba(0,0,0,0.04); cursor:pointer; transition:all 0.2s ease; user-select:none;">
            <!-- Top row: IDs -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span style="font-family:monospace; font-size:11px; font-weight:700; color:#2563EB; background:#EFF6FF; padding:2px 6px; border-radius:4px;">#${taskId}</span>
              ${task.request_id ? `<span style="font-size:11px; color:#64748B; background:#F8FAFC; border:1px solid #E2E8F0; padding:1px 6px; border-radius:4px;">Req: ${task.request_id}</span>` : ''}
            </div>

            <!-- Description -->
            <div style="font-size:13px; font-weight:600; color:#1E293B; line-height:1.4; margin-bottom:10px; word-break:break-word;">
              ${escapeHTML(task.description || 'No description provided')}
            </div>

            <!-- Assignee info -->
            <div style="display:flex; align-items:center; gap:6px; margin-bottom:8px; font-size:11.5px; color:#475569;">
              <span class="material-symbols-rounded" style="font-size:15px; color:#94A3B8;">account_circle</span>
              <span style="font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(assigneeName)}</span>
            </div>

            <!-- Deadline & Attachments -->
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
              ${deadlineHtml}
              ${attachmentsHtml}
            </div>

            <!-- Action buttons -->
            ${actionsHtml}
          </div>
        `;
      });

      columnsHtml += `
        <div class="kanban-column" style="flex:1; min-width:300px; max-width:400px; display:flex; flex-direction:column; background:${col.columnBg}; border:1px solid #E2E8F0; border-top:${col.borderTop}; border-radius:12px; overflow:hidden; height:100%;">
          <!-- Column Header -->
          <div style="padding:12px 16px; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid #E2E8F0; background:#FFFFFF; flex-shrink:0;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="material-symbols-rounded" style="font-size:18px; color:${col.color};">${col.icon}</span>
              <h4 style="margin:0; font-size:13.5px; font-weight:700; color:#1E293B;">${col.title}</h4>
            </div>
            <span class="kanban-column-count" data-status="${col.id}" style="font-size:11.5px; font-weight:700; background:${col.badgeBg}; color:${col.badgeColor}; padding:2px 8px; border-radius:12px;">${colTasks.length}</span>
          </div>

          <!-- Column Cards Area -->
          <div class="kanban-column-body" ondragover="handleTaskDragOver(event)" ondragleave="handleTaskDragLeave(event)" ondrop="handleTaskDrop(event, '${col.id}')" style="flex:1; overflow-y:auto; padding:12px; transition:background 0.2s ease;">
            ${cardsHtml.length > 0 ? cardsHtml : `<div style="text-align:center; padding:32px 12px; color:#94A3B8; font-size:12px; font-style:italic;">No tasks in this stage</div>`}
          </div>
        </div>
      `;
    });

    content.innerHTML = `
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
          ${columnsHtml}
        </div>
      </div>
    `;

  } catch (err) {
    console.error('Failed to load Kanban board:', err);
    content.innerHTML = `<div style="padding:24px; color:#EF4444; font-size:13px;">Failed to load tasks: ${escapeHTML(err.message)}</div>`;
  }
}

