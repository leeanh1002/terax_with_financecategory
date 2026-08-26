const express = require('express');
const fs = require('fs');
const path = require('path');
const supportSync = require('./support');
const router = express.Router();
const pool = require('../db');
const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');
const RequestModel = require('../models/requestModel');
const { checkPermission, clearPermissionCache } = require('../helpers/permissionHelper');
const { broadcastSSE } = require('../helpers/sseHelper');
const { triggerNotifications } = require('../helpers/notificationHelper');
const { isAutomationActive, logAutomationRun } = require('../helpers/automationHelper');
const { validateTableData } = require('../helpers/validation');
const { generateSequentialId, tableConfigs } = require('../helpers/idGenerator');
const hashidHelper = require('../helpers/hashidHelper');

const { resolveStatusId, STATUS, enrichRecordWithStatusKeys, getStatusKey, enrichRecordWithStatusCatalog } = require('../helpers/statuses');

function convertStatusFieldsToIds(tableName, data) {
  if (!data || typeof data !== 'object') return;
  const table = tableName.toLowerCase();
  const tableMappings = STATUS[table];
  if (!tableMappings) return;

  for (const columnName of Object.keys(tableMappings)) {
    if (data[columnName] !== undefined) {
      if (data[columnName] === '' || data[columnName] === null) {
        data[columnName] = null;
      } else {
        const resolvedId = resolveStatusId(table, columnName, data[columnName]);
        if (resolvedId !== null) {
          data[columnName] = resolvedId;
        }
      }
    }
  }
}

function getRestoreStatusVal(tableName, colName, defaultVal) {
  const table = String(tableName || '').toLowerCase().trim();
  const col = String(colName || '').toLowerCase().trim();
  const resolved = resolveStatusId(table, col, defaultVal);
  if (resolved !== null) return resolved;

  if (table === 'employee' && col === 'status') return 17; // active
  if (table === 'request' && col === 'sr_status') return 1; // draft
  if (table === 'payment' && col === 'payment_status') return 30; // draft
  if (table === 'invoice' && col === 'invoice_status') return 34; // draft
  if (table === 'account' && col === 'account_status') return 19; // active
  if (table === 'service' && col === 'status') return 26; // draft
  if (table === 'asset' && col === 'status') return 21; // draft
  if (table === 'oppotunity' && col === 'status') return 52; // open

  return defaultVal;
}

const DEBUG_SQL = process.env.DEBUG_SQL === 'true';

const UPLOADS_DIR = path.join(__dirname, '../../public/uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  } catch (e) {}
}

function processBase64Fields(data, tableName) {
  if (!data || typeof data !== 'object') return data;
  const mimeToExt = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/svg+xml': 'svg',
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'text/plain': 'txt',
    'application/zip': 'zip',
    'application/x-zip-compressed': 'zip'
  };

  for (const [key, val] of Object.entries(data)) {
    if (typeof val === 'string' && val.startsWith('data:') && val.includes(';base64,')) {
      const matches = val.match(/^data:([^;]+);base64,(.+)$/);
      if (matches) {
        try {
          const mimeType = matches[1];
          const base64Data = matches[2];
          const buffer = Buffer.from(base64Data, 'base64');
          const ext = mimeToExt[mimeType] || 'bin';
          const filename = `${tableName}_${key}_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}.${ext}`;
          const filePath = path.join(UPLOADS_DIR, filename);
          fs.writeFileSync(filePath, buffer);
          data[key] = `/uploads/${filename}`;
          console.log(`[DiskUpload] Saved base64 field '${key}' in '${tableName}' to disk -> /uploads/${filename} (${buffer.length} bytes)`);
        } catch (err) {
          console.error(`[DiskUpload] Error saving base64 field '${key}':`, err.message);
        }
      }
    }
  }
  return data;
}

// Tables that live exclusively in crc_helpdesk_db
const HELPDESK_TABLES = ['ticket', 'ticket_comment', 'ticket_type'];

let _helpdeskPool = null;
function getHelpdeskPool() {
  if (_helpdeskPool) return _helpdeskPool;
  const mainDbUrl = process.env.DATABASE_URL || '';
  let helpdeskDbUrl;
  try {
    const parsed = new URL(mainDbUrl);
    parsed.pathname = '/crc_helpdesk_db';
    helpdeskDbUrl = parsed.toString();
  } catch (e) {
    helpdeskDbUrl = mainDbUrl.substring(0, mainDbUrl.lastIndexOf('/')) + '/crc_helpdesk_db';
  }
  _helpdeskPool = new Pool({ connectionString: helpdeskDbUrl, max: 10 });
  return _helpdeskPool;
}

let _cmsPool = null;
function getCmsPool() {
  if (_cmsPool) return _cmsPool;
  const mainDbUrl = process.env.DATABASE_URL || '';
  let cmsDbUrl;
  try {
    const parsed = new URL(mainDbUrl);
    parsed.pathname = '/cms_terax';
    cmsDbUrl = parsed.toString();
  } catch (e) {
    cmsDbUrl = mainDbUrl.substring(0, mainDbUrl.lastIndexOf('/')) + '/cms_terax';
  }
  _cmsPool = new Pool({ connectionString: cmsDbUrl, max: 10 });
  return _cmsPool;
}

// Return the correct pool based on tableName
function getPoolForTable(tableName) {
  return HELPDESK_TABLES.includes(tableName) ? getHelpdeskPool() : pool;
}

async function resolveRequestAndTypeForSource(source, referenceId, dbClient) {
  let reqId = null;
  let reqType = null;
  const src = String(source || '').toLowerCase().trim();

  try {
    if (src === 'contract') {
      const res = await dbClient.query('SELECT request, id__request, type FROM contract WHERE contract_id = $1', [referenceId]);
      if (res.rows.length > 0) {
        reqId = res.rows[0].request || res.rows[0].id__request || null;
        if (res.rows[0].type === '69') reqType = '6'; // Quy trình tạo hợp đồng bán ra
        else if (res.rows[0].type === '70') reqType = '5'; // Quy trình tạo hợp đồng mua vào
        else reqType = '4';
      }
    } else if (src === 'payment') {
      const res = await dbClient.query('SELECT p.request, c.request as contract_req FROM payment p LEFT JOIN contract c ON p.contract_id = c.contract_id WHERE p.payment_id = $1', [referenceId]);
      if (res.rows.length > 0) {
        reqId = res.rows[0].request || res.rows[0].contract_req || null;
        reqType = '4';
      }
    } else if (src === 'invoice') {
      const res = await dbClient.query('SELECT i.request, c.request as contract_req FROM invoice i LEFT JOIN contract c ON i.contract_id = c.contract_id WHERE i.invoice_id = $1', [referenceId]);
      if (res.rows.length > 0) {
        reqId = res.rows[0].request || res.rows[0].contract_req || null;
        reqType = '4';
      }
    } else if (src === 'mtr') {
      const res = await dbClient.query('SELECT request FROM mtr WHERE transaction_id = $1', [referenceId]);
      if (res.rows.length > 0) {
        reqId = res.rows[0].request || null;
        reqType = '4';
      }
    } else if (src === 'request') {
      reqId = referenceId;
    }

    if (reqId) {
      const reqRes = await dbClient.query('SELECT request_type FROM request WHERE request_id = $1', [reqId]);
      if (reqRes.rows.length > 0 && reqRes.rows[0].request_type) {
        reqType = reqRes.rows[0].request_type;
      }
    }
  } catch (err) {
    console.error('Error resolving request and type:', err);
  }

  if (!reqId) reqId = referenceId;
  if (!reqType) reqType = '4';

  return { reqId, reqType };
}

async function syncFinanceLogsForSource(source, referenceId, splits, txDate, dbClient) {
  // Soft delete old logs
  await dbClient.query(
    `UPDATE finance_logs SET deleted_at = CURRENT_TIMESTAMP WHERE reference_id = $1 AND source = $2 AND deleted_at IS NULL`,
    [referenceId, source]
  );

  const { reqId, reqType } = await resolveRequestAndTypeForSource(source, referenceId, dbClient);

  // Insert new splits
  if (splits && splits.length > 0) {
    for (const s of splits) {
      const logId = await generateSequentialId('finance_logs', dbClient);
      await dbClient.query(
        `INSERT INTO finance_logs (
          finance_log_id, reference_id, source, request, request_type, finance_id, nature, value, 
          transaction_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          logId, referenceId, source, reqId, reqType, s.finance_account || s.finance_id || s.finance_category_id, s.nature || 'Debit', Number(s.value || 0),
          txDate || new Date()
        ]
      );
    }
  }
}

async function syncFinanceLogsForPayment(paymentId, splits, paymentDate, userEmployeeId, dbClient) {
  await syncFinanceLogsForSource('Payment', paymentId, splits, paymentDate, dbClient);
}

async function autoResolveFinanceLogsForSource(source, referenceId, dbClient) {
  let recordTable = '';
  let idColumn = '';
  if (source === 'Contract') {
    recordTable = 'contract';
    idColumn = 'contract_id';
  } else if (source === 'Payment') {
    recordTable = 'payment';
    idColumn = 'payment_id';
  } else if (source === 'Invoice') {
    recordTable = 'invoice';
    idColumn = 'invoice_id';
  } else {
    return;
  }

  const recRes = await dbClient.query(
    `SELECT * FROM "${recordTable}" WHERE "${idColumn}" = $1`,
    [referenceId]
  );
  if (recRes.rows.length === 0) return;
  const rec = recRes.rows[0];

  const operId = rec.operation_program_id;
  if (!operId) return;

  const operRes = await dbClient.query(
    `SELECT finance_mappings FROM operation_program WHERE oper_id = $1`,
    [operId]
  );
  if (operRes.rows.length === 0) return;
  const oper = operRes.rows[0];

  let mappings = [];
  if (oper.finance_mappings) {
    mappings = typeof oper.finance_mappings === 'string' ? JSON.parse(oper.finance_mappings) : oper.finance_mappings;
  }
  if (!Array.isArray(mappings) || mappings.length === 0) return;

  let valBeforeVat = 0;
  let vatVal = 0;
  let rate = 1.0;
  let txDate = new Date();

  if (source === 'Contract') {
    valBeforeVat = parseFloat(rec.value_before_vat) || 0;
    vatVal = parseFloat(rec.vat_value) || 0;
    rate = parseFloat(rec.exchance_rate) || 1.0;
    txDate = rec.contract_signed_date || new Date();
  } else if (source === 'Payment') {
    valBeforeVat = parseFloat(rec.value) || 0;
    vatVal = parseFloat(rec.vat) || 0;
    rate = parseFloat(rec.exchange_rate) || 1.0;
    txDate = rec.payment_date || rec.due_date || new Date();
  } else if (source === 'Invoice') {
    valBeforeVat = parseFloat(rec.value_before_vat) || 0;
    vatVal = parseFloat(rec.vat_value) || 0;
    rate = parseFloat(rec.exchange_rate) || 1.0;
    txDate = rec.invoice_date || new Date();
  }

  const totalValue = valBeforeVat + vatVal;

  const splits = [];
  for (const m of mappings) {
    if (!m.finance_category_id) continue;
    let logVal = 0;
    const valType = String(m.value || '').toUpperCase();
    if (valType === 'WO VAT') {
      logVal = valBeforeVat;
    } else if (valType === 'VAT') {
      logVal = vatVal;
    } else if (valType === 'TOTAL VALUE') {
      logVal = totalValue;
    }

    logVal = logVal * rate;

    splits.push({
      finance_account: m.finance_category_id,
      finance_id: m.finance_category_id,
      nature: m.nature || 'Debit',
      value: logVal
    });
  }

  if (source === 'Payment') {
    await dbClient.query(
      `UPDATE payment SET finance_splits = $1 WHERE payment_id = $2`,
      [JSON.stringify(splits), referenceId]
    );
  } else if (source === 'Invoice') {
    await dbClient.query(
      `UPDATE invoice SET finance_splits = $1 WHERE invoice_id = $2`,
      [JSON.stringify(splits), referenceId]
    );
  } else if (source === 'Contract') {
    await dbClient.query(
      `UPDATE contract SET finance_splits = $1 WHERE contract_id = $2`,
      [JSON.stringify(splits), referenceId]
    );
  }

  // Soft delete old logs
  await dbClient.query(
    `UPDATE finance_logs SET deleted_at = CURRENT_TIMESTAMP WHERE reference_id = $1 AND source = $2 AND deleted_at IS NULL`,
    [referenceId, source]
  );

  const { reqId, reqType } = await resolveRequestAndTypeForSource(source, referenceId, dbClient);

  // Insert new splits
  if (splits.length > 0) {
    for (const s of splits) {
      const logId = await generateSequentialId('finance_logs', dbClient);
      await dbClient.query(
        `INSERT INTO finance_logs (
          finance_log_id, reference_id, source, request, request_type, finance_id, nature, value, 
          transaction_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          logId, referenceId, source, reqId, reqType, s.finance_account || s.finance_id, s.nature, Number(s.value || 0),
          txDate
        ]
      );
    }
  }
}

async function autoResolveFinanceSplitsAndLogs(paymentId, dbClient) {
  await autoResolveFinanceLogsForSource('Payment', paymentId, dbClient);
}

async function resolveTicketApprovals(data, client) {
  if (!data.ticket_type) return;
  try {
    const policyRes = await client.query(
      'SELECT tier_1_engineer, tier_2_engineer, tier_3_engineer, ticket_lead, sr_coordinator, processing_tier FROM ticket_type WHERE ticket_type_id = $1 OR ticket_name = $1',
      [data.ticket_type]
    );

    if (policyRes.rows.length === 0) return;
    const policy = policyRes.rows[0];
    const t1Config = policy.tier_1_engineer;


    if (policy.ticket_lead) data.policy_lead = policy.ticket_lead;
    if (policy.sr_coordinator) data.sr_coordinator = policy.sr_coordinator;

    let t1_eng = t1Config;
    if (t1_eng) {
      if (t1_eng.toLowerCase() === 'direct manager') {
        const empRes = await client.query(
          'SELECT direct_manager FROM employee WHERE email = $1',
          [data.requester]
        );
        if (empRes.rows.length > 0 && empRes.rows[0].direct_manager) {
          t1_eng = empRes.rows[0].direct_manager;
        }
      }

    }

    data.approval_level = 'Standard';

    const max_tiers = parseInt(policy.processing_tier, 10) || 3;


    data.tier_2_status = 'Not started yet';
    data.tier_3_status = 'Not started yet';
    data.sr_status = 12; // in_progress
    data.process_status = 15; // processing

    const steps = [];
    const tzTimeStr = new Date().toISOString();
    for (let i = 1; i <= max_tiers; i++) {
      const engineer = i === 1 ? t1_eng : (i === 2 ? policy.tier_2_engineer : policy.tier_3_engineer);
      steps.push({
        level: i,
        status: i === 1 ? 'Pending' : 'Not started yet',
        assigned_engineer: engineer || null,
        history: i === 1 ? [{ status: 'Pending', timestamp: tzTimeStr, by: 'system' }] : []
      });
    }

    data.processing_flow = JSON.stringify({
      total_levels: max_tiers,
      current_level: max_tiers > 0 ? 1 : 0,
      steps: steps
    });

  } catch (err) {
    console.error('Error resolving ticket approvals:', err);
    throw err;
  }
}

const ALLOWED_TABLES = [
  'account', 'action_rules',
  'asset', 'department',
  'employee', 'contract',
  'customize', 'column_permissions',
  'exception_rules',
  'company', 'invoice',
  'mtr', 'my_product_and_service',
  'operation_program', 'my_company',
  'oppotunity', 'payment',
  'permission_positions', 'permission_roles',
  'policy_and_program', 'project',
  'request', 'comment',
  'service', 'permission_levels',
  'contact', 'permission_exceptions',
  'my_location', 'cms_tenant_info',
  'ticket', 'ticket_comment', 'ticket_type',
  'v_finance', 'finance', 'finance_logs',
  'v_department', 'v_department_select', 'target_table',
  'assigned_task', 'task_subtask', 'request_rating', 'expense'
];

// Validate dynamic table names to prevent SQL Injection and unauthorized table access
router.param('tableName', (req, res, next, tableName) => {
  if (!ALLOWED_TABLES.includes(tableName)) {
    return res.status(403).json({ error: `Access denied: table '${tableName}' is invalid or restricted.` });
  }
  next();
});

// Middleware to extract user from headers (assuming JWT or simplified for now)
const getUserFromReq = (req) => {
  // Use the user object populated by the authenticate middleware
  return req.user || {};
};

// Helper to determine primary key from table name
function getPrimaryKey(tableName) {
  if (tableName === 'v_department' || tableName === 'v_department_select' || tableName === 'department') return 'department_id';
  if (tableName === 'operation_program') return 'oper_id';
  if (tableName === 'employee' || tableName === 'employee_active') return 'employee_id';
  if (tableName === 'policy_and_program') return 'policy_id';
  if (tableName === 'ticket_type') return 'ticket_type_id';
  if (tableName === 'comment' || tableName === 'ticket_comment') return 'comment_id';
  if (tableName === 'column_permissions') return 'id';
  if (['expense', 'action_rules', 'exception_rules', 'customize', 'my_product_and_service', 'notification', 'cms_tenant_info'].includes(tableName)) return 'id';
  if (tableName === 'asset') return 'office_asset_id';
  if (tableName === 'mtr') return 'transaction_id';
  if (tableName === 'assigned_task') return 'task_id';
  if (tableName === 'task_subtask') return 'subtask_id';
  return `${tableName}_id`;
}

const schemaCache = {};
async function getTableColumns(tableName, forceRefresh = false) {
  if (!forceRefresh && schemaCache[tableName] && schemaCache[tableName].length > 0) return schemaCache[tableName];
  try {
    const p = getPoolForTable(tableName);
    const res = await p.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`,
      [tableName]
    );
    const cols = res.rows.map(r => r.column_name);
    if (cols && cols.length > 0) {
      schemaCache[tableName] = cols;
    }
    return cols;
  } catch (err) {
    return [];
  }
}

const schemaDetailsCache = {};
async function getTableColumnTypes(tableName) {
  const cleanTableName = String(tableName || '').toLowerCase().trim();
  if (schemaDetailsCache[cleanTableName]) return schemaDetailsCache[cleanTableName];
  try {
    const p = getPoolForTable(cleanTableName);
    const res = await p.query(
      `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`,
      [cleanTableName]
    );
    const types = {};
    res.rows.forEach(r => {
      types[r.column_name] = r.data_type;
    });
    schemaDetailsCache[cleanTableName] = types;
    return types;
  } catch (err) {
    return {};
  }
}

async function cleanEmptyStringsForTable(tableName, data) {
  if (!data || typeof data !== 'object') return;
  const types = await getTableColumnTypes(tableName);
  for (const [col, val] of Object.entries(data)) {
    if (val === '') {
      const type = types[col];
      if (type) {
        const lowerType = type.toLowerCase();
        if (
          lowerType.includes('int') || 
          lowerType.includes('num') || 
          lowerType.includes('double') || 
          lowerType.includes('precision') || 
          lowerType.includes('real') || 
          lowerType.includes('date') || 
          lowerType.includes('time') || 
          lowerType.includes('bool')
        ) {
          data[col] = null;
        }
      }
    }
  }
}

function resetUnapprovedTierStatusesForDraft(data, oldRecord) {
  data.process_status = 7; // not_started

  let flow = oldRecord?.approval_flow;
  if (flow && typeof flow === 'string') {
    try {
      flow = JSON.parse(flow);
    } catch (e) {
      flow = null;
    }
  }

  if (flow && Array.isArray(flow.steps)) {
    flow.current_level = 1;
    flow.steps = flow.steps.map(step => ({
      ...step,
      status: 7, // not_started
      action_by: null,
      action_date: null
    }));
    data.approval_flow = JSON.stringify(flow);
  }
}

function valueContainsIdentity(value, identities) {
  if (!value) return false;
  const normalized = identities.map(v => String(v || '').trim().toLowerCase()).filter(Boolean);
  if (Array.isArray(value)) {
    return value.some(v => normalized.includes(String(v || '').trim().toLowerCase()));
  }
  return String(value || '')
    .split(',')
    .map(v => v.trim().replace(/^\[|\]$/g, '').toLowerCase())
    .some(v => normalized.includes(v));
}

function approvalFlowContainsApprover(flow, identities, pendingOnly = false) {
  if (!flow) return false;
  let parsed = flow;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch (e) {
      return false;
    }
  }
  if (!parsed || !Array.isArray(parsed.steps)) return false;

  return parsed.steps.some(step => {
    const matchesApprover = valueContainsIdentity(step.approver, identities);
    if (!matchesApprover) return false;
    if (!pendingOnly) return true;
    return String(step.status || '').trim().toLowerCase() === 'pending approval';
  });
}

async function isUserNamedOnRequest(targetRequest, user) {
  if (!user) return false;
  const userIds = [user.employee_id, user.email, user.username, 'vs-120']
    .map(v => String(v || '').trim().toLowerCase())
    .filter(Boolean);
  if (userIds.length === 0) return false;

  const roleName = String(user.role || '').toUpperCase();
  if (roleName === 'SUPER ADMIN') {
    return true;
  }

  const isNamed = valueContainsIdentity(targetRequest.requester, userIds) ||
    valueContainsIdentity(targetRequest.sr_creater, userIds) ||
    valueContainsIdentity(targetRequest.policy_lead, userIds) ||
    valueContainsIdentity(targetRequest.sr_owner, userIds) ||
    approvalFlowContainsApprover(targetRequest.approval_flow, userIds, false);

  if (isNamed) return true;

  // Check policy_and_program policy_lead
  if (targetRequest.request_type) {
    try {
      const polRes = await pool.query(
        `SELECT 1 FROM policy_and_program WHERE policy_id::text = $1 AND (LOWER(policy_lead) = ANY($2) OR LOWER(policy_lead) = 'vs-120') LIMIT 1`,
        [targetRequest.request_type.toString(), userIds]
      );
      if (polRes.rows.length > 0) return true;
    } catch (err) {}
  }

  // Check if tagged in comment
  if (targetRequest.request_id && user.employee_id) {
    try {
      const tagRes = await pool.query(
        `SELECT 1 FROM comment WHERE request::text = $1::text AND (LOWER(tag) LIKE LOWER($2) OR LOWER(tag) LIKE LOWER($3)) LIMIT 1`,
        [targetRequest.request_id, `%${user.employee_id.toLowerCase()}%`, `%${(user.email || '').toLowerCase()}%`]
      );
      if (tagRes.rows.length > 0) return true;
    } catch (err) {
      console.error('Error checking comment tags in isUserNamedOnRequest:', err);
    }
  }

  return false;
}

async function canUserViewRequestInView(targetRequest, user, viewName) {
  const normalizedView = String(viewName || '').toLowerCase().replace(/-/g, '_');
  if (!['my_request', 'my_approval', 'my_task', 'my_team'].includes(normalizedView)) return true;

  return await isUserNamedOnRequest(targetRequest, user);
}

// POST /api/table/:tableName/bulk (CSV Import Route)
router.post('/:tableName/bulk', async (req, res) => {
  const { tableName } = req.params;
  const records = req.body;
  if (!Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'Expected an array of records' });
  }

  const client = await getPoolForTable(tableName).connect();
  const userEmployeeId = req.user && req.user.employee_id ? req.user.employee_id : 'system';

  try {
    const dbCols = await getTableColumns(tableName);
    const pk = getPrimaryKey(tableName);

    // Helper to find exact column name regardless of case/spacing
    const findCol = (name) => dbCols.find(c => c.toLowerCase().replace(/\s+/g, '_') === name);

    const colCreatedBy = findCol('created_by');
    const colCreatedDate = findCol('created_date');
    const colUpdatedBy = findCol('updated_by');
    const colUpdatedDate = findCol('updated_date');
    const colLogs = findCol('logs') || findCol('log');

    await client.query('BEGIN');

    let bulkIdCounter = null;
    let tableConfig = tableConfigs[tableName];
    if (tableConfig) {
      await client.query(`LOCK TABLE "${tableName}" IN SHARE ROW EXCLUSIVE MODE`);
      const result = await client.query(`SELECT "${pk}" FROM "${tableName}"`);
      let maxSeq = 0;
      result.rows.forEach(row => {
        const val = row[pk];
        if (val) {
          const match = String(val).match(tableConfig.regex);
          if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxSeq) {
              maxSeq = num;
            }
          }
        }
      });
      bulkIdCounter = maxSeq;
    }

    for (const record of records) {
      let data = { ...record };
      let finalData = {};

      // 1. Alias Mapping & Cleaning
      for (const [key, val] of Object.entries(data)) {
        let cleanKey = key.toLowerCase().trim().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');

        // Smart Aliases
        if (cleanKey === 'company' && !findCol('company')) cleanKey = 'company_id';
        if (cleanKey === 'department' && !findCol('department')) cleanKey = 'department_id';

        const dbKey = findCol(cleanKey);
        if (dbKey) {
          finalData[dbKey] = (val === '' ? null : val);
        }
      }

      // 2. PK Generation
      if (!finalData[pk]) {
        if (bulkIdCounter !== null) {
          bulkIdCounter++;
          const seqStr = tableConfig.padding ? String(bulkIdCounter).padStart(tableConfig.padding, '0') : String(bulkIdCounter);
          finalData[pk] = `${tableConfig.prefix}${seqStr}`;
        } else {
          finalData[pk] = uuidv4();
        }
      }

      // 3. Audit Fields
      // We only set created_by/updated_by if necessary, DB trigger handles dates and logs.
      if (colCreatedBy && !finalData[colCreatedBy]) finalData[colCreatedBy] = userEmployeeId;
      if (colUpdatedBy && !finalData[colUpdatedBy]) finalData[colUpdatedBy] = userEmployeeId;

      const keys = Object.keys(finalData);
      if (keys.length === 0) continue;

      const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
      const query = `INSERT INTO "${tableName}" (${keys.join(', ')}) VALUES (${placeholders})`;
      await client.query(query, keys.map(k => finalData[k]));
    }
    await client.query('COMMIT');
    res.json({ message: `Successfully imported ${records.length} records into ${tableName}` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`Error bulk inserting into ${tableName}:`, err);
    res.status(500).json({ error: `Database error during bulk insert: ${err.message}` });
  } finally {
    client.release();
  }
});

// GET /api/table/account-currencies/all
router.get('/account-currencies/all', async (req, res) => {
  try {
    const result = await pool.query('SELECT DISTINCT currency FROM "account" WHERE currency IS NOT NULL AND TRIM(currency) <> \'\' AND account_status = 19 ORDER BY currency ASC');
    const currencies = result.rows.map(row => row.currency);
    res.json(currencies);
  } catch (err) {
    console.error('Error fetching unique currencies:', err);
    res.status(500).json({ error: 'Failed to fetch currencies' });
  }
});

// GET /api/table/:tableName
router.get('/:tableName', async (req, res) => {
  let { tableName } = req.params;
  if (tableName === 'comment' && req.query.ticket) {
    tableName = 'ticket_comment';
  }
  const { page = 1, limit = 50, search, summary: reqSummary, sort_by, sort_dir, ...filters } = req.query;
  const fromDateVal = filters.from_date || '1970-01-01';
  const toDateVal = filters.to_date || '9999-12-31';
  delete filters.from_date;
  delete filters.to_date;
  const offset = (page - 1) * limit;

  try {
    const user = getUserFromReq(req);
    // Backward compatibility interceptor: If frontend sends email or username in query, convert to employee_id
    if (user && user.employee_id) {
      const emailLower = (user.email || '').toLowerCase();
      const usernameLower = (user.username || '').toLowerCase();
      for (const key of Object.keys(filters)) {
        const val = filters[key];
        if (typeof val === 'string') {
          const valLower = val.toLowerCase();
          if (valLower === emailLower || valLower === usernameLower) {
            filters[key] = user.employee_id;
            req.query[key] = user.employee_id; // Just in case it's used elsewhere
          }
        }
      }
    }
    const isSuperAdmin = user && user.role && user.role.toUpperCase() === 'SUPER ADMIN';
    const dbCols = await getTableColumns(tableName);
    let whereClauses = [];
    let values = [];
    let valIdx = 1;

    if (dbCols.includes('deleted_at') && !isSuperAdmin) {
      whereClauses.push(`"${tableName}"."deleted_at" IS NULL`);
    }

    if (search) {
      whereClauses.push(`("${tableName}".*)::text ILIKE $${valIdx}`);
      values.push(`%${search}%`);
      valIdx++;
    }

    // Special interceptor for employee_related on request
    if (tableName === 'request' && filters.employee_related) {
      whereClauses.push(`(
        "request"."requester" = $${valIdx} OR
        "request"."sr_creater" = $${valIdx} OR
        "request"."policy_lead" = $${valIdx} OR
        $${valIdx} = ANY(COALESCE("request"."sr_owner", ARRAY[]::text[])) OR
        EXISTS (
          SELECT 1 FROM jsonb_array_elements(COALESCE("request"."approval_flow"->'steps', '[]'::jsonb)) AS step 
          WHERE LOWER(step->>'approver') = LOWER($${valIdx})
        )
      )`);
      values.push(filters.employee_related);
      valIdx++;
      delete filters.employee_related;
    }

    // Special interceptor for employee_related on asset
    if (tableName === 'asset' && filters.employee_related) {
      whereClauses.push(`(
        "asset"."current_owner" = $${valIdx} OR
        "asset"."request" IN (
          SELECT "request"."request_id"
          FROM "request"
          WHERE
            "request"."requester" = $${valIdx} OR
            "request"."sr_creater" = $${valIdx} OR
            "request"."policy_lead" = $${valIdx} OR
            $${valIdx} = ANY(COALESCE("request"."sr_owner", ARRAY[]::text[])) OR
            EXISTS (
              SELECT 1 FROM jsonb_array_elements(COALESCE("request"."approval_flow"->'steps', '[]'::jsonb)) AS step 
              WHERE LOWER(step->>'approver') = LOWER($${valIdx})
            )
        )
      )`);
      values.push(filters.employee_related);
      valIdx++;
      delete filters.employee_related;
    }

    // Special interceptor for employee_related on service
    if (tableName === 'service' && filters.employee_related) {
      whereClauses.push(`(
        "service"."request" IN (
          SELECT "request"."request_id"
          FROM "request"
          WHERE
            "request"."requester" = $${valIdx} OR
            "request"."sr_creater" = $${valIdx} OR
            "request"."policy_lead" = $${valIdx} OR
            $${valIdx} = ANY(COALESCE("request"."sr_owner", ARRAY[]::text[])) OR
            EXISTS (
              SELECT 1 FROM jsonb_array_elements(COALESCE("request"."approval_flow"->'steps', '[]'::jsonb)) AS step 
              WHERE LOWER(step->>'approver') = LOWER($${valIdx})
            )
        )
      )`);
      values.push(filters.employee_related);
      valIdx++;
      delete filters.employee_related;
    }



    // Special interceptor for employee_related on payment
    if (tableName === 'payment' && filters.employee_related) {
      whereClauses.push(`(
        "payment"."employee" = $${valIdx} OR
        "payment"."request" IN (
          SELECT "request"."request_id"
          FROM "request"
          WHERE
            "request"."requester" = $${valIdx} OR
            "request"."sr_creater" = $${valIdx} OR
            "request"."policy_lead" = $${valIdx} OR
            $${valIdx} = ANY(COALESCE("request"."sr_owner", ARRAY[]::text[])) OR
            EXISTS (
              SELECT 1 FROM jsonb_array_elements(COALESCE("request"."approval_flow"->'steps', '[]'::jsonb)) AS step 
              WHERE LOWER(step->>'approver') = LOWER($${valIdx})
            )
        )
      )`);
      values.push(filters.employee_related);
      valIdx++;
      delete filters.employee_related;
    }

    // Special interceptor for employee_related on expense
    if (tableName === 'expense' && filters.employee_related) {
      whereClauses.push(`(
        "expense"."id__employee" = $${valIdx} OR
        "expense"."id__request" IN (
          SELECT "request"."request_id"
          FROM "request"
          WHERE
            "request"."requester" = $${valIdx} OR
            "request"."sr_creater" = $${valIdx} OR
            "request"."policy_lead" = $${valIdx} OR
            $${valIdx} = ANY(COALESCE("request"."sr_owner", ARRAY[]::text[])) OR
            EXISTS (
              SELECT 1 FROM jsonb_array_elements(COALESCE("request"."approval_flow"->'steps', '[]'::jsonb)) AS step 
              WHERE LOWER(step->>'approver') = LOWER($${valIdx})
            )
        )
      )`);
      values.push(filters.employee_related);
      valIdx++;
      delete filters.employee_related;
    }

    // Dynamic WHERE based on query params (for Slices & Master-Detail)
    for (let [key, value] of Object.entries(filters)) {
      if (key === 'slice' || key === 'pk') continue; // Exclude system parameters

      if (tableName === 'expense') {
        if (key === 'request' || key === 'request_id' || key === 'id_request') key = 'id__request';
        if (key === 'employee' || key === 'employee_id') key = 'id__employee';
        if (key === 'my_company' || key === 'company_id') key = 'id__my_company';
      }

      const specialFilters = ['employee_related', 'my_company', 'contract_owner', 'fy', 'overdue', 'request_type', 'policy_name', 'payment_id', 'status'];
      if (!dbCols.includes(key) && !specialFilters.includes(key)) {
        continue;
      }

      if (key === 'payment_id' && tableName === 'finance_logs') {
        key = 'reference_id';
      }

      // Handle lookup field filtering from frontend (policy_name -> request_type)
      if (key === 'policy_name' && ['request', 'my_request', 'my_approval', 'my_task'].includes(tableName)) {
        key = 'request_type';
        const policyNames = typeof value === 'string' ? value.split(',') : [value];
        if (policyNames.includes('Opportunity')) {
          const otherPolicies = policyNames.filter(p => p !== 'Opportunity');
          let conditions = [`"policy_name" ILIKE 'OPPORTUNITY%'`];
          if (otherPolicies.length > 0) {
            const inPlaceholders = otherPolicies.map((_, i) => `$${valIdx + i}`).join(', ');
            conditions.push(`"policy_name" IN (${inPlaceholders})`);
            values.push(...otherPolicies);
            valIdx += otherPolicies.length;
          }
          whereClauses.push(`"${tableName}"."${key}" IN (SELECT "policy_id" FROM "policy_and_program" WHERE ${conditions.join(' OR ')})`);
        } else {
          const inPlaceholders = policyNames.map((_, i) => `$${valIdx + i}`).join(', ');
          whereClauses.push(`"${tableName}"."${key}" IN (SELECT "policy_id" FROM "policy_and_program" WHERE "policy_name" IN (${inPlaceholders}))`);
          values.push(...policyNames);
          valIdx += policyNames.length;
        }
        continue;
      }

      // Remap status to sr_status for request
      if (key === 'status' && tableName === 'request') {
        key = 'sr_status';
      }

      // Handle lookup field filtering from frontend (my_company -> company_id)
      if (key === 'my_company' && ['payment', 'employee', 'service', 'asset', 'mtr', 'account', 'contract'].includes(tableName)) {
        const companyNames = typeof value === 'string' ? value.split(',') : [value];
        const isNumeric = companyNames.every(val => !isNaN(parseInt(val, 10)) && String(parseInt(val, 10)) === String(val).trim());

        if (isNumeric) {
          const inPlaceholders = companyNames.map((_, i) => `$${valIdx + i}`).join(', ');
          
          if (tableName === 'employee') {
            whereClauses.push(`"${tableName}"."company_id" IN (${inPlaceholders})`);
          } else if (tableName === 'account') {
            whereClauses.push(`"${tableName}"."company_entity" IN (${inPlaceholders})`);
          } else if (tableName === 'contract') {
            whereClauses.push(`"${tableName}"."my_company"::text IN (${inPlaceholders})`);
          } else {
            whereClauses.push(`"${tableName}"."company_id" IN (${inPlaceholders})`);
          }
          values.push(...companyNames);
          valIdx += companyNames.length;
        } else {
          const inPlaceholders = companyNames.map((_, i) => `$${valIdx + i}`).join(', ');
          if (tableName === 'employee') {
            whereClauses.push(`"${tableName}"."company_id" IN (SELECT "my_company_id" FROM "my_company" WHERE "company_shortname" IN (${inPlaceholders}) OR "company_fullname" IN (${inPlaceholders}))`);
          } else if (tableName === 'account') {
            whereClauses.push(`"${tableName}"."company_entity" IN (SELECT "my_company_id" FROM "my_company" WHERE "company_shortname" IN (${inPlaceholders}) OR "company_fullname" IN (${inPlaceholders}))`);
          } else if (tableName === 'contract') {
            whereClauses.push(`"${tableName}"."my_company"::text IN (SELECT "my_company_id" FROM "my_company" WHERE "company_shortname" IN (${inPlaceholders}) OR "company_fullname" IN (${inPlaceholders}))`);
          } else {
            whereClauses.push(`"${tableName}"."company_id" IN (${inPlaceholders})`);
          }
          values.push(...companyNames);
          valIdx += companyNames.length;
        }
        continue;
      }

      // Handle contract_owner filter for contract module
      if (key === 'contract_owner' && tableName === 'contract') {
        const ownerNames = typeof value === 'string' ? value.split(',') : [value];
        const inPlaceholders = ownerNames.map((_, i) => `$${valIdx + i}`).join(', ');
        whereClauses.push(`"${tableName}"."contract_owner" IN (SELECT "employee_id" FROM "employee" WHERE "full_name" IN (${inPlaceholders}) OR "email" IN (${inPlaceholders}))`);
        values.push(...ownerNames);
        valIdx += ownerNames.length;
        continue;
      }

      // Handle fy (Fiscal Year) filter for payment
      if (key === 'fy' && tableName === 'payment') {
        const fys = typeof value === 'string' ? value.split(',') : [value];
        const fyConditions = fys.map(fy => {
          const year = parseInt(fy, 10);
          if (!isNaN(year)) {
            return `EXTRACT(YEAR FROM "${tableName}"."due_date") = ${year}`;
          }
          return false;
        }).filter(Boolean);
        if (fyConditions.length > 0) {
          whereClauses.push(`(${fyConditions.join(' OR ')})`);
        }
        continue;
      }

      // Handle fy (Fiscal Year) filter for contract
      if (key === 'fy' && tableName === 'contract') {
        const fys = typeof value === 'string' ? value.split(',') : [value];
        const fyConditions = fys.map(fy => {
          const year = parseInt(fy, 10);
          if (!isNaN(year)) {
            return `EXTRACT(YEAR FROM "${tableName}"."contract_signed_date") = ${year}`;
          }
          return false;
        }).filter(Boolean);
        if (fyConditions.length > 0) {
          whereClauses.push(`(${fyConditions.join(' OR ')})`);
        }
        continue;
      }

      // Handle overdue filter for payment
      if (key === 'overdue' && tableName === 'payment') {
        const overdueRanges = typeof value === 'string' ? value.split(',') : [value];
        const overdueConditions = overdueRanges.map(range => {
          const r = range.trim();
          const unpaidCond = `"${tableName}"."payment_status" <> 32 AND "${tableName}"."due_date" < CURRENT_DATE`;
          if (r === '0 - 30 days') {
            return `(${unpaidCond} AND CURRENT_DATE - "${tableName}"."due_date" <= 30)`;
          } else if (r === '30 - 60 days') {
            return `(${unpaidCond} AND CURRENT_DATE - "${tableName}"."due_date" > 30 AND CURRENT_DATE - "${tableName}"."due_date" <= 60)`;
          } else if (r === '60 - 90 days') {
            return `(${unpaidCond} AND CURRENT_DATE - "${tableName}"."due_date" > 60 AND CURRENT_DATE - "${tableName}"."due_date" <= 90)`;
          } else if (r === 'Over 90 days') {
            return `(${unpaidCond} AND CURRENT_DATE - "${tableName}"."due_date" > 90)`;
          }
          return 'FALSE';
        }).filter(Boolean);
        if (overdueConditions.length > 0) {
          whereClauses.push(`(${overdueConditions.join(' OR ')})`);
        }
        continue;
      }

      if (key === 'request_type' && tableName === 'request') {
        const arrValues = typeof value === 'string' ? value.split(',') : [value];
        if (arrValues.includes('VIRTUAL_OPPORTUNITY')) {
          const otherValues = arrValues.filter(p => p !== 'VIRTUAL_OPPORTUNITY');
          let conditions = [`"${tableName}"."request_type" IN (SELECT "policy_id" FROM "policy_and_program" WHERE "policy_name" ILIKE 'OPPORTUNITY%')`];
          if (otherValues.length > 0) {
            const inPlaceholders = otherValues.map((_, i) => `$${valIdx + i}`).join(', ');
            conditions.push(`"${tableName}"."request_type" IN (${inPlaceholders})`);
            values.push(...otherValues);
            valIdx += otherValues.length;
          }
          whereClauses.push(`(${conditions.join(' OR ')})`);
          continue;
        }
      }

      if (typeof value === 'string' && value.includes(',')) {
        // Support bulk lookup via IN operator
        const rawValues = value.split(',');
        const inValues = rawValues.map(v => {
          const resolved = resolveStatusId(tableName, key, v.trim());
          return (resolved !== null && resolved !== undefined) ? resolved : v.trim();
        });
        const inPlaceholders = inValues.map((_, i) => `$${valIdx + i}`).join(', ');
        whereClauses.push(`"${tableName}"."${key}" IN (${inPlaceholders})`);
        values.push(...inValues);
        valIdx += inValues.length;
      } else {
        const resolved = resolveStatusId(tableName, key, value);
        const finalVal = (resolved !== null && resolved !== undefined) ? resolved : value;
        whereClauses.push(`"${tableName}"."${key}" = $${valIdx}`);
        values.push(finalVal);
        valIdx++;
      }
    }

    // === SUBDOMAIN ISOLATION FOR MULTI-TENANCY ===
    const requestHost = (req.headers.host || '').split(':')[0].toLowerCase();
    const isHelpdeskHost = requestHost === 'support.terax.ai';
    const isMainHost = requestHost === 'terax.ai' || requestHost === 'localhost' || requestHost === '127.0.0.1' || !requestHost;
    if (!isHelpdeskHost && !isMainHost) {
      if (tableName === 'cms_tenant_info') {
        whereClauses.push(`("${tableName}"."tenant_domain" = $${valIdx})`);
        values.push(requestHost);
        valIdx++;
      } else if (tableName === 'ticket') {
        whereClauses.push(`("${tableName}"."subdomain" = $${valIdx} OR "${tableName}"."subdomain" IS NULL OR "${tableName}"."subdomain" = '')`);
        values.push(requestHost);
        valIdx++;
      } else {
        const hasTicketCol = dbCols.includes('ticket');
        const hasRequestCol = dbCols.includes('request');
        if (hasTicketCol) {
          whereClauses.push(`("${tableName}"."ticket" IN (SELECT "ticket_id" FROM "ticket" WHERE "subdomain" = $${valIdx} OR "subdomain" IS NULL OR "subdomain" = ''))`);
          values.push(requestHost);
          valIdx++;
        }
      }
    }

    // === ROW-LEVEL SECURITY: Restrict request and child tables visibility by user identity ===
    const tablesWithRequestCol = ['mtr', 'payment', 'comment', 'service', 'contract', 'asset', 'invoice', 'expense'];
    if (tableName === 'request' || tablesWithRequestCol.includes(tableName) || tableName === 'account') {
      const userForFilter = getUserFromReq(req);
      const isGlobalAdmin = userForFilter.role && (
        userForFilter.role.toUpperCase() === 'SUPER ADMIN' ||
        userForFilter.role.toUpperCase() === 'HR' ||
        userForFilter.role.toUpperCase() === 'ADMINISTRATOR' ||
        userForFilter.role.toUpperCase() === 'ADMIN'
      );
      if (userForFilter.employee_id) {
        const userEmpId = (userForFilter.employee_id || '').toLowerCase();
        if (tableName === 'request') {
          whereClauses.push(`(
            LOWER("request"."requester") = $${valIdx} OR
            LOWER("request"."sr_creater") = $${valIdx} OR
            $${valIdx} = ANY(SELECT LOWER(x) FROM UNNEST("request"."sr_owner") x) OR
            LOWER("request"."policy_lead") = $${valIdx} OR
            EXISTS (SELECT 1 FROM jsonb_array_elements("request".approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = $${valIdx}) OR
            EXISTS (SELECT 1 FROM "employee" mgr WHERE LOWER(mgr.employee_id) = $${valIdx} AND LOWER(mgr.employee_id) = (SELECT LOWER(emp.direct_manager) FROM "employee" emp WHERE LOWER(emp.employee_id) = ANY(SELECT LOWER(x) FROM UNNEST("request"."sr_owner") x) LIMIT 1)) OR
            EXISTS (SELECT 1 FROM "comment" c WHERE LOWER(c.request) = LOWER("request".request_id) AND LOWER(c.tag) LIKE LOWER('%' || $${valIdx} || '%'))
          )`);
        } else if (tableName === 'account') {
          whereClauses.push(`(
            string_to_array(REPLACE(LOWER(COALESCE("account"."finance_control", '')), ' ', ''), ',') @> ARRAY[$${valIdx}] OR
            string_to_array(REPLACE(LOWER(COALESCE("account"."transaction_managed_by", '')), ' ', ''), ',') @> ARRAY[$${valIdx}]
          )`);
        } else if (tableName === 'mtr') {
          let extraOwnerConds = [];
          if (dbCols.includes('employee')) extraOwnerConds.push(`LOWER(COALESCE("${tableName}"."employee", '')) = $${valIdx}`);
          if (dbCols.includes('created_by')) extraOwnerConds.push(`LOWER(COALESCE("${tableName}"."created_by", '')) = $${valIdx}`);
          const extraStr = extraOwnerConds.length > 0 ? ' OR ' + extraOwnerConds.join(' OR ') : '';

          whereClauses.push(`(
            "${tableName}"."request" IS NULL OR
            NOT EXISTS (SELECT 1 FROM "request" r WHERE LOWER(r.request_id) = LOWER("${tableName}"."request")) OR
            LOWER("${tableName}"."request") IN (
              SELECT LOWER(request_id)
              FROM "request"
              WHERE
                LOWER(requester) = $${valIdx} OR
                LOWER(sr_creater) = $${valIdx} OR
                $${valIdx} = ANY(SELECT LOWER(x) FROM UNNEST(sr_owner) x) OR
                LOWER(policy_lead) = $${valIdx} OR
                EXISTS (SELECT 1 FROM jsonb_array_elements(approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = $${valIdx}) OR
                EXISTS (SELECT 1 FROM "employee" mgr WHERE LOWER(mgr.employee_id) = $${valIdx} AND LOWER(mgr.employee_id) = (SELECT LOWER(emp.direct_manager) FROM "employee" emp WHERE LOWER(emp.employee_id) = ANY(SELECT LOWER(x) FROM UNNEST(sr_owner) x) LIMIT 1)) OR
                EXISTS (SELECT 1 FROM "comment" c WHERE LOWER(c.request) = LOWER(request_id) AND LOWER(c.tag) LIKE LOWER('%' || $${valIdx} || '%'))
            ) OR EXISTS (
              SELECT 1 FROM "account" acc
              WHERE acc.account_id = "${tableName}"."account" AND (
                string_to_array(REPLACE(REPLACE(LOWER(COALESCE(acc.finance_control, '')), ' ', ''), '@mps-aisa.com', '@mps-asia.com'), ',') @> ARRAY[$${valIdx}] OR
                string_to_array(REPLACE(REPLACE(LOWER(COALESCE(acc.transaction_managed_by, '')), ' ', ''), '@mps-aisa.com', '@mps-asia.com'), ',') @> ARRAY[$${valIdx}]
              )
            )${extraStr}
          )`);
        } else {
          let reqCol = dbCols.includes('id__request') ? 'id__request' : (dbCols.includes('id_request') ? 'id_request' : 'request');
          let extraOwnerConds = [];
          if (dbCols.includes('employee')) extraOwnerConds.push(`LOWER(COALESCE("${tableName}"."employee", '')) = $${valIdx}`);
          if (dbCols.includes('id__employee')) extraOwnerConds.push(`LOWER(COALESCE("${tableName}"."id__employee", '')) = $${valIdx}`);
          if (dbCols.includes('created_by')) extraOwnerConds.push(`LOWER(COALESCE("${tableName}"."created_by", '')) = $${valIdx}`);
          const extraStr = extraOwnerConds.length > 0 ? ' OR ' + extraOwnerConds.join(' OR ') : '';

          whereClauses.push(`(
            "${tableName}"."${reqCol}" IS NULL OR
            NOT EXISTS (SELECT 1 FROM "request" r WHERE LOWER(r.request_id) = LOWER("${tableName}"."${reqCol}")) OR
            LOWER("${tableName}"."${reqCol}") IN (
              SELECT LOWER(request_id)
              FROM "request"
              WHERE
                LOWER(requester) = $${valIdx} OR
                LOWER(sr_creater) = $${valIdx} OR
                $${valIdx} = ANY(SELECT LOWER(x) FROM UNNEST(sr_owner) x) OR
                LOWER(policy_lead) = $${valIdx} OR
                EXISTS (SELECT 1 FROM jsonb_array_elements(approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = $${valIdx}) OR
                EXISTS (SELECT 1 FROM "employee" mgr WHERE LOWER(mgr.employee_id) = $${valIdx} AND LOWER(mgr.employee_id) = (SELECT LOWER(emp.direct_manager) FROM "employee" emp WHERE LOWER(emp.employee_id) = ANY(SELECT LOWER(x) FROM UNNEST("request"."sr_owner") x) LIMIT 1)) OR
                EXISTS (SELECT 1 FROM "comment" c WHERE LOWER(c.request) = LOWER(request_id) AND LOWER(c.tag) LIKE LOWER('%' || $${valIdx} || '%'))
            )${extraStr}
          )`);
        }
        values.push(userEmpId);
        valIdx++;
      }
    }

    if (tableName === 'assigned_task' || tableName === 'task_subtask') {
      const userForFilter = getUserFromReq(req);
      if (userForFilter.employee_id) {
        const userEmpId = (userForFilter.employee_id || '').toLowerCase();
        const isGlobalAdmin = userForFilter.role && (
          userForFilter.role.toUpperCase() === 'SUPER ADMIN' ||
          userForFilter.role.toUpperCase() === 'HR' ||
          userForFilter.role.toUpperCase() === 'ADMINISTRATOR' ||
          userForFilter.role.toUpperCase() === 'ADMIN'
        );

        if (tableName === 'assigned_task') {
          const hasRequestFilter = req.query.request_id || req.query.request;
          if (hasRequestFilter) {
            if (!isGlobalAdmin) {
              whereClauses.push(`(
                LOWER("assigned_task"."employee_id") = $${valIdx} OR
                LOWER("assigned_task"."request_id") IN (
                  SELECT LOWER(request_id)
                  FROM "request"
                  WHERE
                    LOWER(requester) = $${valIdx} OR
                    LOWER(sr_creater) = $${valIdx} OR
                    $${valIdx} = ANY(SELECT LOWER(x) FROM UNNEST(sr_owner) x) OR
                    LOWER(policy_lead) = $${valIdx} OR
                    EXISTS (SELECT 1 FROM jsonb_array_elements(approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = $${valIdx})
                )
              )`);
              values.push(userEmpId);
              valIdx++;
            }
          } else {
            // General view (My Tasks list): EVERYONE (including Super Admin) only sees their own tasks
            whereClauses.push(`LOWER("assigned_task"."employee_id") = $${valIdx}`);
            values.push(userEmpId);
            valIdx++;
            whereClauses.push(`"assigned_task"."request_status" IN (8, 9)`);
          }
        } else if (tableName === 'task_subtask') {
          const hasTaskFilter = req.query.task_id || req.query.task;
          if (hasTaskFilter) {
            if (!isGlobalAdmin) {
              whereClauses.push(`(
                LOWER("task_subtask"."task_id") IN (
                  SELECT LOWER(task_id)
                  FROM "assigned_task"
                  WHERE
                    LOWER(employee_id) = $${valIdx} OR
                    LOWER(request_id) IN (
                      SELECT LOWER(request_id)
                      FROM "request"
                      WHERE
                        LOWER(requester) = $${valIdx} OR
                        LOWER(sr_creater) = $${valIdx} OR
                        $${valIdx} = ANY(SELECT LOWER(x) FROM UNNEST(sr_owner) x) OR
                        LOWER(policy_lead) = $${valIdx} OR
                        EXISTS (SELECT 1 FROM jsonb_array_elements(approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = $${valIdx})
                    )
                )
              )`);
              values.push(userEmpId);
              valIdx++;
            }
          } else {
            // General view: only show subtasks of tasks assigned to the user
            whereClauses.push(`(
              LOWER("task_subtask"."task_id") IN (
                SELECT LOWER(task_id)
                FROM "assigned_task"
                WHERE LOWER(employee_id) = $${valIdx}
              )
            )`);
            values.push(userEmpId);
            valIdx++;
          }
        }
      }
    }
    // ====================================================================

    // Check Slice Permissions
    const sliceName = req.query.slice || tableName;
    const hasAccess = await checkPermission('exception_rules', sliceName, user);
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied: You do not have permission to view this slice.' });
    }

    const whereStr = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    let baseTableOrCTE = `"${tableName}"`;
    if (tableName === 'contract') {
      baseTableOrCTE = `(
        SELECT c.*, sc.status_key AS type_key, sc.color_code AS type_color
        FROM "contract" c
        LEFT JOIN status_catalog sc ON c.type = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'invoice') {
      baseTableOrCTE = `(
        SELECT i.*, sc.status_key AS invoice_status_key, sc.color_code AS invoice_status_color
        FROM "invoice" i
        LEFT JOIN status_catalog sc ON i.invoice_status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'account') {
      baseTableOrCTE = `(
        SELECT a.*, sc.status_key AS account_status_key, sc.color_code AS account_status_color,
          COALESCE((SELECT SUM(CASE WHEN transaction_type = 'Incoming payment' THEN amount WHEN transaction_type = 'Outgoing payment' THEN -amount ELSE 0 END) FROM "mtr" WHERE account = a.account_id), 0) as balance,
          COALESCE((SELECT SUM(CASE WHEN transaction_type = 'Incoming payment' THEN amount WHEN transaction_type = 'Outgoing payment' THEN -amount ELSE 0 END) FROM "mtr" WHERE account = a.account_id), 0) * COALESCE(a.exchange_rate, 1) as balance_in_vnd,
          (SELECT MAX(transaction_date) FROM "mtr" WHERE account = a.account_id) as latest_transaction_date
        FROM "account" a
        LEFT JOIN status_catalog sc ON a.account_status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'asset') {
      baseTableOrCTE = `(
        SELECT a.*, sc.status_key AS status_key, sc.color_code AS status_color, COALESCE(mc_owner.company_shortname, mc_req.company_shortname) as company_id, 
               (CASE WHEN LOWER(COALESCE(e.status::text, '')) IN ('inactive', '18') THEN COALESCE(e.email, e.username, e.full_name) ELSE CASE WHEN e.email IS NOT NULL AND e.email <> '' THEN e.full_name || ' (' || e.email || ')' ELSE e.full_name END END) as current_owner_name
        FROM "asset" a
        LEFT JOIN "employee" e ON a.current_owner = e.employee_id
        LEFT JOIN "my_company" mc_owner ON e.company_id = mc_owner.my_company_id
        LEFT JOIN "request" r ON a.request = r.request_id
        LEFT JOIN "employee" e_req ON r.requester = e_req.employee_id
        LEFT JOIN "my_company" mc_req ON e_req.company_id = mc_req.my_company_id
        LEFT JOIN status_catalog sc ON a.status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'service') {
      baseTableOrCTE = `(
        SELECT s.*, sc.status_key AS status_key, sc.color_code AS status_color, COALESCE(s.my_company, mc.company_shortname) as company_id, 
               (CASE WHEN LOWER(COALESCE(e.status::text, '')) IN ('inactive', '18') THEN COALESCE(e.email, e.username, e.full_name) ELSE CASE WHEN e.email IS NOT NULL AND e.email <> '' THEN e.full_name || ' (' || e.email || ')' ELSE e.full_name END END) as requester,
          0::numeric as value,
          null::text as currency,
          0::numeric as value_in_base_currency
        FROM "service" s
        LEFT JOIN "request" r ON s.request = r.request_id
        LEFT JOIN "employee" e ON r.requester = e.employee_id
        LEFT JOIN "my_company" mc ON e.company_id = mc.my_company_id
        LEFT JOIN status_catalog sc ON s.status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'mtr') {
      baseTableOrCTE = `(
        SELECT m.*, sc.status_key AS status_key, sc.color_code AS status_color, mc.company_shortname as company_id,
          acc.currency, acc.account_number, acc.account_status as account_status,
          m.amount * COALESCE(m.exchange_rate, acc.exchange_rate, 1) as value_in_base_currency,
          (SELECT p.payment_id FROM "payment" p WHERE p.transaction_id = m.transaction_id LIMIT 1) as payment_id
        FROM "mtr" m
        LEFT JOIN "account" acc ON m.account = acc.account_id
        LEFT JOIN "my_company" mc ON acc.company_entity = mc.my_company_id
        LEFT JOIN status_catalog sc ON m.status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'payment') {
      baseTableOrCTE = `(
        SELECT p.*, sc.status_key AS payment_status_key, sc.color_code AS payment_status_color, mc.company_shortname as company_id, 
               (CASE WHEN LOWER(COALESCE(e.status::text, '')) IN ('inactive', '18') THEN COALESCE(e.email, e.username, e.full_name) ELSE CASE WHEN e.email IS NOT NULL AND e.email <> '' THEN e.full_name || ' (' || e.email || ')' ELSE e.full_name END END) as requester,
          ROUND(COALESCE(p.value, 0) * COALESCE(p.exchange_rate, 1)) as value_in_vnd
        FROM "payment" p
        LEFT JOIN "request" r ON p.request = r.request_id
        LEFT JOIN "employee" e ON r.requester = e.employee_id
        LEFT JOIN "my_company" mc ON e.company_id = mc.my_company_id
        LEFT JOIN status_catalog sc ON p.payment_status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'expense') {
      baseTableOrCTE = `(
        SELECT ex.*,
               ex.id__request AS request,
               ex.id__employee AS employee,
               ex.id__my_company AS my_company,
               ex.value_before_vat AS value,
               (CASE WHEN LOWER(COALESCE(e.status::text, '')) IN ('inactive', '18') THEN COALESCE(e.email, e.username, e.full_name) ELSE CASE WHEN e.email IS NOT NULL AND e.email <> '' THEN e.full_name || ' (' || e.email || ')' ELSE e.full_name END END) as requester,
               ROUND(COALESCE(ex.value_before_vat, 0) * COALESCE(ex.exchange_rate, 1)) as value_in_vnd
        FROM "expense" ex
        LEFT JOIN "request" r ON ex.id__request = r.request_id
        LEFT JOIN "employee" e ON ex.id__employee = e.employee_id OR r.requester = e.employee_id
      ) as "${tableName}"`;
    } else if (tableName === 'finance_logs') {
      baseTableOrCTE = `(
        SELECT fl.*,
          COALESCE(
            CASE 
              WHEN LOWER(COALESCE(fl.source, '')) = 'contract' THEN COALESCE(c.contract_name_or_description, c.contract_id)
              WHEN LOWER(COALESCE(fl.source, '')) = 'payment' THEN COALESCE(p.payment_description, p.payment_id)
              WHEN LOWER(COALESCE(fl.source, '')) = 'invoice' THEN COALESCE(i.invoice_no, i.description, i.invoice_id)
              WHEN LOWER(COALESCE(fl.source, '')) = 'mtr' THEN COALESCE(m.description, m.transaction_id)
              WHEN LOWER(COALESCE(fl.source, '')) = 'request' THEN COALESCE(r.description, r.request_id)
            END,
            fl.reference_id
          ) AS reference_label,
          COALESCE(
            CASE WHEN r_fl.description IS NOT NULL AND r_fl.description != '' THEN r_fl.description ELSE NULL END,
            CASE WHEN LOWER(COALESCE(fl.source, '')) = 'contract' AND c.contract_name_or_description IS NOT NULL AND c.contract_name_or_description != '' THEN c.contract_name_or_description ELSE NULL END,
            CASE WHEN LOWER(COALESCE(fl.source, '')) = 'payment' AND p.payment_description IS NOT NULL AND p.payment_description != '' THEN p.payment_description ELSE NULL END,
            CASE WHEN LOWER(COALESCE(fl.source, '')) = 'invoice' AND i.description IS NOT NULL AND i.description != '' THEN i.description ELSE NULL END,
            CASE WHEN LOWER(COALESCE(fl.source, '')) = 'mtr' AND m.description IS NOT NULL AND m.description != '' THEN m.description ELSE NULL END,
            CASE WHEN fl.request IS NOT NULL AND fl.request != '' THEN 'Request #' || fl.request ELSE NULL END
          ) AS request_label,
          COALESCE(
            pol.policy_name,
            fl.request_type
          ) AS request_type_label
        FROM "finance_logs" fl
        LEFT JOIN "contract" c ON LOWER(COALESCE(fl.source, '')) = 'contract' AND fl.reference_id = c.contract_id
        LEFT JOIN "payment" p ON LOWER(COALESCE(fl.source, '')) = 'payment' AND fl.reference_id = p.payment_id
        LEFT JOIN "invoice" i ON LOWER(COALESCE(fl.source, '')) = 'invoice' AND fl.reference_id = i.invoice_id
        LEFT JOIN "mtr" m ON LOWER(COALESCE(fl.source, '')) = 'mtr' AND fl.reference_id = m.transaction_id
        LEFT JOIN "request" r ON LOWER(COALESCE(fl.source, '')) = 'request' AND fl.reference_id = r.request_id
        LEFT JOIN "request" r_fl ON fl.request = r_fl.request_id
        LEFT JOIN "policy_and_program" pol ON (fl.request_type = pol.policy_id::text OR fl.request_type = pol.policy_name)
      ) as "${tableName}"`;
    } else if (tableName === 'assigned_task') {
      baseTableOrCTE = `(
        SELECT t.*, r.process_status AS request_status, sc.status_key AS request_status_key, sc.color_code AS request_status_color
        FROM "assigned_task" t
        LEFT JOIN "request" r ON t.request_id = r.request_id
        LEFT JOIN status_catalog sc ON r.process_status = sc.id
      ) AS "${tableName}"`;
    } else if (tableName === 'request') {
      baseTableOrCTE = `(
        SELECT r.*, mc.company_shortname as company_id, p.policy_name, p.approval_level as policy_approval_level, p.elements as policy_elements, p.sla as policy_sla,
          sc_sr.status_key AS sr_status_key, sc_sr.color_code AS sr_status_color,
          sc_proc.status_key AS process_status_key, sc_proc.color_code AS process_status_color,
          (CASE WHEN LOWER(COALESCE(e.status::text, '')) IN ('inactive', '18') THEN COALESCE(e.email, e.username, e.full_name) ELSE CASE WHEN e.email IS NOT NULL AND e.email <> '' THEN e.full_name || ' (' || e.email || ')' ELSE e.full_name END END) as requester_name, 
          (CASE WHEN LOWER(COALESCE(e2.status::text, '')) IN ('inactive', '18') THEN COALESCE(e2.email, e2.username, e2.full_name) ELSE CASE WHEN e2.email IS NOT NULL AND e2.email <> '' THEN e2.full_name || ' (' || e2.email || ')' ELSE e2.full_name END END) as sr_creater_name, 
          (CASE WHEN LOWER(COALESCE(e6.status::text, '')) IN ('inactive', '18') THEN COALESCE(e6.email, e6.username, e6.full_name) ELSE CASE WHEN e6.email IS NOT NULL AND e6.email <> '' THEN e6.full_name || ' (' || e6.email || ')' ELSE e6.full_name END END) as policy_lead_name,
          (
            SELECT array_agg(CASE WHEN LOWER(COALESCE(e7.status::text, '')) IN ('inactive', '18') THEN COALESCE(e7.email, e7.username, e7.full_name, owner_id) ELSE CASE WHEN e7.email IS NOT NULL AND e7.email <> '' THEN e7.full_name || ' (' || e7.email || ')' ELSE COALESCE(e7.full_name, owner_id) END END) 
            FROM unnest(r.sr_owner) AS owner_id 
            LEFT JOIN employee e7 ON LOWER(e7.employee_id) = LOWER(owner_id) OR LOWER(e7.email) = LOWER(owner_id)
          ) as sr_owner_name
        FROM "request" r
        LEFT JOIN "employee" e ON r.requester = e.employee_id OR LOWER(r.requester) = LOWER(e.email)
        LEFT JOIN "employee" e2 ON r.sr_creater = e2.employee_id OR LOWER(r.sr_creater) = LOWER(e2.email)
        LEFT JOIN "employee" e6 ON r.policy_lead = e6.employee_id OR LOWER(r.policy_lead) = LOWER(e6.email)
        LEFT JOIN "my_company" mc ON e.company_id = mc.my_company_id
        LEFT JOIN "policy_and_program" p ON r.request_type = p.policy_id::text
        LEFT JOIN status_catalog sc_sr ON r.sr_status = sc_sr.id
        LEFT JOIN status_catalog sc_proc ON r.process_status = sc_proc.id
      ) as "${tableName}"`;
    } else if (tableName === 'my_company') {
      baseTableOrCTE = `(
        SELECT mc.*, sc.status_key AS status_key, sc.color_code AS status_color,
          (SELECT COUNT(*)::int FROM "department" d WHERE (d."company_id" = mc."my_company_id" OR d."company_id" = mc."company_shortname")) as "department",
          (SELECT COUNT(*)::int FROM "employee" e WHERE (e."company_id" = mc."my_company_id" OR e."company_id" = mc."company_shortname")) as "employee",
          (SELECT COUNT(*)::int FROM "account" a WHERE (a."company_entity" = mc."my_company_id" OR a."company_entity" = mc."company_shortname")) as "account",
          (SELECT COUNT(*)::int FROM "policy_and_program" p WHERE (p."company_id" = mc."my_company_id" OR p."company_id" = mc."company_shortname" OR (p."company_id" IS NULL AND mc."my_company_id" = '1'))) as "policy",
          (SELECT COUNT(*)::int FROM "my_location" l WHERE (l."my_company" = mc."company_shortname" OR l."my_company" = mc."my_company_id")) as "my_location",
          (SELECT COUNT(*)::int FROM "operation_program" op WHERE (op."company_id" = mc."my_company_id" OR op."company_id" = mc."company_shortname")) as "operation_program"
        FROM "my_company" mc
        LEFT JOIN status_catalog sc ON mc.status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'employee' || tableName === 'employee_active') {
      baseTableOrCTE = `(
        SELECT e.employee_id, e.employee_code, e.username, e.full_name, e.nick_name, e.email, e.gen, e.phone, e.position, e.employee_level, e.role, e.status, e.location_base, e.direct_manager, e.head_manager, e.department_id, e.company_id, e.app_user_enabled, e.avatar, e.deleted_at, mc.company_shortname as company_shortname, d.department_name as department_name,
               sc.status_key AS status_key, sc.color_code AS status_color
        FROM "${tableName === 'employee' ? 'employee' : 'employee_active'}" e
        LEFT JOIN "my_company" mc ON e.company_id = mc.my_company_id
        LEFT JOIN "department" d ON e.department_id = d.department_id
        LEFT JOIN status_catalog sc ON e.status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'department') {
      baseTableOrCTE = `(
        SELECT d.*, mc.company_shortname as company_shortname
        FROM "department" d
        LEFT JOIN "my_company" mc ON d.company_id = mc.my_company_id
      ) as "${tableName}"`;
    } else if (tableName === 'finance') {
      const fdIdx = valIdx;
      const tdIdx = valIdx + 1;
      valIdx += 2;
      values.push(fromDateVal, toDateVal);

      baseTableOrCTE = `(
        SELECT f.*, sc.status_key AS status_key, sc.color_code AS status_color,
          COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Debit' AND fl.transaction_date < $${fdIdx}::date AND fl.deleted_at IS NULL), 0) AS opening_debit,
          COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Credit' AND fl.transaction_date < $${fdIdx}::date AND fl.deleted_at IS NULL), 0) AS opening_credit,
          COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Debit' AND fl.transaction_date >= $${fdIdx}::date AND fl.transaction_date <= $${tdIdx}::date AND fl.deleted_at IS NULL), 0) AS in_period_debit,
          COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Credit' AND fl.transaction_date >= $${fdIdx}::date AND fl.transaction_date <= $${tdIdx}::date AND fl.deleted_at IS NULL), 0) AS in_period_credit,
          COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Debit' AND fl.transaction_date <= $${tdIdx}::date AND fl.deleted_at IS NULL), 0) AS closing_debit,
          COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Credit' AND fl.transaction_date <= $${tdIdx}::date AND fl.deleted_at IS NULL), 0) AS closing_credit,
          (
            COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Debit' AND fl.transaction_date < $${fdIdx}::date AND fl.deleted_at IS NULL), 0) -
            COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Credit' AND fl.transaction_date < $${fdIdx}::date AND fl.deleted_at IS NULL), 0) +
            COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Debit' AND fl.transaction_date >= $${fdIdx}::date AND fl.transaction_date <= $${tdIdx}::date AND fl.deleted_at IS NULL), 0) -
            COALESCE((SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Credit' AND fl.transaction_date >= $${fdIdx}::date AND fl.transaction_date <= $${tdIdx}::date AND fl.deleted_at IS NULL), 0)
          ) AS closing_balance
        FROM "finance" f
        LEFT JOIN status_catalog sc ON (f.status::text ~ '^[0-9]+$' AND f.status::text::int = sc.id) OR LOWER(f.status::text) = LOWER(sc.status_key)
      ) as "${tableName}"`;
    } else if (tableName === 'finance_logs') {
      baseTableOrCTE = `(
        SELECT fl.*,
          COALESCE(
            CASE 
              WHEN LOWER(COALESCE(fl.source, '')) = 'contract' THEN COALESCE(c.contract_name_or_description, c.contract_id)
              WHEN LOWER(COALESCE(fl.source, '')) = 'payment' THEN COALESCE(p.payment_description, p.payment_id)
              WHEN LOWER(COALESCE(fl.source, '')) = 'invoice' THEN COALESCE(i.invoice_no, i.description, i.invoice_id)
              WHEN LOWER(COALESCE(fl.source, '')) = 'mtr' THEN COALESCE(m.description, m.transaction_id)
              WHEN LOWER(COALESCE(fl.source, '')) = 'request' THEN COALESCE(r.description, r.request_id)
            END,
            fl.reference_id
          ) AS reference_label
        FROM "finance_logs" fl
        LEFT JOIN "contract" c ON LOWER(COALESCE(fl.source, '')) = 'contract' AND fl.reference_id = c.contract_id
        LEFT JOIN "payment" p ON LOWER(COALESCE(fl.source, '')) = 'payment' AND fl.reference_id = p.payment_id
        LEFT JOIN "invoice" i ON LOWER(COALESCE(fl.source, '')) = 'invoice' AND fl.reference_id = i.invoice_id
        LEFT JOIN "mtr" m ON LOWER(COALESCE(fl.source, '')) = 'mtr' AND fl.reference_id = m.transaction_id
        LEFT JOIN "request" r ON LOWER(COALESCE(fl.source, '')) = 'request' AND fl.reference_id = r.request_id
      ) as "${tableName}"`;
    } else if (tableName === 'oppotunity') {
      baseTableOrCTE = `(
        SELECT op.*, sc.status_key AS status_key, sc.color_code AS status_color
        FROM "oppotunity" op
        LEFT JOIN status_catalog sc ON op.status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'my_location') {
      baseTableOrCTE = `(
        SELECT l.*, sc.status_key AS status_key, sc.color_code AS status_color
        FROM "my_location" l
        LEFT JOIN status_catalog sc ON l.status = sc.id
      ) as "${tableName}"`;
    } else if (tableName === 'task_subtask') {
      baseTableOrCTE = `(
        SELECT ts.*, sc.status_key AS status_key, sc.color_code AS status_color
        FROM "task_subtask" ts
        LEFT JOIN status_catalog sc ON (ts.status::text ~ '^[0-9]+$' AND ts.status::text::int = sc.id) OR LOWER(ts.status::text) = LOWER(sc.status_key)
      ) as "${tableName}"`;
    } else if (tableName === 'ticket') {
      baseTableOrCTE = `(
        SELECT tk.*, sc_sr.status_key AS sr_status_key, sc_sr.color_code AS sr_status_color,
               sc_proc.status_key AS process_status_key, sc_proc.color_code AS process_status_color
        FROM "ticket" tk
        LEFT JOIN status_catalog sc_sr ON tk.sr_status = sc_sr.id
        LEFT JOIN status_catalog sc_proc ON tk.process_status = sc_proc.id
      ) as "${tableName}"`;
    } else if (tableName === 'cms_tenant_info') {
      baseTableOrCTE = `(
        SELECT ti.*, sc_bill.status_key AS billing_status_key, sc_bill.color_code AS billing_status_color,
               sc_sub.status_key AS subscription_status_key, sc_sub.color_code AS subscription_status_color
        FROM "cms_tenant_info" ti
        LEFT JOIN status_catalog sc_bill ON (ti.billing_status::text ~ '^[0-9]+$' AND ti.billing_status::text::int = sc_bill.id) OR LOWER(ti.billing_status::text) = LOWER(sc_bill.status_key)
        LEFT JOIN status_catalog sc_sub ON (ti.subscription_status::text ~ '^[0-9]+$' AND ti.subscription_status::text::int = sc_sub.id) OR LOWER(ti.subscription_status::text) = LOWER(sc_sub.status_key)
      ) as "${tableName}"`;
    }

    const countQuery = `SELECT COUNT(*) FROM ${baseTableOrCTE} ${whereStr}`;
    if (DEBUG_SQL) {
      console.log('[dynamic_crud] TABLE:', tableName);
      console.log('[dynamic_crud] COUNT QUERY:', countQuery);
      console.log('[dynamic_crud] VALUES:', JSON.stringify(values));
    }
    const activePool = getPoolForTable(tableName);
    const resultCount = await activePool.query(countQuery, values);
    const totalRecords = parseInt(resultCount.rows[0].count, 10);
    let orderBy = dbCols.includes('created_date') ? 'created_date DESC NULLS LAST' : '1 DESC';

    if (tableName === 'payment') {
      orderBy = 'due_date DESC NULLS LAST, payment_id DESC';

    } else if (tableName === 'invoice') {
      orderBy = 'invoice_date DESC NULLS LAST';
    } else if (tableName === 'service') {
      orderBy = 'end_date DESC NULLS LAST';
    } else if (tableName === 'asset') {
      orderBy = 'purchase_date DESC NULLS LAST';
    } else if (tableName === 'mtr') {
      orderBy = 'transaction_date DESC NULLS LAST';
    } else if (tableName === 'account') {
      orderBy = 'latest_transaction_date DESC NULLS LAST';
    } else if (tableName === 'finance') {
      orderBy = 'closing_credit DESC NULLS LAST, closing_debit DESC NULLS LAST';
    }

    const { sort_by, sort_dir } = req.query;
    if (sort_by) {
      const customColsMap = {
        account: ['balance', 'balance_in_vnd', 'latest_transaction_date'],
        asset: ['company_id', 'current_owner_name'],
        service: ['company_id', 'requester', 'value', 'currency', 'value_in_base_currency'],
        mtr: ['company_id', 'currency', 'account_number', 'account_status', 'value_in_base_currency', 'payment_id'],
        payment: ['company_id', 'company', 'requester', 'value_in_vnd'],
        contract: ['contract_label', 'company_shortname', 'total_value', 'value_before_vat_in_base_currency', 'vat_value_in_base_currency', 'company_id'],
        invoice: ['company_shortname', 'company_id'],
        finance_logs: ['reference_label'],
        request: ['company_id', 'policy_name', 'policy_approval_level', 'policy_elements', 'requester_name', 'sr_creater_name', 'policy_lead_name', 'sr_owner_name'],
        my_company: ['department', 'employee', 'account', 'policy', 'my_location', 'operation_program'],
        employee: ['company_shortname', 'department_name', 'display_label'],
        employee_active: ['company_shortname', 'department_name', 'display_label'],
        department: ['company_shortname', 'type', 'department_label'],
        finance: ['opening_debit', 'opening_credit', 'in_period_debit', 'in_period_credit', 'closing_debit', 'closing_credit', 'closing_balance']
      };
      const customCols = customColsMap[tableName] || [];
      const allowedSortColumns = [...dbCols, ...customCols];
      if (allowedSortColumns.includes(sort_by)) {
        const dir = (sort_dir && sort_dir.toUpperCase() === 'ASC') ? 'ASC' : 'DESC';
        if (tableName === 'payment') {
          orderBy = `"${sort_by}" ${dir} NULLS LAST, payment_id DESC`;
        } else {
          orderBy = `"${sort_by}" ${dir} NULLS LAST`;
        }
      }
    }
    const dataQuery = `SELECT * FROM ${baseTableOrCTE} ${whereStr} ORDER BY ${orderBy} LIMIT $${valIdx} OFFSET $${valIdx + 1}`;
    const resultQueryValues = [...values, limit, offset];
    const resultData = await activePool.query(dataQuery, resultQueryValues);

    let summary = {};
    let faceted_summary = {};
    let statusCol = null;
    if (parseInt(page, 10) === 1 && reqSummary !== 'false') {
      if (tableName === 'employee') {
        statusCol = 'status';
      } else if (tableName === 'payment') {
        statusCol = 'payment_status';

      } else if (tableName === 'invoice') {
        statusCol = 'invoice_status';
      } else if (tableName === 'request') {
        statusCol = 'sr_status';
      } else if (tableName === 'service') {
        statusCol = 'status';
      } else if (tableName === 'asset') {
        statusCol = 'status';
      } else if (tableName === 'mtr') {
        statusCol = 'transaction_type';
      } else if (tableName === 'account') {
        statusCol = 'account_status';
      } else if (tableName === 'company') {
        statusCol = 'type';
      }

      if (statusCol) {
        const summaryQuery = `
          SELECT COALESCE("${statusCol}"::text, 'Unknown') as name, COUNT(*)::int as count 
          FROM ${baseTableOrCTE} 
          ${whereStr} 
          GROUP BY "${statusCol}"
        `;
        const resultSummary = await pool.query(summaryQuery, values);
        resultSummary.rows.forEach(r => {
          const key = getStatusKey(tableName, statusCol, r.name) || r.name;
          summary[key] = r.count;
        });
      }

      const getFacetedCounts = async (col) => {
        try {
          const q = `SELECT COALESCE("${col}"::text, 'Unknown') as name, COUNT(*)::int as count FROM ${baseTableOrCTE} ${whereStr} GROUP BY "${col}"`;
          const res = await pool.query(q, values);
          return res.rows.reduce((acc, r) => {
            const key = getStatusKey(tableName, col, r.name) || r.name;
            acc[key] = r.count;
            return acc;
          }, {});
        } catch (e) { return {}; }
      };

      if (tableName === 'employee' || tableName === 'employee_active') {
        const [company_shortname, department_name, status] = await Promise.all([
          getFacetedCounts('company_shortname'),
          getFacetedCounts('department_name'),
          getFacetedCounts('status')
        ]);
        faceted_summary.company_shortname = company_shortname;
        faceted_summary.department_name = department_name;
        faceted_summary.status = status;
      } else if (tableName === 'company') {
        const [type, country] = await Promise.all([
          getFacetedCounts('type'),
          getFacetedCounts('country')
        ]);
        faceted_summary.type = type;
        faceted_summary.country = country;
      } else if (tableName === 'payment') {
        const getPaymentFyCounts = async () => {
          try {
            const qFy = `
                SELECT EXTRACT(YEAR FROM "due_date")::text as name, COUNT(*)::int as count 
                FROM ${baseTableOrCTE} 
                ${whereStr} 
                GROUP BY name
              `;
            const res = await pool.query(qFy, values);
            return res.rows.reduce((acc, row) => { if (row.name) acc[row.name] = row.count; return acc; }, {});
          } catch (e) { console.log('Payment FY Facet Error:', e.message); return {}; }
        };
        const getOverdueCounts = async () => {
          try {
            const q = `
                SELECT 
                  COALESCE(SUM(CASE WHEN "payment_status" <> 32 AND "due_date" < CURRENT_DATE AND CURRENT_DATE - "due_date" <= 30 THEN 1 ELSE 0 END), 0)::int as "0 - 30 days",
                  COALESCE(SUM(CASE WHEN "payment_status" <> 32 AND "due_date" < CURRENT_DATE AND CURRENT_DATE - "due_date" > 30 AND CURRENT_DATE - "due_date" <= 60 THEN 1 ELSE 0 END), 0)::int as "30 - 60 days",
                  COALESCE(SUM(CASE WHEN "payment_status" <> 32 AND "due_date" < CURRENT_DATE AND CURRENT_DATE - "due_date" > 60 AND CURRENT_DATE - "due_date" <= 90 THEN 1 ELSE 0 END), 0)::int as "60 - 90 days",
                  COALESCE(SUM(CASE WHEN "payment_status" <> 32 AND "due_date" < CURRENT_DATE AND CURRENT_DATE - "due_date" > 90 THEN 1 ELSE 0 END), 0)::int as "Over 90 days"
                FROM ${baseTableOrCTE}
                ${whereStr}
              `;
            const res = await pool.query(q, values);
            return res.rows[0] || {};
          } catch (e) { console.log('Payment Overdue Facet Error:', e.message); return {}; }
        };

        const [company_id, payment_type, payment_status, payment_method, fy, overdue] = await Promise.all([
          getFacetedCounts('company_id'),
          getFacetedCounts('payment_type'),
          getFacetedCounts('payment_status'),
          getFacetedCounts('payment_method'),
          getPaymentFyCounts(),
          getOverdueCounts()
        ]);
        faceted_summary.company_id = company_id;
        faceted_summary.payment_type = payment_type;
        faceted_summary.payment_status = payment_status;
        faceted_summary.payment_method = payment_method;
        faceted_summary.fy = fy;
        faceted_summary.overdue = overdue;

      } else if (tableName === 'invoice') {
        const [invoice_status, invoice_type, currency] = await Promise.all([
          getFacetedCounts('invoice_status'),
          getFacetedCounts('invoice_type'),
          getFacetedCounts('currency')
        ]);
        faceted_summary.invoice_status = invoice_status;
        faceted_summary.invoice_type = invoice_type;
        faceted_summary.currency = currency;
      } else if (tableName === 'request') {
        const getRequestPolicyCounts = async () => {
          try {
            const qPolicy = `
                   SELECT p.policy_name as name, COUNT("${tableName}".*)::int as count 
                   FROM "${tableName}"
                   JOIN "policy_and_program" p ON "${tableName}".request_type = p.policy_id
                   ${whereStr}
                   GROUP BY p.policy_name
               `;
            const res = await pool.query(qPolicy, values);
            return res.rows.reduce((acc, row) => { acc[row.name] = row.count; return acc; }, {});
          } catch (e) {
            console.error('qPolicy Error:', e);
            return {};
          }
        };

        const [policy_name, sr_status] = await Promise.all([
          getRequestPolicyCounts(),
          getFacetedCounts('sr_status')
        ]);
        faceted_summary.policy_name = policy_name;
        faceted_summary.sr_status = sr_status;
      } else if (tableName === 'service') {
        const getServiceFyCounts = async () => {
          try {
            const qFy = `
                   SELECT "fy" as name, COUNT(*)::int as count 
                   FROM "${tableName}" 
                   ${whereStr} 
                   GROUP BY name
               `;
            const res = await pool.query(qFy, values);
            return res.rows.reduce((acc, row) => { if (row.name) acc[row.name] = row.count; return acc; }, {});
          } catch (e) { return {}; }
        };

        const [status, service_type, fy, company_id] = await Promise.all([
          getFacetedCounts('status'),
          getFacetedCounts('service_type'),
          getServiceFyCounts(),
          getFacetedCounts('company_id')
        ]);
        faceted_summary.status = status;
        faceted_summary.service_type = service_type;
        faceted_summary.fy = fy;
        faceted_summary.company_id = company_id;
      } else if (tableName === 'asset') {
        const [status, type, location, company_id] = await Promise.all([
          getFacetedCounts('status'),
          getFacetedCounts('type'),
          getFacetedCounts('location'),
          getFacetedCounts('company_id')
        ]);
        faceted_summary.status = status;
        faceted_summary.type = type;
        faceted_summary.location = location;
        faceted_summary.company_id = company_id;
      } else if (tableName === 'mtr') {
        const [status, transaction_type, company_id, account_status, currency] = await Promise.all([
          getFacetedCounts('status'),
          getFacetedCounts('transaction_type'),
          getFacetedCounts('company_id'),
          getFacetedCounts('account_status'),
          getFacetedCounts('currency')
        ]);
        faceted_summary.status = status;
        faceted_summary.transaction_type = transaction_type;
        faceted_summary.company_id = company_id;
        faceted_summary.account_status = account_status;
        faceted_summary.currency = currency;
      } else if (tableName === 'account') {
        const getAccountCurrencyBalances = async () => {
          try {
            const q = `
              SELECT COALESCE(TRIM(UPPER("currency")), 'VND') as curr, COALESCE(SUM("balance"::numeric), 0) as total_balance
              FROM ${baseTableOrCTE}
              ${whereStr}
              GROUP BY curr
            `;
            const res = await pool.query(q, values);
            return res.rows.reduce((acc, row) => {
              if (row.curr) acc[row.curr] = parseFloat(row.total_balance) || 0;
              return acc;
            }, {});
          } catch (e) { console.log('Account Currency Balances Facet Error:', e.message); return {}; }
        };
        const [account_status, type, company_id, currency, currency_balances] = await Promise.all([
          getFacetedCounts('account_status'),
          getFacetedCounts('type'),
          getFacetedCounts('company_entity'),
          getFacetedCounts('currency'),
          getAccountCurrencyBalances()
        ]);
        faceted_summary.account_status = account_status;
        faceted_summary.type = type;
        faceted_summary.company_id = company_id;
        faceted_summary.currency = currency;
        faceted_summary.currency_balances = currency_balances;
      } else if (tableName === 'finance') {
        const [finance_account_standard, operation_type, finance_type] = await Promise.all([
          getFacetedCounts('finance_account_standard'),
          getFacetedCounts('operation_type'),
          getFacetedCounts('finance_type')
        ]);
        faceted_summary.finance_account_standard = finance_account_standard;
        faceted_summary.operation_type = operation_type;
        faceted_summary.finance_type = finance_type;
      } else if (tableName === 'contract') {
        const getContractFyCounts = async () => {
          try {
            const qFy = `
              SELECT EXTRACT(YEAR FROM "contract_signed_date")::text as name, COUNT(*)::int as count 
              FROM ${baseTableOrCTE} 
              ${whereStr} 
              GROUP BY name
            `;
            const res = await pool.query(qFy, values);
            return res.rows.reduce((acc, row) => { if (row.name) acc[row.name] = row.count; return acc; }, {});
          } catch (e) { console.log('Contract FY Facet Error:', e.message); return {}; }
        };
        const getContractTypeFinancials = async () => {
          try {
            const q = `
              SELECT COALESCE("type"::text, 'Unknown') as type_key,
                     COALESCE(TRIM(UPPER("currency")), 'VND') as curr,
                     COALESCE(SUM(COALESCE("value_before_vat"::numeric, 0) + COALESCE("vat_value"::numeric, 0)), 0) as total_val,
                     COUNT(*)::int as count
              FROM ${baseTableOrCTE}
              ${whereStr}
              GROUP BY "type", curr
            `;
            const res = await pool.query(q, values);
            const result = {};
            res.rows.forEach(r => {
              const numType = Number(r.type_key);
              const label = numType === 69 ? 'Selling' : (numType === 70 ? 'Buying' : (numType === 71 ? 'Internal' : r.type_key));
              if (!result[label]) result[label] = { total: 0, currencies: {}, count: 0 };
              result[label].total += parseFloat(r.total_val) || 0;
              result[label].count += parseInt(r.count, 10) || 0;
              result[label].currencies[r.curr] = (result[label].currencies[r.curr] || 0) + (parseFloat(r.total_val) || 0);
            });
            return result;
          } catch (e) { console.log('Contract Type Financials Error:', e.message); return {}; }
        };
        const [type, operation_program_id, my_company, contract_owner, fy, type_financials] = await Promise.all([
          getFacetedCounts('type'),
          getFacetedCounts('operation_program_id'),
          getFacetedCounts('my_company'),
          getFacetedCounts('contract_owner'),
          getContractFyCounts(),
          getContractTypeFinancials()
        ]);
        faceted_summary.type = type;
        faceted_summary.operation_program_id = operation_program_id;
        faceted_summary.my_company = my_company;
        faceted_summary.contract_owner = contract_owner;
        faceted_summary.fy = fy;
        faceted_summary.type_financials = type_financials;
      } else if (tableName === 'finance_logs') {
        const [request, source, request_type, nature, finance_id] = await Promise.all([
          getFacetedCounts('request'),
          getFacetedCounts('source'),
          getFacetedCounts('request_type'),
          getFacetedCounts('nature'),
          getFacetedCounts('finance_id')
        ]);
        faceted_summary.request = request;
        faceted_summary.source = source;
        faceted_summary.request_type = request_type;
        faceted_summary.nature = nature;
        faceted_summary.finance_id = finance_id;
      }
    }

    if (tableName === 'request') {
      resultData.rows.forEach(r => RequestModel.enrichRequest(r));
    }

    let responseDataRows = resultData.rows;
    responseDataRows.forEach(r => enrichRecordWithStatusCatalog(tableName, r));
    if (tableName === 'ticket_comment') {
      responseDataRows = await maskTicketComments(responseDataRows);
    } else if (tableName === 'request_rating') {
      responseDataRows = responseDataRows.map(r => {
        const { from_user, ...rest } = r;
        return rest;
      });
    }

    res.json({
      data: responseDataRows,
      meta: {
        total: totalRecords,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        totalPages: Math.ceil(totalRecords / limit),
        summary,
        faceted_summary
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/table/:tableName/:id
router.get('/:tableName/:id', async (req, res) => {
  let { tableName, id } = req.params;
  const rawId = String(id);
  const decodedId = String(hashidHelper.decode(id));
  if (tableName === 'comment') {
    try {
      const checkTbl = await getHelpdeskPool().query('SELECT 1 FROM ticket_comment WHERE comment_id = $1 OR comment_id = $2', [rawId, decodedId]);
      if (checkTbl.rows.length > 0) {
        tableName = 'ticket_comment';
      }
    } catch (e) { }
  }
  const { pk: queryPk } = req.query;
  const pk = queryPk || getPrimaryKey(tableName);
  const dbCols = await getTableColumns(tableName);
  if (queryPk && !dbCols.includes(queryPk)) {
    return res.status(400).json({ error: 'Invalid primary key column name' });
  }
  const hasIdCol = dbCols.includes('id');

  try {
    const user = getUserFromReq(req);
    const isSuperAdmin = user && user.role && user.role.toUpperCase() === 'SUPER ADMIN';
    let query;
    if (tableName === 'assigned_task') {
      query = `SELECT t.*, r.process_status AS request_status FROM "${tableName}" t LEFT JOIN "request" r ON t.request_id = r.request_id WHERE (t.${pk}::text = $1 OR t.${pk}::text = $2`;
      if (hasIdCol && pk !== 'id') {
        query += ` OR t.id::text = $1 OR t.id::text = $2`;
      }
      query += `)`;
      if (dbCols.includes('deleted_at') && !isSuperAdmin) {
        query += ` AND t.deleted_at IS NULL`;
      }
      const result = await getPoolForTable(tableName).query(query, [rawId, decodedId]);
      if (result.rows.length === 0) return res.status(404).json({ error: 'Record not found' });
      let record = result.rows[0];
      enrichRecordWithStatusCatalog(tableName, record);
      return res.json(record);
    } else {
      query = `SELECT * FROM "${tableName}" WHERE (${pk}::text = $1 OR ${pk}::text = $2`;
      if (hasIdCol && pk !== 'id') {
        query += ` OR id::text = $1 OR id::text = $2`;
      }
      if (tableName === 'action_rules') {
        query += ` OR action_id = $1 OR action_id = $2`;
      }
      query += `)`;
      if (dbCols.includes('deleted_at') && !isSuperAdmin) {
        query += ` AND deleted_at IS NULL`;
      }
      const result = await getPoolForTable(tableName).query(query, [rawId, decodedId]);
      if (result.rows.length === 0) return res.status(404).json({ error: 'Record not found' });
      let record = result.rows[0];
      enrichRecordWithStatusCatalog(tableName, record);
      return res.json(record);
    }

    // === SUBDOMAIN ISOLATION FOR MULTI-TENANCY ===
    const requestHost = (req.headers.host || '').split(':')[0].toLowerCase();
    const isHelpdeskHost = requestHost === 'support.terax.ai';
    if (!isHelpdeskHost && requestHost && requestHost !== 'localhost' && requestHost !== '127.0.0.1') {
      let recordSubdomain = null;
      if (tableName === 'cms_tenant_info') {
        recordSubdomain = record.tenant_domain;
      } else if (tableName === 'ticket') {
        recordSubdomain = record.subdomain;
      } else {
        const ticketId = record.ticket || record.request;
        if (ticketId) {
          const tRes = await getHelpdeskPool().query('SELECT subdomain FROM "ticket" WHERE ticket_id = $1', [ticketId]);
          if (tRes.rows.length > 0) {
            recordSubdomain = tRes.rows[0].subdomain;
          }
        }
      }
      if (recordSubdomain && recordSubdomain.toLowerCase() !== requestHost) {
        return res.status(403).json({ error: 'Access denied: record does not belong to this tenant.' });
      }
    }

    // === ROW-LEVEL SECURITY for request and child records ===
    const tablesWithRequestCol = ['mtr', 'payment', 'comment', 'service', 'contract', 'asset', 'invoice'];
    if (tableName === 'request' || tablesWithRequestCol.includes(tableName) || tableName === 'account') {
      const userForCheck = getUserFromReq(req);
      const roleName = String(userForCheck.role || '').toUpperCase();
      const isSuperAdmin = roleName === 'SUPER ADMIN';
      const isAdmin = roleName === 'HR' || roleName === 'ADMINISTRATOR' || roleName === 'ADMIN';
      if (userForCheck.employee_id) {
        const userEmployeeId = userForCheck.employee_id.toLowerCase();
        let targetRequest = null;

        if (tableName === 'request') {
          targetRequest = record;
        } else if (record.request) {
          const reqRes = await pool.query('SELECT * FROM "request" WHERE request_id = $1', [record.request]);
          if (reqRes.rows.length > 0) {
            targetRequest = reqRes.rows[0];
          }
        }

        if (targetRequest) {
          const hasAccess = await isUserNamedOnRequest(targetRequest, userForCheck);
          if (!hasAccess) {
            return res.status(403).json({ error: 'You do not have permission to view this content.' });
          }
        } else if (tableName === 'account') {
          const fc = (record.finance_control || '').toLowerCase().split(',').map(s => s.trim());
          const tmb = (record.transaction_managed_by || '').toLowerCase().split(',').map(s => s.trim());
          if (!fc.includes(userEmployeeId) && !tmb.includes(userEmployeeId)) {
            return res.status(403).json({ error: 'Access denied: You do not have permission to view this account.' });
          }
        } else if (tablesWithRequestCol.includes(tableName) && record.request) {
          // If request does not exist in the DB (legacy record), bypass restriction to allow access
        } else if (tableName === 'assigned_task' || tableName === 'task_subtask') {
          const userForCheck = getUserFromReq(req);
          if (userForCheck.employee_id) {
            const userEmpId = userForCheck.employee_id.toLowerCase();
            let isAssignee = false;
            let isRequestParty = false;
                        if (tableName === 'assigned_task') {
              isAssignee = (record.employee_id || '').toLowerCase() === userEmpId;
              if (record.request_id) {
                const reqRes = await pool.query('SELECT * FROM "request" WHERE request_id = $1', [record.request_id]);
                if (reqRes.rows.length > 0) {
                  isRequestParty = await isUserNamedOnRequest(reqRes.rows[0], userForCheck);
                }
              }
             } else if (tableName === 'task_subtask') {
              const taskRes = await pool.query('SELECT * FROM "assigned_task" WHERE task_id = $1', [record.task_id]);
              if (taskRes.rows.length > 0) {
                const taskRec = taskRes.rows[0];
                isAssignee = (taskRec.employee_id || '').toLowerCase() === userEmpId;
                if (taskRec.request_id) {
                  const reqRes = await pool.query('SELECT * FROM "request" WHERE request_id = $1', [taskRec.request_id]);
                  if (reqRes.rows.length > 0) {
                    isRequestParty = await isUserNamedOnRequest(reqRes.rows[0], userForCheck);
                  }
                }
              }
            }

            if (!isAssignee && !isRequestParty) {
              return res.status(403).json({ error: 'Access denied: You do not have permission to view this task/subtask.' });
            }
          }
        }
      }
    }
    // =============================================

    if (tableName === 'request') {
      RequestModel.enrichRequest(record);
      try {
        const pRes = await pool.query('SELECT elements, approval_level FROM policy_and_program WHERE policy_id::text = $1', [record.request_type]);
        if (pRes.rows.length > 0) {
          record.policy_elements = pRes.rows[0].elements;
          record.policy_approval_level = pRes.rows[0].approval_level;
          if (!record.approval_level) {
            record.approval_level = pRes.rows[0].approval_level;
          }
        }
      } catch (errPolicy) {
        console.error('Error fetching policy elements:', errPolicy);
      }

      // Query parent request ID if this is a sub-request (referenced as payment_request or invoice_request)
      try {
        const parentRes = await pool.query(
          `SELECT request FROM payment WHERE payment_request = $1
           UNION
           SELECT request FROM invoice WHERE invoice_request = $1`,
          [record.request_id]
        );
        if (parentRes.rows.length > 0) {
          record.parent_request_id = parentRes.rows[0].request;
        }
      } catch (errParent) {
        console.error('Error fetching parent request:', errParent);
      }
    }
    if (dbCols.includes('log')) {
      try {
        const logsQuery = `
          SELECT created_at as timestamp, changed_by as user, action, changes 
          FROM audit_logs 
          WHERE table_name = $1 AND record_id::text = $2::text
          ORDER BY created_at ASC
        `;
        const logsRes = await getPoolForTable(tableName).query(logsQuery, [tableName, String(id)]);
        
        let existingLogs = [];
        if (record.log) {
          existingLogs = typeof record.log === 'string' ? JSON.parse(record.log) : record.log;
        }
        
        const combined = [...existingLogs];
        logsRes.rows.forEach(row => {
          const exists = combined.some(item => 
            String(item.timestamp || item.at) === String(row.timestamp) &&
            String(item.user || item.by) === String(row.user) &&
            String(item.action) === String(row.action)
          );
          if (!exists) {
            combined.push(row);
          }
        });
        
        record.log = combined;
      } catch (logErr) {
        console.error(`Error enriching record with audit logs:`, logErr.message);
      }
    }
    if (tableName === 'ticket_comment') {
      const masked = await maskTicketComments([record]);
      record = masked[0];
    } else if (tableName === 'request_rating') {
      const { from_user, ...rest } = record;
      record = rest;
    }
    enrichRecordWithStatusCatalog(tableName, record);
    res.json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/table/:tableName
router.post('/:tableName', async (req, res) => {
  let { tableName } = req.params;
  if (tableName === 'comment' && req.body.ticket) {
    tableName = 'ticket_comment';
  }
  if (tableName === 'cms_tenant_info') {
    return res.status(403).json({ error: 'Access denied: cms_tenant_info is read-only from the CRC app.' });
  }
  const user = getUserFromReq(req);
  const viewName = req.query.view || tableName;
  const isAllowed = await checkPermission('action_rules', `add_${tableName}`, user, viewName);
  if (!isAllowed) {
    return res.status(403).json({ error: 'Access denied: You do not have permission to add records.' });
  }

  const data = { ...req.body };
  processBase64Fields(data, tableName);

  // Validate incoming data using Zod schema (if defined for the table)
  const validationErrors = validateTableData(tableName, data, false);
  if (validationErrors) {
    const errorDetails = Object.entries(validationErrors).map(([field, msg]) => `${field}: ${msg}`).join(', ');
    console.warn(`[validation] tableName=${tableName} validationErrors:`, validationErrors, `data:`, data);
    return res.status(400).json({ error: `Dữ liệu không hợp lệ: ${errorDetails}`, details: validationErrors });
  }
  const pk = getPrimaryKey(tableName);
  let dbCols = await getTableColumns(tableName);
  const bodyKeys = Object.keys(data);
  if (bodyKeys.some(k => !dbCols.includes(k))) {
    dbCols = await getTableColumns(tableName, true);
  }
  const userEmployeeId = req.user && req.user.employee_id ? req.user.employee_id : 'system';

  const activePool = getPoolForTable(tableName);
  const client = await activePool.connect();
  try {
    await client.query('BEGIN');

    if (tableName === 'target_table') {
      if (data.record_ids !== undefined && data.record_ids !== null) {
        if (Array.isArray(data.record_ids)) {
          data.record_ids = data.record_ids.map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
        } else if (typeof data.record_ids === 'string') {
          data.record_ids = data.record_ids.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
        }
      }
    }

    if (tableName === 'request') {
      if (!data.requester) data.requester = userEmployeeId;
      if (!data.sr_creater) data.sr_creater = userEmployeeId;
      data.sr_created_date = new Date();

      // Validate request type restrictions
      await validateRequestTypeRestrictions(data.requester, data.request_type, client);

      if ((!data.elements || data.elements.length === 0) && data.request_type) {
        try {
          const pRes = await client.query('SELECT elements FROM policy_and_program WHERE policy_id::text = $1', [data.request_type]);
          if (pRes.rows.length > 0 && pRes.rows[0].elements) {
            data.elements = pRes.rows[0].elements;
          }
        } catch (errPolicy) {
          console.error('Error fetching policy elements in POST request creation:', errPolicy);
        }
      }

      // Default statuses using status catalog IDs
      if (Number(data.sr_status) === 2 || String(data.sr_status || '').toLowerCase().includes('submit')) data.sr_status = 2; // 2=Pending Approval
      if (!data.sr_status) data.sr_status = 1; // 1=Draft

      const isSubmittedStatus = Number(data.sr_status) === 2;
      if (isSubmittedStatus) {
        data.sr_submitted_date = new Date();
      }
      if (!data.process_status) data.process_status = 7; // 7=Not started yet

      // Setup audit log column
      const tzTimeStr = new Date().toISOString();
      const logEntries = [{ timestamp: tzTimeStr, user: userEmployeeId, action: 'created request' }];
      if (isSubmittedStatus) {
        logEntries.push({ timestamp: tzTimeStr, user: userEmployeeId, action: 'submitted request' });
      }
      data.log = JSON.stringify(logEntries);

      // Resolve Tier 1 Approval based on Policy/Manager logic
      await RequestModel.resolveApprovals(data, client);

      // Normalize elements and sr_owner to array if present
      if (data.elements !== undefined && data.elements !== null) {
        if (Array.isArray(data.elements)) {
          data.elements = data.elements.map(s => s.trim().replace(/^\[|\]$/g, '').toUpperCase()).filter(Boolean);
        } else if (typeof data.elements === 'string') {
          data.elements = data.elements.split(',').map(s => s.trim().replace(/^\[|\]$/g, '').toUpperCase()).filter(Boolean);
        }
      }
      if (data.sr_owner !== undefined && data.sr_owner !== null) {
        if (Array.isArray(data.sr_owner)) {
          data.sr_owner = data.sr_owner.map(s => s.trim().replace(/^\[|\]$/g, '').toLowerCase()).filter(Boolean);
        } else if (typeof data.sr_owner === 'string') {
          data.sr_owner = data.sr_owner.split(',').map(s => s.trim().replace(/^\[|\]$/g, '').toLowerCase()).filter(Boolean);
        }
      }

      // LOCK request table to prevent duplicate IDs during concurrent inserts
      await client.query('LOCK TABLE request IN SHARE ROW EXCLUSIVE MODE');

      // Generate request_id in format: [Process] - [ddmmyy] - [Initials] - [Seq]
      const vnDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
      const dd = String(vnDate.getDate()).padStart(2, '0');
      const mm = String(vnDate.getMonth() + 1).padStart(2, '0');
      const yy = String(vnDate.getFullYear()).slice(-2);
      const dateStr = `${dd}${mm}${yy}`;

      const requesterEmail = data.requester || userEmployeeId;
      const prefixEmail = requesterEmail.split('@')[0];
      const initials = prefixEmail.slice(0, 2).toUpperCase() || 'XX';

      const processCode = data.request_type || 'REQ';
      const prefix = `${processCode}-${dateStr}-${initials}-`;

      const seqResult = await client.query(
        `SELECT request_id FROM request WHERE request_id LIKE $1`,
        [`${prefix}%`]
      );
      let maxSeq = 0;
      seqResult.rows.forEach(row => {
        const parts = row.request_id.split('-');
        const seqPart = parts[parts.length - 1];
        const seqNum = parseInt(seqPart, 10);
        if (!isNaN(seqNum) && seqNum > maxSeq) {
          maxSeq = seqNum;
        }
      });
      data[pk] = `${prefix}${maxSeq + 1}`;
    } else {
      if (!data[pk]) {
        if (tableName === 'payment') {
          await client.query('LOCK TABLE payment IN SHARE ROW EXCLUSIVE MODE');
          const vnDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
          const dd = String(vnDate.getDate()).padStart(2, '0');
          const mm = String(vnDate.getMonth() + 1).padStart(2, '0');
          const yy = String(vnDate.getFullYear()).slice(-2);
          const dateStr = `${dd}${mm}${yy}`;

          const requesterEmail = data.employee || userEmployeeId;
          const prefixEmail = requesterEmail.includes('@') ? requesterEmail.split('@')[0] : requesterEmail;
          const initials = prefixEmail.slice(0, 2).toUpperCase() || 'XX';
          const prefix = `PAY-${dateStr}-${initials}-`;

          const seqResult = await client.query(
            `SELECT payment_id FROM payment WHERE payment_id LIKE $1`,
            [`${prefix}%`]
          );
          let maxSeq = 0;
          seqResult.rows.forEach(row => {
            const parts = row.payment_id.split('-');
            const seqPart = parts[parts.length - 1];
            const seqNum = parseInt(seqPart, 10);
            if (!isNaN(seqNum) && seqNum > maxSeq) {
              maxSeq = seqNum;
            }
          });
          data[pk] = `${prefix}${maxSeq + 1}`;
        } else if (tableConfigs[tableName]) {
          data[pk] = await generateSequentialId(tableName, client);
        } else if (tableName === 'expense') {
          delete data.id;
        } else {
          data[pk] = uuidv4();
        }
      }
      if (tableName === 'payment') {
        if (!data.payment_status) {
          data.payment_status = 30; // 30=Draft
        }
        if (data.contract_id) {
          const contractRes = await client.query('SELECT type, (COALESCE(value_before_vat, 0) + COALESCE(vat_value, 0)) as contract_total FROM contract WHERE contract_id = $1 AND deleted_at IS NULL', [data.contract_id]);
          if (contractRes.rows.length > 0) {
            if (String(contractRes.rows[0].type).toLowerCase() === 'selling') {
              data.operation_program_id = null;
            }
            const contractTotal = parseFloat(contractRes.rows[0].contract_total) || 0;
            const newTotal = (data.total_value !== undefined && data.total_value !== null) ? parseFloat(data.total_value) : (parseFloat(data.value || 0) + parseFloat(data.vat || 0));
            
            const existingRes = await client.query('SELECT SUM(COALESCE(total_value, 0)) as existing_total FROM payment WHERE contract_id = $1 AND deleted_at IS NULL', [data.contract_id]);
            const existingTotal = parseFloat(existingRes.rows[0].existing_total) || 0;
            if (existingTotal + newTotal > contractTotal) {
              throw new Error(`Tổng giá trị các thanh toán (${(existingTotal + newTotal).toLocaleString()}) vượt quá tổng giá trị hợp đồng (${contractTotal.toLocaleString()})`);
            }
          }
        }
      }

      if (tableName === 'invoice') {
        if (data.contract_id) {
          const contractRes = await client.query('SELECT (COALESCE(value_before_vat, 0) + COALESCE(vat_value, 0)) as contract_total FROM contract WHERE contract_id = $1 AND deleted_at IS NULL', [data.contract_id]);
          if (contractRes.rows.length > 0) {
            const contractTotal = parseFloat(contractRes.rows[0].contract_total) || 0;
            const newTotal = (data.total_value !== undefined && data.total_value !== null) ? parseFloat(data.total_value) : (parseFloat(data.value_before_vat || 0) + parseFloat(data.vat_value || 0));
            
            const existingRes = await client.query('SELECT SUM(COALESCE(total_value, 0)) as existing_total FROM invoice WHERE contract_id = $1 AND deleted_at IS NULL', [data.contract_id]);
            const existingTotal = parseFloat(existingRes.rows[0].existing_total) || 0;
            if (existingTotal + newTotal > contractTotal) {
              throw new Error(`Tổng giá trị các hóa đơn (${(existingTotal + newTotal).toLocaleString()}) vượt quá tổng giá trị hợp đồng (${contractTotal.toLocaleString()})`);
            }
          }
        }
      }
  const requestChildren = ['payment', 'invoice', 'mtr', 'service', 'asset', 'target_table'];
      if (requestChildren.includes(tableName)) {
        const userRole = req.user && req.user.role ? req.user.role : '';
        const reqId = data.request;
        await validateRequestChildPermissions(tableName, reqId, userEmployeeId, userRole, client);
      }

      // Validate permissions for assigned_task insert
      if (tableName === 'assigned_task') {
        const userRole = req.user && req.user.role ? req.user.role : '';
        if (userRole.toUpperCase() !== 'SUPER ADMIN') {
          const reqId = data.request_id;
          if (!reqId) throw new Error('Yêu cầu ID Request để giao task.');
          const reqRes = await client.query(
            `SELECT sr_creater, requester, sr_owner, policy_lead, process_status FROM request WHERE request_id = $1`,
            [reqId]
          );
          if (reqRes.rows.length === 0) throw new Error('Không tìm thấy Request tương ứng.');
          const reqRow = reqRes.rows[0];
          const srOwnerArr = Array.isArray(reqRow.sr_owner)
            ? reqRow.sr_owner.map(s => s.toLowerCase())
            : (reqRow.sr_owner ? [reqRow.sr_owner.toLowerCase()] : []);
          const policyLead = (reqRow.policy_lead || '').toLowerCase();
          const callerEmpId = (userEmployeeId || '').toLowerCase();
          const creator = (reqRow.sr_creater || '').toLowerCase();
          const requester = (reqRow.requester || '').toLowerCase();

          const isAuthorized = srOwnerArr.includes(callerEmpId) || callerEmpId === policyLead || callerEmpId === creator || callerEmpId === requester;
          if (!isAuthorized) {
            throw new Error('Chỉ Người tạo (Requester), SR Owner hoặc Policy Lead mới được phép giao task cho Request này.');
          }
        }
      }
    }

    // Helper to find exact column name regardless of case/spacing
    const findCol = (name) => dbCols.find(c => c.toLowerCase().replace(/\s+/g, '_') === name);

    const colCreatedBy = findCol('created_by');
    const colCreatedDate = findCol('created_date');
    const colUpdatedBy = findCol('updated_by');
    const colUpdatedDate = findCol('updated_date');
    const colLog = findCol('logs') || findCol('log');

    if (tableName === 'finance_logs') {
      if ((!data.request || !data.request_type) && data.source && data.reference_id) {
        const { reqId, reqType } = await resolveRequestAndTypeForSource(data.source, data.reference_id, client);
        if (!data.request) data.request = reqId;
        if (!data.request_type) data.request_type = reqType;
      }
    }

    if (tableName === 'comment' || tableName === 'ticket_comment') {
      if (!data.comment_by) data.comment_by = userEmployeeId;
      if (!data.comment_date) data.comment_date = new Date().toISOString();
      if (tableName === 'ticket_comment') {
        data.logs = { origin: 'client' };
      }
    }

    // We let the database trigger handle created_date, updated_date, and logs.
    if (colCreatedBy && !data[colCreatedBy]) data[colCreatedBy] = userEmployeeId;
    if (colUpdatedBy && !data[colUpdatedBy]) data[colUpdatedBy] = userEmployeeId;

    if (tableName === 'ticket') {
      const requestHost = (req.headers.host || '').split(':')[0].toLowerCase();
      if (requestHost && requestHost !== 'localhost' && requestHost !== '127.0.0.1') {
        data.subdomain = requestHost;
      } else {
        data.subdomain = 'dev.terax.ai';
      }
      if (tableName === 'ticket') {
        if (!data.requester) data.requester = userEmployeeId;
        if (!data.sr_creater) data.sr_creater = userEmployeeId;
        await resolveTicketApprovals(data, client);
      }
    }

    await cleanEmptyStringsForTable(tableName, data);
    convertStatusFieldsToIds(tableName, data);

    // Stringify JSON/JSONB columns if passed as objects/arrays to avoid PG binding errors
    const jsonColumns = ['finance_splits', 'approval_flow', 'processing_flow', 'log', 'finance_mappings', 'menu_icons'];
    Object.keys(data).forEach(k => {
      if (jsonColumns.includes(k) && typeof data[k] === 'object' && data[k] !== null) {
        data[k] = JSON.stringify(data[k]);
      }
    });

    const keys = Object.keys(data).filter(k => dbCols.includes(k));
    const values = keys.map(k => data[k]);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');

    const result = await client.query(
      `INSERT INTO "${tableName}" ("${keys.join('", "')}") VALUES (${placeholders}) RETURNING *`,
      values
    );

    if (tableName === 'request') {
      const reqId = result.rows[0].request_id;
      const commentText = req.body.comment;
      const fileText = req.body.file;
      if ((commentText && commentText.trim()) || (fileText && fileText.trim())) {
        const commId = uuidv4();
        await client.query(
          `INSERT INTO "comment" ("comment_id", "request", "comment", "file", "comment_by", "comment_date") 
           VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)`,
          [commId, reqId, commentText || null, fileText || null, userEmployeeId]
        );
      }
    }

    let responseData = result.rows[0];
    if (tableName === 'payment' && responseData.operation_program_id) {
      await autoResolveFinanceLogsForSource('Payment', responseData.payment_id, client);
      const refreshRes = await client.query('SELECT * FROM payment WHERE payment_id = $1', [responseData.payment_id]);
      if (refreshRes.rows.length > 0) {
        responseData = refreshRes.rows[0];
      }
    } else if (tableName === 'contract' && responseData.operation_program_id) {
      await autoResolveFinanceLogsForSource('Contract', responseData.contract_id, client);
    } else if (tableName === 'invoice' && responseData.operation_program_id) {
      await autoResolveFinanceLogsForSource('Invoice', responseData.invoice_id, client);
    }

    if (tableName === 'request') {
      RequestModel.enrichRequest(responseData);
      try {
        const pRes = await client.query('SELECT elements, approval_level FROM policy_and_program WHERE policy_id::text = $1', [responseData.request_type]);
        if (pRes.rows.length > 0) {
          responseData.policy_elements = pRes.rows[0].elements;
          responseData.policy_approval_level = pRes.rows[0].approval_level;
          if (!responseData.approval_level) {
            responseData.approval_level = pRes.rows[0].approval_level;
          }
        }
      } catch (errPolicy) {
        console.error('Error fetching policy elements in POST:', errPolicy);
      }
    }

    if (tableName === 'ticket') {
      const commentText = req.body.comment;
      const fileText = req.body.file;
      if ((commentText && commentText.trim()) || (fileText && fileText.trim())) {
        const cmtId = uuidv4();
        await client.query(`
          INSERT INTO ticket_comment (comment_id, ticket, comment, file, comment_by, comment_date)
          VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
        `, [cmtId, responseData.ticket_id, commentText || null, fileText || null, userEmployeeId]);
      }
    }

    if (tableName === 'policy_and_program') {
      const userEmail = req.user && req.user.employee_id ? req.user.employee_id : 'system';
      await syncUploadedFiles(client, 'policy_and_program', responseData.policy_id, 'procedure_file', data.procedure_file, userEmail);
    } else if (tableName === 'invoice') {
      const userEmail = req.user && req.user.employee_id ? req.user.employee_id : 'system';
      await syncUploadedFiles(client, 'invoice', responseData.invoice_id, 'attached_file', data.attached_file, userEmail);
    }

    let pendingBroadcasts = [];

    await client.query('COMMIT');

    if (['action_rules', 'exception_rules', 'column_permissions'].includes(tableName)) {
      clearPermissionCache();
    }

    for (const b of pendingBroadcasts) {
      broadcastSSE('db_change', b);
    }
    broadcastSSE('db_change', { action: 'insert', table: tableName, record: responseData });
    triggerNotifications(tableName, null, responseData);
    enrichRecordWithStatusCatalog(tableName, responseData);
    res.json(responseData);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST Error:', err);
    const statusCode = err.message.includes('vượt quá') ? 400 : 500;
    res.status(statusCode).json({ error: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/table/:tableName/:id
router.put('/:tableName/:id', async (req, res) => {
  let { tableName, id } = req.params;
  if (tableName === 'comment') {
    try {
      const checkTbl = await getHelpdeskPool().query('SELECT 1 FROM ticket_comment WHERE comment_id = $1', [id]);
      if (checkTbl.rows.length > 0) {
        tableName = 'ticket_comment';
      }
    } catch (e) { }
  }
  if (tableName === 'cms_tenant_info') {
    return res.status(403).json({ error: 'Access denied: cms_tenant_info is read-only from the CRC app.' });
  }
  const user = getUserFromReq(req);
  const viewName = req.query.view || tableName;
  let isAllowed = await checkPermission('action_rules', `edit_${tableName}`, user, viewName);
  if (!isAllowed) {
    const targetTablesToCheck = ['employee', 'my_company', 'company', 'asset', 'service', 'contact', 'policy_and_program'];
    const checkTable = tableName === 'policy' ? 'policy_and_program' : tableName;
    if (targetTablesToCheck.includes(checkTable)) {
      try {
        const activeRequestsRes = await pool.query(
          `SELECT t.request FROM target_table t
           JOIN request r ON t.request = r.request_id
           WHERE t.table_name = $1 AND $2 = ANY(t.record_ids) AND t.type = 'Edit' AND r.process_status = 8`,
          [tableName, id]
        );
        let foundAuthorizedRequest = false;
        for (const row of activeRequestsRes.rows) {
          const reqId = row.request;
          const reqRes = await pool.query(
            `SELECT requester, sr_creater, policy_lead, sr_owner FROM request WHERE request_id = $1`,
            [reqId]
          );
          if (reqRes.rows.length > 0) {
            const request = reqRes.rows[0];
            const requester = (request.requester || '').toLowerCase();
            const srCreater = (request.sr_creater || '').toLowerCase();
            const policyLead = (request.policy_lead || '').toLowerCase();
            const uId = (user.employee_id || '').toLowerCase();
            const uEmail = (user.email || '').toLowerCase();
            const srOwnerArr = Array.isArray(request.sr_owner)
              ? request.sr_owner.map(s => s.toLowerCase())
              : (request.sr_owner ? [request.sr_owner.toLowerCase()] : []);
            if (requester === uId || requester === uEmail ||
                srCreater === uId || srCreater === uEmail ||
                policyLead === uId || policyLead === uEmail ||
                srOwnerArr.includes(uId) || srOwnerArr.includes(uEmail)) {
              foundAuthorizedRequest = true;
              break;
            }
          }
        }
        if (foundAuthorizedRequest) {
          isAllowed = true;
        }
      } catch (err) {
        console.error('[target_table authorization check error]', err);
      }
    }
    if (!isAllowed) {
      return res.status(403).json({ error: 'Access denied: You do not have permission to edit records.' });
    }
  }

  const { pk: queryPk } = req.query;
  const pk = queryPk || getPrimaryKey(tableName);
  const data = { ...req.body };

  // Validate incoming data using Zod schema (if defined for the table)
  const validationErrors = validateTableData(tableName, data, true);
  if (validationErrors) {
    const errorDetails = Object.entries(validationErrors).map(([field, msg]) => `${field}: ${msg}`).join(', ');
    console.warn(`[validation] tableName=${tableName} (update) validationErrors:`, validationErrors, `data:`, data);
    return res.status(400).json({ error: `Dữ liệu không hợp lệ: ${errorDetails}`, details: validationErrors });
  }

  let dbCols = await getTableColumns(tableName);
  const bodyKeys = Object.keys(data);
  if (bodyKeys.some(k => !dbCols.includes(k))) {
    dbCols = await getTableColumns(tableName, true);
  }
  if (queryPk && !dbCols.includes(queryPk)) {
    return res.status(400).json({ error: 'Invalid primary key column name' });
  }
  const hasIdCol = dbCols.includes('id');
  const userEmployeeId = req.user && req.user.employee_id ? req.user.employee_id : 'system';

  const findCol = (name) => dbCols.find(c => c.toLowerCase().replace(/\s+/g, '_') === name);
  const colCreatedBy = findCol('created_by');
  const colCreatedDate = findCol('created_date');
  const colUpdatedBy = findCol('updated_by');
  const colUpdatedDate = findCol('updated_date');
  const colLog = findCol('log');

  // Fetch old record for logging and permission check
  let oldRecord = null;
  let oldLog = '';
  const rawId = String(id);
  const decodedId = String(hashidHelper.decode(id));
  const requestChildren = ['payment', 'invoice', 'mtr', 'service', 'asset', 'target_table'];
  if (colLog || colUpdatedBy || requestChildren.includes(tableName) || tableName === 'request' || tableName === 'assigned_task' || tableName === 'task_subtask') {
    try {
      let query = `SELECT * FROM "${tableName}" WHERE (${pk}::text = $1 OR ${pk}::text = $2`;
      if (hasIdCol && pk !== 'id') {
        query += ` OR id::text = $1 OR id::text = $2`;
      }
      if (tableName === 'action_rules') {
        query += ` OR action_id = $1 OR action_id = $2`;
      }
      query += `)`;
      if (dbCols.includes('deleted_at')) {
        query += ` AND deleted_at IS NULL`;
      }
      const oldRes = await getPoolForTable(tableName).query(query, [rawId, decodedId]);
      if (oldRes.rows.length > 0) {
        oldRecord = oldRes.rows[0];
        enrichRecordWithStatusKeys(tableName, oldRecord);
        oldLog = (colLog && oldRecord[colLog]) ? oldRecord[colLog] : '';
      }
    } catch (e) { }
  }

  if (requestChildren.includes(tableName) && oldRecord) {
    const userRole = req.user && req.user.role ? req.user.role : '';
    const reqId = data.request || oldRecord.request;
    try {
      await validateRequestChildPermissions(tableName, reqId, userEmployeeId, userRole);
    } catch (authErr) {
      return res.status(403).json({ error: authErr.message });
    }
  }

  if (tableName === 'assigned_task' && oldRecord) {
    const isGlobalAdmin = user.role && user.role.toUpperCase() === 'SUPER ADMIN';
    const isAssignee = String(oldRecord.employee_id).toLowerCase() === String(user.employee_id).toLowerCase();
    let isParentRequestOwner = false;
    try {
      const parentReqRes = await pool.query(
        'SELECT requester, sr_creater, policy_lead, sr_owner FROM request WHERE request_id = $1',
        [oldRecord.request_id]
      );
      if (parentReqRes.rows.length > 0) {
        const r = parentReqRes.rows[0];
        const uId = String(user.employee_id).toLowerCase();
        const uEmail = String(user.email || '').toLowerCase();
        const owners = Array.isArray(r.sr_owner) ? r.sr_owner.map(x => String(x).toLowerCase()) : (r.sr_owner ? [String(r.sr_owner).toLowerCase()] : []);
        if (
          String(r.requester).toLowerCase() === uId || String(r.requester).toLowerCase() === uEmail ||
          String(r.sr_creater).toLowerCase() === uId || String(r.sr_creater).toLowerCase() === uEmail ||
          String(r.policy_lead).toLowerCase() === uId || String(r.policy_lead).toLowerCase() === uEmail ||
          owners.includes(uId) || owners.includes(uEmail)
        ) {
          isParentRequestOwner = true;
        }
      }
    } catch (e) {
      console.error('[assigned_task auth check error]', e);
    }
    if (!isGlobalAdmin && !isAssignee && !isParentRequestOwner) {
      return res.status(403).json({ error: 'Access denied: You are not authorized to update this task.' });
    }
  }

  if (tableName === 'task_subtask' && oldRecord) {
    const isGlobalAdmin = user.role && user.role.toUpperCase() === 'SUPER ADMIN';
    let isAuthorized = isGlobalAdmin;
    if (!isAuthorized) {
      try {
        const parentTaskRes = await pool.query(
          'SELECT employee_id, request_id FROM assigned_task WHERE task_id = $1',
          [oldRecord.task_id]
        );
        if (parentTaskRes.rows.length > 0) {
          const t = parentTaskRes.rows[0];
          const isAssignee = String(t.employee_id).toLowerCase() === String(user.employee_id).toLowerCase();
          let isParentRequestOwner = false;
          const parentReqRes = await pool.query(
            'SELECT requester, sr_creater, policy_lead, sr_owner FROM request WHERE request_id = $1',
            [t.request_id]
          );
          if (parentReqRes.rows.length > 0) {
            const r = parentReqRes.rows[0];
            const uId = String(user.employee_id).toLowerCase();
            const uEmail = String(user.email || '').toLowerCase();
            const owners = Array.isArray(r.sr_owner) ? r.sr_owner.map(x => String(x).toLowerCase()) : (r.sr_owner ? [String(r.sr_owner).toLowerCase()] : []);
            if (
              String(r.requester).toLowerCase() === uId || String(r.requester).toLowerCase() === uEmail ||
              String(r.sr_creater).toLowerCase() === uId || String(r.sr_creater).toLowerCase() === uEmail ||
              String(r.policy_lead).toLowerCase() === uId || String(r.policy_lead).toLowerCase() === uEmail ||
              owners.includes(uId) || owners.includes(uEmail)
            ) {
              isParentRequestOwner = true;
            }
          }
          if (isAssignee || isParentRequestOwner) {
            isAuthorized = true;
          }
        }
      } catch (e) {
        console.error('[task_subtask auth check error]', e);
      }
    }
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Access denied: You are not authorized to update this subtask.' });
    }
  }

  if (tableName === 'payment') {
    let contractId = data.contract_id || (oldRecord && oldRecord.contract_id);
    if (contractId) {
      const contractRes = await pool.query('SELECT type FROM contract WHERE contract_id = $1', [contractId]);
      if (contractRes.rows.length > 0 && String(contractRes.rows[0].type).toLowerCase() === 'selling') {
        data.operation_program_id = null;
      }
    }
  }

  // Enforce payment edit restrictions to Draft status only
  if (tableName === 'payment' && oldRecord) {
    const oldStatus = getStatusKey('payment', 'payment_status', oldRecord.payment_status) || String(oldRecord.payment_status || 'draft').toLowerCase();
    if (oldStatus !== 'draft' && Number(oldRecord.payment_status) !== 30) {
      return res.status(400).json({ error: 'Chỉ có thể chỉnh sửa thanh toán ở trạng thái Draft.' });
    }
    if (oldRecord.finance_splits && data.finance_splits === undefined) {
      let splits = [];
      try {
        splits = typeof oldRecord.finance_splits === 'string' ? JSON.parse(oldRecord.finance_splits) : oldRecord.finance_splits;
      } catch (e) {}
      if (Array.isArray(splits) && splits.length > 0) {
        let sumDebit = 0;
        let sumCredit = 0;
        for (const s of splits) {
          const valNum = Number(s.value || 0);
          if (s.nature === 'Debit') sumDebit += valNum;
          else if (s.nature === 'Credit') sumCredit += valNum;
        }
        const totalVal = parseFloat(oldRecord.total_value) || parseFloat(oldRecord.value) + parseFloat(oldRecord.vat || 0);
        if (Math.abs(sumDebit - totalVal) < 0.01 && Math.abs(sumCredit - totalVal) < 0.01) {
          return res.status(400).json({ error: 'Thanh toán đã được phân tách tài chính đầy đủ và hợp lệ, không được phép chỉnh sửa nữa.' });
        }
      }
    }
  }

  // Validate finance splits / program allocation permissions for payment, contract, and invoice
  if (['payment', 'contract', 'invoice'].includes(tableName) && oldRecord) {
    if (data.finance_splits !== undefined || data.operation_program_id !== undefined) {
      const actionId = tableName === 'payment' ? 'split_payment' : `allocate_${tableName}`;
      const isAllowed = await checkPermission('action_rules', actionId, user, viewName);
      if (!isAllowed) {
        return res.status(403).json({ error: `Access denied: You do not have permission to allocate operation programs or splits for this ${tableName}.` });
      }
    }
  }

  // Validate finance splits structure for payment
  if (tableName === 'payment' && oldRecord) {
    if (data.finance_splits !== undefined) {
      const splitsVal = data.finance_splits;
      let splits = [];
      if (typeof splitsVal === 'string') {
        try {
          splits = JSON.parse(splitsVal);
        } catch (e) {
          return res.status(400).json({ error: 'Dữ liệu phân tách tài chính (finance_splits) không hợp lệ.' });
        }
      } else if (Array.isArray(splitsVal)) {
        splits = splitsVal;
      }

      if (splits.length > 0) {
        // Validate uniqueness of finance account
        const uniqueAccounts = new Set(splits.map(s => s.finance_account || s.finance_id));
        if (uniqueAccounts.size !== splits.length) {
          return res.status(400).json({ error: 'Mỗi tài khoản tài chính chỉ được chọn một lần trong danh sách phân tách.' });
        }

        // Validate values
        let sumDebit = 0;
        let sumCredit = 0;
        for (const s of splits) {
          const valNum = Number(s.value || 0);
          if (valNum < 0) {
            return res.status(400).json({ error: 'Giá trị phân tách không được nhỏ hơn 0.' });
          }
          if (s.nature === 'Debit') {
            sumDebit += valNum;
          } else if (s.nature === 'Credit') {
            sumCredit += valNum;
          } else {
            return res.status(400).json({ error: 'Nature phải là Debit hoặc Credit.' });
          }
        }

        const baseVal = Number(data.value !== undefined ? data.value : oldRecord.value) || 0;
        const vatVal = Number(data.vat !== undefined ? data.vat : oldRecord.vat) || 0;
        const paymentValue = (data.total_value !== undefined && data.total_value !== null)
          ? Number(data.total_value)
          : (oldRecord.total_value !== undefined && oldRecord.total_value !== null)
            ? Number(oldRecord.total_value)
            : (baseVal + vatVal);

        if (Math.abs(sumDebit - paymentValue) > 0.01 || Math.abs(sumCredit - paymentValue) > 0.01) {
          return res.status(400).json({
            error: `Tổng Debit (${sumDebit}) và tổng Credit (${sumCredit}) phải bằng tổng giá trị của Payment (${paymentValue}).`
          });
        }
      }
    }
  }

  // Enforce MTR status and role restrictions based on referenced Account
  if (tableName === 'mtr' && oldRecord) {
    const userRole = req.user && req.user.role ? req.user.role : '';
    if (userRole.toUpperCase() !== 'SUPER ADMIN') {
      const mtrStatus = String(oldRecord.status || '').toLowerCase().trim();
      const mtrAccount = oldRecord.account;
      if (mtrAccount) {
        const accRes = await getPoolForTable('account').query(
          `SELECT transaction_managed_by, finance_control FROM account WHERE account_id = $1`,
          [mtrAccount]
        );
        if (accRes.rows.length > 0) {
          const account = accRes.rows[0];
          const financeControl = account.finance_control;
          const managedByVal = account.transaction_managed_by;

          let managedByArr = [];
          if (Array.isArray(managedByVal)) {
            managedByArr = managedByVal.map(String);
          } else if (typeof managedByVal === 'string') {
            managedByArr = managedByVal.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
          }

          const isManagedBy = managedByArr.includes(userEmployeeId);
          const isFinanceControl = (financeControl === userEmployeeId);

          if (mtrStatus === 'closed') {
            if (!isManagedBy) {
              return res.status(403).json({ error: 'Chỉ có người phụ trách giao dịch (Transaction Managed By) mới có quyền chỉnh sửa giao dịch MTR ở trạng thái Closed.' });
            }
          } else if (mtrStatus === 'open') {
            if (!isManagedBy && !isFinanceControl) {
              return res.status(403).json({ error: 'Chỉ có người phụ trách giao dịch (Transaction Managed By) hoặc kiểm soát tài chính (Finance Control) mới có quyền chỉnh sửa giao dịch MTR ở trạng thái Open.' });
            }
          }
        }
      }
    }
  }

  // Enforce status and user authorization restrictions for request edits
  if (tableName === 'request' && oldRecord) {
    const oldStatus = getStatusKey('request', 'sr_status', oldRecord.sr_status) || String(oldRecord.sr_status || 'draft').toLowerCase();
    let isTier1Approved = false;
    if (oldRecord.approval_flow && typeof oldRecord.approval_flow === 'string') {
      try {
        const fl = JSON.parse(oldRecord.approval_flow);
        if (fl.steps && fl.steps.length > 0 && String(fl.steps[0].status || '').toLowerCase().startsWith('approved')) {
          isTier1Approved = true;
        }
      } catch (e) { }
    } else if (oldRecord.approval_flow && oldRecord.approval_flow.steps && oldRecord.approval_flow.steps.length > 0) {
      if (String(oldRecord.approval_flow.steps[0].status || '').toLowerCase().startsWith('approved')) {
        isTier1Approved = true;
      }
    }
    const isDraftOrRejected = [1, 4].includes(Number(oldRecord.sr_status));
    const isPendingApproval = Number(oldRecord.sr_status) === 2;
    const isEditableStatus = isDraftOrRejected || (isPendingApproval && !isTier1Approved);

    if (!isEditableStatus) {
      return res.status(400).json({ error: 'Chỉ có thể chỉnh sửa yêu cầu ở trạng thái Draft hoặc Pending Approval (khi chưa có cấp nào duyệt).' });
    }

    const userRole = req.user && req.user.role ? req.user.role : '';
    if (userRole.toUpperCase() !== 'SUPER ADMIN') {
      const creator = oldRecord.sr_creater;
      const requester = oldRecord.requester;
      // sr_owner is TEXT[] — normalize to array
      const srOwnerArr = Array.isArray(oldRecord.sr_owner)
        ? oldRecord.sr_owner.map(s => s.toLowerCase())
        : (oldRecord.sr_owner ? [oldRecord.sr_owner.toLowerCase()] : []);
      const policyLead = oldRecord.policy_lead;

      const isAuthorizedUser = (
        userEmployeeId.toLowerCase() === (creator || '').toLowerCase() ||
        userEmployeeId.toLowerCase() === (requester || '').toLowerCase() ||
        srOwnerArr.includes(userEmployeeId.toLowerCase()) ||
        userEmployeeId.toLowerCase() === (policyLead || '').toLowerCase()
      );

      if (!isAuthorizedUser) {
        return res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa yêu cầu này.' });
      }
    }
  }

  // Validate request type restrictions on update
  if (tableName === 'request') {
    const currentRequester = data.requester !== undefined ? data.requester : (oldRecord ? oldRecord.requester : null);
    const currentRequestType = data.request_type !== undefined ? data.request_type : (oldRecord ? oldRecord.request_type : null);
    if (currentRequester && currentRequestType) {
      try {
        await validateRequestTypeRestrictions(currentRequester, currentRequestType);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
    }
  }

  if (tableName === 'request' && oldRecord) {
    const oldStatusId = Number(oldRecord.sr_status);
    const newStatusId = Number(data.sr_status);

    if (newStatusId === 2) {
      data.sr_status = 2;
    }
    if (newStatusId === 1) {
      data.sr_status = 1;
      resetUnapprovedTierStatusesForDraft(data, oldRecord);
    }
    if ([1, 4].includes(oldStatusId) && newStatusId === 2) {
      data.sr_submitted_date = new Date();

      const tzTimeStr = new Date().toISOString();
      const submitLog = { timestamp: tzTimeStr, user: userEmployeeId, action: 'submitted request' };

      let currentLogs = [];
      try {
        currentLogs = typeof oldRecord.log === 'string' ? JSON.parse(oldRecord.log) : (oldRecord.log || []);
      } catch (e) {
        currentLogs = [];
      }
      currentLogs.push(submitLog);
      data.log = JSON.stringify(currentLogs);
    } else {
      const tzTimeStr = new Date().toISOString();
      const editLog = { timestamp: tzTimeStr, user: userEmployeeId, action: 'updated request' };
      let currentLogs = [];
      try {
        currentLogs = typeof oldRecord.log === 'string' ? JSON.parse(oldRecord.log) : (oldRecord.log || []);
      } catch (e) {
        currentLogs = [];
      }
      currentLogs.push(editLog);
      data.log = JSON.stringify(currentLogs);
    }
      const fullData = { ...oldRecord, ...data };
      await RequestModel.resolveApprovals(fullData, pool);
      const resolvedFields = [
        'policy_lead', 'sr_owner', 'approval_flow', 'approval_level', 'elements', 'sr_status', 'process_status'
      ];
      resolvedFields.forEach(f => {
        if (fullData[f] !== undefined) {
          data[f] = fullData[f];
        }
      });
    }

  if (tableName === 'request') {
    if (data.elements !== undefined && data.elements !== null) {
      if (Array.isArray(data.elements)) {
        data.elements = data.elements.map(s => s.trim().replace(/^\[|\]$/g, '').toUpperCase()).filter(Boolean);
      } else if (typeof data.elements === 'string') {
        data.elements = data.elements.split(',').map(s => s.trim().replace(/^\[|\]$/g, '').toUpperCase()).filter(Boolean);
      }
    }
    if (data.sr_owner !== undefined && data.sr_owner !== null) {
      if (Array.isArray(data.sr_owner)) {
        data.sr_owner = data.sr_owner.map(s => s.trim().replace(/^\[|\]$/g, '').toLowerCase()).filter(Boolean);
      } else if (typeof data.sr_owner === 'string') {
        data.sr_owner = data.sr_owner.split(',').map(s => s.trim().replace(/^\[|\]$/g, '').toLowerCase()).filter(Boolean);
      }
    }
  }

  if (tableName === 'target_table') {
    if (data.record_ids !== undefined && data.record_ids !== null) {
      if (Array.isArray(data.record_ids)) {
        data.record_ids = data.record_ids.map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
      } else if (typeof data.record_ids === 'string') {
        data.record_ids = data.record_ids.split(',').map(s => s.trim().replace(/^\[|\]$/g, '')).filter(Boolean);
      }
    }
  }
  if (tableName === 'finance_logs') {
    const src = data.source || (oldRecord && oldRecord.source);
    const refId = data.reference_id || (oldRecord && oldRecord.reference_id);
    if ((!data.request || !data.request_type) && src && refId) {
      const { reqId, reqType } = await resolveRequestAndTypeForSource(src, refId, pool);
      if (!data.request && (!oldRecord || !oldRecord.request)) data.request = reqId;
      if (!data.request_type && (!oldRecord || !oldRecord.request_type)) data.request_type = reqType;
    }
  }

  // Prevent overriding creation fields
  if (colCreatedBy) delete data[colCreatedBy];
  if (colCreatedDate) delete data[colCreatedDate];

  if (colUpdatedBy) data[colUpdatedBy] = userEmployeeId;
  // Let the DB trigger handle updated_date and diff logs

  await cleanEmptyStringsForTable(tableName, data);
  convertStatusFieldsToIds(tableName, data);

  // Stringify JSON/JSONB columns if passed as objects/arrays to avoid PG binding errors
  const jsonColumns = ['finance_splits', 'approval_flow', 'processing_flow', 'log', 'finance_mappings', 'menu_icons'];
  Object.keys(data).forEach(k => {
    if (jsonColumns.includes(k) && typeof data[k] === 'object' && data[k] !== null) {
      data[k] = JSON.stringify(data[k]);
    }
  });

  const keys = Object.keys(data).filter(k => dbCols.includes(k));
  const values = keys.map(k => data[k]);

  const setString = keys.map((key, i) => `"${key}" = $${i + 1}`).join(', ');

  try {
    if (tableName === 'payment' && (data.contract_id !== undefined || (oldRecord && oldRecord.contract_id))) {
      const contractId = data.contract_id !== undefined ? data.contract_id : (oldRecord ? oldRecord.contract_id : null);
      if (contractId) {
        const contractRes = await getPoolForTable(tableName).query('SELECT (COALESCE(value_before_vat, 0) + COALESCE(vat_value, 0)) as contract_total FROM contract WHERE contract_id = $1 AND deleted_at IS NULL', [contractId]);
        if (contractRes.rows.length > 0) {
          const contractTotal = parseFloat(contractRes.rows[0].contract_total) || 0;
          const newTotal = (data.total_value !== undefined && data.total_value !== null) 
            ? parseFloat(data.total_value) 
            : (data.value !== undefined || data.vat !== undefined)
              ? (parseFloat(data.value !== undefined ? data.value : (oldRecord ? oldRecord.value : 0)) + parseFloat(data.vat !== undefined ? data.vat : (oldRecord ? oldRecord.vat : 0)))
              : (oldRecord ? parseFloat(oldRecord.total_value || 0) : 0);

          const existingRes = await getPoolForTable(tableName).query('SELECT SUM(COALESCE(total_value, 0)) as existing_total FROM payment WHERE contract_id = $1 AND deleted_at IS NULL AND payment_id <> $2', [contractId, id]);
          const existingTotal = parseFloat(existingRes.rows[0].existing_total) || 0;
          if (existingTotal + newTotal > contractTotal) {
            throw new Error(`Tổng giá trị các thanh toán (${(existingTotal + newTotal).toLocaleString()}) vượt quá tổng giá trị hợp đồng (${contractTotal.toLocaleString()})`);
          }
        }
      }
    }

    if (tableName === 'invoice' && (data.contract_id !== undefined || (oldRecord && oldRecord.contract_id))) {
      const contractId = data.contract_id !== undefined ? data.contract_id : (oldRecord ? oldRecord.contract_id : null);
      if (contractId) {
        const contractRes = await getPoolForTable(tableName).query('SELECT (COALESCE(value_before_vat, 0) + COALESCE(vat_value, 0)) as contract_total FROM contract WHERE contract_id = $1 AND deleted_at IS NULL', [contractId]);
        if (contractRes.rows.length > 0) {
          const contractTotal = parseFloat(contractRes.rows[0].contract_total) || 0;
          const newTotal = (data.total_value !== undefined && data.total_value !== null) 
            ? parseFloat(data.total_value) 
            : (data.value_before_vat !== undefined || data.vat_value !== undefined)
              ? (parseFloat(data.value_before_vat !== undefined ? data.value_before_vat : (oldRecord ? oldRecord.value_before_vat : 0)) + parseFloat(data.vat_value !== undefined ? data.vat_value : (oldRecord ? oldRecord.vat_value : 0)))
              : (oldRecord ? parseFloat(oldRecord.total_value || 0) : 0);

          const existingRes = await getPoolForTable(tableName).query('SELECT SUM(COALESCE(total_value, 0)) as existing_total FROM invoice WHERE contract_id = $1 AND deleted_at IS NULL AND invoice_id <> $2', [contractId, id]);
          const existingTotal = parseFloat(existingRes.rows[0].existing_total) || 0;
          if (existingTotal + newTotal > contractTotal) {
            throw new Error(`Tổng giá trị các hóa đơn (${(existingTotal + newTotal).toLocaleString()}) vượt quá tổng giá trị hợp đồng (${contractTotal.toLocaleString()})`);
          }
        }
      }
    }

    let whereClause = `(${pk}::text = $${values.length + 1} OR ${pk}::text = $${values.length + 2}`;
    if (hasIdCol && pk !== 'id') {
      whereClause += ` OR id::text = $${values.length + 1} OR id::text = $${values.length + 2}`;
    }
    if (tableName === 'action_rules') {
      whereClause += ` OR action_id = $${values.length + 1} OR action_id = $${values.length + 2}`;
    }
    whereClause += `)`;
    if (dbCols.includes('deleted_at')) {
      whereClause += ` AND deleted_at IS NULL`;
    }
    values.push(rawId, decodedId);
    const result = await getPoolForTable(tableName).query(
      `UPDATE "${tableName}" SET ${setString} WHERE ${whereClause} RETURNING *`,
      values
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Record not found' });

    // Update target_table configuration log if this record is a target of an active request
    try {
      const activeConfigs = await pool.query(
        `SELECT t.target_table_id, t.log FROM target_table t
         JOIN request r ON t.request = r.request_id
         WHERE t.table_name = $1 AND $2 = ANY(t.record_ids) AND t.type = 'Edit' AND r.process_status = 8`,
        [tableName, id]
      );
      for (const row of activeConfigs.rows) {
        let currentLogs = [];
        try {
          currentLogs = typeof row.log === 'string' ? JSON.parse(row.log) : (Array.isArray(row.log) ? row.log : []);
        } catch (e) {
          currentLogs = [];
        }
        // Avoid duplicates: remove previous log entry for this record if exists
        currentLogs = currentLogs.filter(l => String(l.record_id) !== String(id));
        currentLogs.push({
          record_id: id,
          action: 'Edit',
          user: userEmployeeId,
          timestamp: new Date().toISOString()
        });
        await pool.query(
          `UPDATE target_table SET log = $1 WHERE target_table_id = $2`,
          [JSON.stringify(currentLogs), row.target_table_id]
        );
      }
    } catch (logErr) {
      console.error('[target_table edit logging error]', logErr);
    }

    // Handle finance splits logging for payment, contract, and invoice
    if (tableName === 'payment') {
      const paymentId = result.rows[0].payment_id;
      const paymentDate = result.rows[0].payment_date || result.rows[0].due_date || new Date();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        if (data.finance_splits !== undefined) {
          const splitsVal = data.finance_splits;
          let splits = [];
          if (typeof splitsVal === 'string') {
            try {
              splits = JSON.parse(splitsVal);
            } catch (e) {}
          } else if (Array.isArray(splitsVal)) {
            splits = splitsVal;
          }
          await syncFinanceLogsForPayment(paymentId, splits, paymentDate, userEmployeeId, client);
        } else if (result.rows[0].operation_program_id) {
          await autoResolveFinanceLogsForSource('Payment', paymentId, client);
          const refreshRes = await client.query('SELECT * FROM payment WHERE payment_id = $1', [paymentId]);
          if (refreshRes.rows.length > 0) {
            result.rows[0] = refreshRes.rows[0];
          }
        }
        await client.query('COMMIT');
      } catch (insertErr) {
        await client.query('ROLLBACK');
        console.error('[Finance Logs Insert/Update Error]:', insertErr);
      } finally {
        client.release();
      }
    } else if (tableName === 'contract' || tableName === 'invoice') {
      const idCol = getPrimaryKey(tableName);
      const recordId = result.rows[0][idCol];
      const source = tableName.charAt(0).toUpperCase() + tableName.slice(1);
      
      let txDate = new Date();
      let rate = 1.0;
      if (tableName === 'contract') {
        txDate = result.rows[0].contract_signed_date || new Date();
        rate = parseFloat(result.rows[0].exchance_rate) || 1.0;
      } else if (tableName === 'invoice') {
        txDate = result.rows[0].invoice_date || new Date();
        rate = parseFloat(result.rows[0].exchange_rate) || 1.0;
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        if (data.finance_splits !== undefined) {
          const splitsVal = data.finance_splits;
          let splits = [];
          if (typeof splitsVal === 'string') {
            try {
              splits = JSON.parse(splitsVal);
            } catch (e) {}
          } else if (Array.isArray(splitsVal)) {
            splits = splitsVal;
          }
          const processedSplits = splits.map(s => ({
            ...s,
            value: Number(s.value || 0) * rate
          }));
          await syncFinanceLogsForSource(source, recordId, processedSplits, txDate, client);
        } else if (result.rows[0].operation_program_id) {
          await autoResolveFinanceLogsForSource(source, recordId, client);
        }
        await client.query('COMMIT');
      } catch (insertErr) {
        await client.query('ROLLBACK');
        console.error('[Finance Logs Insert/Update Error]:', insertErr);
      } finally {
        client.release();
      }
    }

    // Automation: Data Change Trigger for Request (Payment / Invoice)
    if (tableName === 'request') {
      const updatedRecord = RequestModel.enrichRequest(result.rows[0]);
      const oldApproval = oldRecord ? RequestModel.enrichRequest(oldRecord).approval_status : null;
      const newApproval = updatedRecord.approval_status;

      const isNowApproved = Number(updatedRecord.sr_status) === 3;
      const wasApproved = oldRecord && Number(oldRecord.sr_status) === 3;

      const dynamicApprovalAutomationId = 'app_dynamic_request_approval_sync_payment_invoice';
      if (isNowApproved && !wasApproved && await isAutomationActive(dynamicApprovalAutomationId)) {
        const requestType = String(updatedRecord.request_type || '');
        if (requestType === '5' || requestType === 'RPM') {
          try {
            const automationRes = await pool.query(
              `UPDATE "payment" SET payment_status = 31, updated_by = $2 WHERE payment_request = $1`,
              [updatedRecord.request_id, userEmployeeId]
            );
            await logAutomationRun(dynamicApprovalAutomationId, {
              table_name: 'payment',
              record_id: updatedRecord.request_id,
              changed_columns: ['payment_status', 'updated_by'],
              condition_snapshot: { request_id: updatedRecord.request_id, request_type: requestType, old_approval: oldApproval, new_approval: newApproval },
              output_snapshot: { payment_status: 31, affected_rows: automationRes.rowCount }
            });
          } catch (e) {
            await logAutomationRun(dynamicApprovalAutomationId, {
              table_name: 'payment',
              record_id: updatedRecord.request_id,
              status: 'failed',
              message: e.message,
              condition_snapshot: { request_id: updatedRecord.request_id, request_type: requestType, old_approval: oldApproval, new_approval: newApproval }
            }).catch(() => {});
            console.error('[Automation Error] Payment update failed:', e);
          }
        } else if (requestType === '12') {
          try {
            const automationRes = await pool.query(
              `UPDATE "invoice" SET invoice_status = 35 WHERE invoice_request = $1`,
              [updatedRecord.request_id]
            );
            await logAutomationRun(dynamicApprovalAutomationId, {
              table_name: 'invoice',
              record_id: updatedRecord.request_id,
              changed_columns: ['invoice_status'],
              condition_snapshot: { request_id: updatedRecord.request_id, request_type: requestType, old_approval: oldApproval, new_approval: newApproval },
              output_snapshot: { invoice_status: 35, affected_rows: automationRes.rowCount }
            });
          } catch (e) {
            await logAutomationRun(dynamicApprovalAutomationId, {
              table_name: 'invoice',
              record_id: updatedRecord.request_id,
              status: 'failed',
              message: e.message,
              condition_snapshot: { request_id: updatedRecord.request_id, request_type: requestType, old_approval: oldApproval, new_approval: newApproval }
            }).catch(() => {});
            console.error('[Automation Error] Invoice update failed:', e);
          }
        }
      }
    }

    if (tableName === 'request') {
      const reqId = result.rows[0].request_id;
      const commentText = req.body.comment;
      const fileText = req.body.file;
      if ((commentText && commentText.trim()) || (fileText && fileText.trim())) {
        const commId = uuidv4();
        await pool.query(
          `INSERT INTO "comment" ("comment_id", "request", "comment", "file", "comment_by", "comment_date") 
            VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)`,
          [commId, reqId, commentText || null, fileText || null, userEmployeeId]
        );
      }
    }

    if (['action_rules', 'exception_rules', 'column_permissions'].includes(tableName)) {
      clearPermissionCache();
    }
    let responseData = result.rows[0];
    if (tableName === 'request') {
      RequestModel.enrichRequest(responseData);
      try {
        const pRes = await pool.query('SELECT elements, approval_level FROM policy_and_program WHERE policy_id::text = $1', [responseData.request_type]);
        if (pRes.rows.length > 0) {
          responseData.policy_elements = pRes.rows[0].elements;
          responseData.policy_approval_level = pRes.rows[0].approval_level;
          if (!responseData.approval_level) {
            responseData.approval_level = pRes.rows[0].approval_level;
          }
        }
      } catch (errPolicy) {
        console.error('Error fetching policy elements in PUT:', errPolicy);
      }
    }



    if (tableName === 'policy_and_program') {
      const userEmail = req.user && req.user.employee_id ? req.user.employee_id : 'system';
      await syncUploadedFiles(getPoolForTable(tableName), 'policy_and_program', id, 'procedure_file', data.procedure_file, userEmail);
    } else if (tableName === 'invoice') {
      const userEmail = req.user && req.user.employee_id ? req.user.employee_id : 'system';
      await syncUploadedFiles(getPoolForTable(tableName), 'invoice', id, 'attached_file', data.attached_file, userEmail);
    }

    broadcastSSE('db_change', { action: 'update', table: tableName, record: responseData });
    triggerNotifications(tableName, oldRecord, responseData);
    enrichRecordWithStatusCatalog(tableName, responseData);
    res.json(responseData);
  } catch (err) {
    console.error('PUT Error:', err);
    const statusCode = err.message.includes('vượt quá') ? 400 : 500;
    res.status(statusCode).json({ error: err.message });
  }
});

// Helper function to handle permanent cascade deletion of parent and child records
async function executeCascadeHardDelete(client, tableName, id) {
  if (tableName === 'request') {
    await client.query(`DELETE FROM comment WHERE request = $1`, [id]);

    await client.query(`DELETE FROM payment WHERE request = $1`, [id]);
    await client.query(`DELETE FROM invoice WHERE request = $1`, [id]);
    await client.query(`DELETE FROM mtr WHERE request = $1`, [id]);
    await client.query(`DELETE FROM service WHERE request = $1`, [id]);
    await client.query(`DELETE FROM asset WHERE request = $1`, [id]);
    await client.query(`DELETE FROM contract WHERE request = $1`, [id]);
    await client.query(`DELETE FROM request_watches WHERE request_id = $1`, [id]);
    await client.query(`DELETE FROM policy_and_program WHERE id__request = $1`, [id]);
    await client.query(`UPDATE account SET id__request = NULL WHERE id__request = $1`, [id]);
  } else if (tableName === 'my_company') {
    const compRes = await client.query(`SELECT company_shortname FROM my_company WHERE my_company_id = $1`, [id]);
    if (compRes.rows.length > 0) {
      const shortname = compRes.rows[0].company_shortname;
      await client.query(`DELETE FROM account WHERE company_entity = $1`, [shortname]);
    }
    await client.query(`DELETE FROM department WHERE company_id = $1`, [id]);
    await client.query(`DELETE FROM employee WHERE company_id = $1`, [id]);
    await client.query(`DELETE FROM my_location WHERE company_id = $1`, [id]);
    await client.query(`DELETE FROM operation_program WHERE company_id = $1`, [id]);
    await client.query(`DELETE FROM policy_and_program WHERE company_id = $1`, [id]);
  } else if (tableName === 'department') {
    await client.query(`DELETE FROM employee WHERE department_id = $1`, [id]);
  } else if (tableName === 'contract') {
    const payRes = await client.query(`SELECT payment_id FROM payment WHERE contract_id = $1`, [id]);
    const payIds = payRes.rows.map(r => r.payment_id);
    if (payIds.length > 0) {
      await client.query(`DELETE FROM finance_logs WHERE reference_id = ANY($1) AND source = 'Payment'`, [payIds]);
    }
    await client.query(`DELETE FROM payment WHERE contract_id = $1`, [id]);
    await client.query(`DELETE FROM finance_logs WHERE reference_id = $1 AND source = 'Contract'`, [id]);
  } else if (tableName === 'payment' || tableName === 'invoice') {
    const source = tableName.charAt(0).toUpperCase() + tableName.slice(1);
    await client.query(`DELETE FROM finance_logs WHERE reference_id = $1 AND source = $2`, [id, source]);
  }

  // Helper to determine primary key from table name (since getPrimaryKey is defined above, we can call it)
  const pk = getPrimaryKey(tableName);
  const dbCols = await getTableColumns(tableName);
  const hasIdCol = dbCols.includes('id');
  let deleteQuery = `DELETE FROM "${tableName}" WHERE (${pk}::text = $1`;
  if (hasIdCol && pk !== 'id') {
    deleteQuery += ` OR id::text = $1`;
  }
  if (tableName === 'action_rules') {
    deleteQuery += ` OR action_id = $1`;
  }
  deleteQuery += `) RETURNING *`;
  return await client.query(deleteQuery, [id]);
}

// DELETE /api/table/:tableName/:id
router.delete('/:tableName/:id', async (req, res) => {
  let { tableName, id } = req.params;
  if (tableName === 'comment') {
    try {
      const checkTbl = await getHelpdeskPool().query('SELECT 1 FROM ticket_comment WHERE comment_id = $1', [id]);
      if (checkTbl.rows.length > 0) {
        tableName = 'ticket_comment';
      }
    } catch (e) { }
  }
  if (tableName === 'cms_tenant_info') {
    return res.status(403).json({ error: 'Access denied: cms_tenant_info is read-only from the CRC app.' });
  }
  const user = getUserFromReq(req);
  const userRole = req.user && req.user.role ? req.user.role : '';
  const isSuperAdmin = userRole.toUpperCase() === 'SUPER ADMIN';

  if (req.query.hard === 'true') {
    if (!isSuperAdmin) {
      return res.status(403).json({ error: 'Access denied: Only Super Admin can perform permanent deletions.' });
    }
    const client = await getPoolForTable(tableName).connect();
    try {
      await client.query('BEGIN');
      const result = await executeCascadeHardDelete(client, tableName, id);
      await client.query('COMMIT');
      if (['action_rules', 'exception_rules', 'column_permissions'].includes(tableName)) {
        clearPermissionCache();
      }
      if (result.rows.length > 0) {
        broadcastSSE('db_change', { action: 'delete', table: tableName, id: id, record: result.rows[0] });
      }
      return res.json({ message: 'Permanently deleted successfully' });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Error in hard delete:', err);
      return res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  }

  const viewName = req.query.view || tableName;
  let isAllowed = await checkPermission('action_rules', `delete_${tableName}`, user, viewName);
  if (!isAllowed) {
    const targetTablesToCheck = ['employee', 'my_company', 'company', 'asset', 'service', 'contact', 'policy_and_program'];
    const checkTable = tableName === 'policy' ? 'policy_and_program' : tableName;
    if (targetTablesToCheck.includes(checkTable)) {
      try {
        const activeRequestsRes = await pool.query(
          `SELECT t.request FROM target_table t
           JOIN request r ON t.request = r.request_id
           WHERE t.table_name = $1 AND $2 = ANY(t.record_ids) AND t.type = 'Delete' AND r.process_status = 8`,
          [tableName, id]
        );
        let foundAuthorizedRequest = false;
        for (const row of activeRequestsRes.rows) {
          const reqId = row.request;
          const reqRes = await pool.query(
            `SELECT requester, sr_creater, policy_lead, sr_owner FROM request WHERE request_id = $1`,
            [reqId]
          );
          if (reqRes.rows.length > 0) {
            const request = reqRes.rows[0];
            const requester = (request.requester || '').toLowerCase();
            const srCreater = (request.sr_creater || '').toLowerCase();
            const policyLead = (request.policy_lead || '').toLowerCase();
            const uId = (user.employee_id || '').toLowerCase();
            const uEmail = (user.email || '').toLowerCase();
            const srOwnerArr = Array.isArray(request.sr_owner)
              ? request.sr_owner.map(s => s.toLowerCase())
              : (request.sr_owner ? [request.sr_owner.toLowerCase()] : []);
            if (requester === uId || requester === uEmail ||
                srCreater === uId || srCreater === uEmail ||
                policyLead === uId || policyLead === uEmail ||
                srOwnerArr.includes(uId) || srOwnerArr.includes(uEmail)) {
              foundAuthorizedRequest = true;
              break;
            }
          }
        }
        if (foundAuthorizedRequest) {
          isAllowed = true;
        }
      } catch (err) {
        console.error('[target_table delete authorization check error]', err);
      }
    }
    if (!isAllowed) {
      return res.status(403).json({ error: 'Access denied: You do not have permission to delete records.' });
    }
  }

  const pk = getPrimaryKey(tableName);
  const dbCols = await getTableColumns(tableName);
  const hasIdCol = dbCols.includes('id');
  const userEmployeeId = req.user && req.user.employee_id ? req.user.employee_id : '';
  // userRole is already defined in the upper scope of this handler

  try {
    if (tableName === 'contract') {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const conRes = await client.query(
          `UPDATE "contract" SET deleted_at = CURRENT_TIMESTAMP WHERE contract_id = $1 AND deleted_at IS NULL RETURNING *`,
          [id]
        );
        if (conRes.rows.length === 0) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'Contract not found or already deleted' });
        }
        const payRes = await client.query(
          `SELECT payment_id FROM "payment" WHERE contract_id = $1 AND deleted_at IS NULL`,
          [id]
        );
        const payIds = payRes.rows.map(r => r.payment_id);
        let deletedPayments = [];
        if (payIds.length > 0) {
          const payUpdateRes = await client.query(
            `UPDATE "payment" SET deleted_at = CURRENT_TIMESTAMP, payment_status = 33 WHERE contract_id = $1 AND deleted_at IS NULL RETURNING *`,
            [id]
          );
          deletedPayments = payUpdateRes.rows;
          await client.query(
            `UPDATE "finance_logs" SET deleted_at = CURRENT_TIMESTAMP WHERE reference_id = ANY($1) AND source = 'Payment' AND deleted_at IS NULL`,
            [payIds]
          );
        }

        // Soft delete associated invoices
        const invRes = await client.query(
          `SELECT invoice_id FROM "invoice" WHERE contract_id = $1 AND deleted_at IS NULL`,
          [id]
        );
        const invIds = invRes.rows.map(r => r.invoice_id);
        let deletedInvoices = [];
        if (invIds.length > 0) {
          const invUpdateRes = await client.query(
            `UPDATE "invoice" SET deleted_at = CURRENT_TIMESTAMP, invoice_status = 39 WHERE contract_id = $1 AND deleted_at IS NULL RETURNING *`,
            [id]
          );
          deletedInvoices = invUpdateRes.rows;
          await client.query(
            `UPDATE "finance_logs" SET deleted_at = CURRENT_TIMESTAMP WHERE reference_id = ANY($1) AND source = 'Invoice' AND deleted_at IS NULL`,
            [invIds]
          );
        }

        await client.query(
          `UPDATE "finance_logs" SET deleted_at = CURRENT_TIMESTAMP WHERE reference_id = $1 AND source = 'Contract' AND deleted_at IS NULL`,
          [id]
        );
        await client.query('COMMIT');
        broadcastSSE('db_change', { action: 'delete', table: 'contract', id: id, record: conRes.rows[0] });
        for (const p of deletedPayments) {
          broadcastSSE('db_change', { action: 'delete', table: 'payment', id: p.payment_id, record: p });
        }
        for (const inv of deletedInvoices) {
          broadcastSSE('db_change', { action: 'delete', table: 'invoice', id: inv.invoice_id, record: inv });
        }
        return res.json({ message: 'Contract, associated payments, and invoices soft deleted successfully' });
      } catch (err) {
        await client.query('ROLLBACK');
        console.error('Error soft deleting contract:', err);
        return res.status(500).json({ error: err.message });
      } finally {
        client.release();
      }
    }

    if (tableName === 'request') {
      const checkRes = await pool.query('SELECT sr_status FROM "request" WHERE request_id = $1 AND deleted_at IS NULL', [id]);
      if (checkRes.rows.length > 0) {
        enrichRecordWithStatusKeys('request', checkRes.rows[0]);
        const srStatus = checkRes.rows[0].sr_status_key || String(checkRes.rows[0].sr_status || '').toLowerCase();
        if (![1, 6].includes(Number(checkRes.rows[0].sr_status)) && srStatus !== 'draft' && srStatus !== 'cancelled') {
          return res.status(400).json({ error: 'Chỉ có thể xóa yêu cầu ở trạng thái Draft hoặc Cancelled.' });
        }
      }
    }
    if (tableName === 'payment') {
      const checkRes = await pool.query('SELECT payment_status FROM "payment" WHERE payment_id = $1 AND deleted_at IS NULL', [id]);
      if (checkRes.rows.length > 0) {
        enrichRecordWithStatusKeys('payment', checkRes.rows[0]);
        const payStatus = checkRes.rows[0].payment_status_key || String(checkRes.rows[0].payment_status || '').toLowerCase();
        if (Number(checkRes.rows[0].payment_status) !== 30 && payStatus !== 'draft') {
          return res.status(400).json({ error: 'Chỉ có thể xóa thanh toán ở trạng thái Draft.' });
        }
      }
    }
    if (tableName === 'assigned_task') {
      const checkRes = await pool.query('SELECT * FROM "assigned_task" WHERE task_id = $1 AND deleted_at IS NULL', [id]);
      if (checkRes.rows.length > 0) {
        const record = checkRes.rows[0];
        const isGlobalAdmin = user.role && user.role.toUpperCase() === 'SUPER ADMIN';
        let isParentRequestOwner = false;
        try {
          const parentReqRes = await pool.query(
            'SELECT requester, sr_creater, policy_lead, sr_owner FROM request WHERE request_id = $1',
            [record.request_id]
          );
          if (parentReqRes.rows.length > 0) {
            const r = parentReqRes.rows[0];
            const uId = String(user.employee_id).toLowerCase();
            const uEmail = String(user.email || '').toLowerCase();
            const owners = Array.isArray(r.sr_owner) ? r.sr_owner.map(x => String(x).toLowerCase()) : (r.sr_owner ? [String(r.sr_owner).toLowerCase()] : []);
            if (
              String(r.requester).toLowerCase() === uId || String(r.requester).toLowerCase() === uEmail ||
              String(r.sr_creater).toLowerCase() === uId || String(r.sr_creater).toLowerCase() === uEmail ||
              String(r.policy_lead).toLowerCase() === uId || String(r.policy_lead).toLowerCase() === uEmail ||
              owners.includes(uId) || owners.includes(uEmail)
            ) {
              isParentRequestOwner = true;
            }
          }
        } catch (e) {
          console.error('[assigned_task delete auth check error]', e);
        }
        if (!isGlobalAdmin && !isParentRequestOwner) {
          return res.status(403).json({ error: 'Access denied: You are not authorized to delete this task.' });
        }
      }
    }

    if (tableName === 'task_subtask') {
      const checkRes = await pool.query('SELECT * FROM "task_subtask" WHERE subtask_id = $1 AND deleted_at IS NULL', [id]);
      if (checkRes.rows.length > 0) {
        const record = checkRes.rows[0];
        const isGlobalAdmin = user.role && user.role.toUpperCase() === 'SUPER ADMIN';
        let isAuthorized = isGlobalAdmin;
        if (!isAuthorized) {
          try {
            const parentTaskRes = await pool.query(
              'SELECT employee_id, request_id FROM assigned_task WHERE task_id = $1',
              [record.task_id]
            );
            if (parentTaskRes.rows.length > 0) {
              const t = parentTaskRes.rows[0];
              const isAssignee = String(t.employee_id).toLowerCase() === String(user.employee_id).toLowerCase();
              let isParentRequestOwner = false;
              const parentReqRes = await pool.query(
                'SELECT requester, sr_creater, policy_lead, sr_owner FROM request WHERE request_id = $1',
                [t.request_id]
              );
              if (parentReqRes.rows.length > 0) {
                const r = parentReqRes.rows[0];
                const uId = String(user.employee_id).toLowerCase();
                const uEmail = String(user.email || '').toLowerCase();
                const owners = Array.isArray(r.sr_owner) ? r.sr_owner.map(x => String(x).toLowerCase()) : (r.sr_owner ? [String(r.sr_owner).toLowerCase()] : []);
                if (
                  String(r.requester).toLowerCase() === uId || String(r.requester).toLowerCase() === uEmail ||
                  String(r.sr_creater).toLowerCase() === uId || String(r.sr_creater).toLowerCase() === uEmail ||
                  String(r.policy_lead).toLowerCase() === uId || String(r.policy_lead).toLowerCase() === uEmail ||
                  owners.includes(uId) || owners.includes(uEmail)
                ) {
                  isParentRequestOwner = true;
                }
              }
              if (isAssignee || isParentRequestOwner) {
                isAuthorized = true;
              }
            }
          } catch (e) {
            console.error('[task_subtask delete auth check error]', e);
          }
        }
        if (!isAuthorized) {
          return res.status(403).json({ error: 'Access denied: You are not authorized to delete this subtask.' });
        }
      }
    }

    const requestChildren = ['payment', 'invoice', 'mtr', 'service', 'asset', 'target_table', 'expense'];
    if (requestChildren.includes(tableName)) {
      let reqCol = dbCols.includes('id__request') ? 'id__request' : (dbCols.includes('id_request') ? 'id_request' : 'request');
      let selectQuery = `SELECT ${reqCol} AS request FROM "${tableName}" WHERE (${pk}::text = $1`;
      if (hasIdCol && pk !== 'id') {
        selectQuery += ` OR id::text = $1`;
      }
      selectQuery += `)`;
      if (dbCols.includes('deleted_at')) {
        selectQuery += ` AND deleted_at IS NULL`;
      }
      const existingRes = await pool.query(selectQuery, [id]);
      if (existingRes.rows.length > 0) {
        const reqId = existingRes.rows[0].request;
        try {
          await validateRequestChildPermissions(tableName, reqId, userEmployeeId, userRole);
        } catch (authErr) {
          return res.status(403).json({ error: authErr.message });
        }
      }
    }
    let query;
    if (dbCols.includes('deleted_at')) {
      let statusColToUpdate = null;
      if (dbCols.includes('sr_status')) statusColToUpdate = 'sr_status';
      else if (dbCols.includes('payment_status')) statusColToUpdate = 'payment_status';
      else if (dbCols.includes('invoice_status')) statusColToUpdate = 'invoice_status';
      else if (dbCols.includes('account_status')) statusColToUpdate = 'account_status';
      else if (dbCols.includes('status')) statusColToUpdate = 'status';
      else if (dbCols.includes('subscription_status')) statusColToUpdate = 'subscription_status';
      else if (dbCols.includes('billing_status')) statusColToUpdate = 'billing_status';

      if (statusColToUpdate) {
        query = `UPDATE "${tableName}" SET deleted_at = CURRENT_TIMESTAMP, "${statusColToUpdate}" = 'Deleted' WHERE (${pk}::text = $1`;
      } else {
        query = `UPDATE "${tableName}" SET deleted_at = CURRENT_TIMESTAMP WHERE (${pk}::text = $1`;
      }
      if (hasIdCol && pk !== 'id') {
        query += ` OR id::text = $1`;
      }
      if (tableName === 'action_rules') {
        query += ` OR action_id = $1`;
      }
      query += `) AND deleted_at IS NULL RETURNING *`;
    } else {
      query = `DELETE FROM "${tableName}" WHERE (${pk}::text = $1`;
      if (hasIdCol && pk !== 'id') {
        query += ` OR id::text = $1`;
      }
      if (tableName === 'action_rules') {
        query += ` OR action_id = $1`;
      }
      query += `) RETURNING *`;
    }
    const result = await getPoolForTable(tableName).query(query, [id]);

    // Update target_table configuration log if this record is deleted under an active request
    if (result.rows.length > 0) {
      try {
        const activeConfigs = await pool.query(
          `SELECT t.target_table_id, t.log FROM target_table t
           JOIN request r ON t.request = r.request_id
           WHERE t.table_name = $1 AND $2 = ANY(t.record_ids) AND t.type = 'Delete' AND r.process_status = 8`,
          [tableName, id]
        );
        for (const row of activeConfigs.rows) {
          let currentLogs = [];
          try {
            currentLogs = typeof row.log === 'string' ? JSON.parse(row.log) : (Array.isArray(row.log) ? row.log : []);
          } catch (e) {
            currentLogs = [];
          }
          // Avoid duplicates
          currentLogs = currentLogs.filter(l => String(l.record_id) !== String(id));
          currentLogs.push({
            record_id: id,
            action: 'Delete',
            user: userEmployeeId,
            timestamp: new Date().toISOString()
          });
          await pool.query(
            `UPDATE target_table SET log = $1 WHERE target_table_id = $2`,
            [JSON.stringify(currentLogs), row.target_table_id]
          );
        }
      } catch (logErr) {
        console.error('[target_table delete logging error]', logErr);
      }
    }
    if (tableName === 'payment' || tableName === 'invoice') {
      const source = tableName.charAt(0).toUpperCase() + tableName.slice(1);
      await getPoolForTable(tableName).query(
        `UPDATE "finance_logs" SET deleted_at = CURRENT_TIMESTAMP WHERE reference_id = $1 AND source = $2 AND deleted_at IS NULL`,
        [id, source]
      );
    }
    if (['action_rules', 'exception_rules', 'column_permissions'].includes(tableName)) {
      clearPermissionCache();
    }
    if (result.rows.length > 0) {
      broadcastSSE('db_change', { action: 'delete', table: tableName, id: id, record: result.rows[0] });
    }
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/table/:tableName/bulk-delete
router.post('/:tableName/bulk-delete', async (req, res) => {
  const { tableName } = req.params;
  if (tableName === 'cms_tenant_info') {
    return res.status(403).json({ error: 'Access denied: cms_tenant_info is read-only from the CRC app.' });
  }
  const user = getUserFromReq(req);
  const viewName = req.query.view || tableName;
  const isAllowed = await checkPermission('action_rules', `delete_${tableName}`, user, viewName);
  if (!isAllowed) {
    return res.status(403).json({ error: 'Access denied: You do not have permission to delete records.' });
  }

  const { ids, pk: customPk } = req.body;
  const pk = customPk || getPrimaryKey(tableName);
  const dbCols = await getTableColumns(tableName);
  if (customPk && !dbCols.includes(customPk)) {
    return res.status(400).json({ error: 'Invalid primary key column name' });
  }
  const hasIdCol = dbCols.includes('id');

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Expected an array of IDs' });
  }

  // Support hard delete in bulk delete
  if (req.query.hard === 'true') {
    const userRole = req.user && req.user.role ? req.user.role : '';
    const isSuperAdmin = userRole.toUpperCase() === 'SUPER ADMIN';
    if (!isSuperAdmin) {
      return res.status(403).json({ error: 'Access denied: Only Super Admin can perform permanent deletions.' });
    }
    const client = await getPoolForTable(tableName).connect();
    try {
      await client.query('BEGIN');
      const deletedRecords = [];
      for (const id of ids) {
        const result = await executeCascadeHardDelete(client, tableName, id);
        if (result.rows.length > 0) {
          deletedRecords.push(result.rows[0]);
        }
      }
      await client.query('COMMIT');
      if (['action_rules', 'exception_rules', 'column_permissions'].includes(tableName)) {
        clearPermissionCache();
      }
      for (const record of deletedRecords) {
        broadcastSSE('db_change', { action: 'delete', table: tableName, id: record[pk] || record.id || ids[0], record });
      }
      return res.json({ message: `Successfully permanently deleted ${ids.length} records from ${tableName}` });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Error in bulk hard delete:', err);
      return res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  }

  try {
    if (tableName === 'request') {
      const checkRes = await pool.query('SELECT request_id, sr_status FROM "request" WHERE request_id = ANY($1) AND deleted_at IS NULL', [ids]);
      const invalidRequests = checkRes.rows.filter(r => {
        enrichRecordWithStatusKeys('request', r);
        const st = r.sr_status_key || String(r.sr_status || '').toLowerCase();
        return ![1, 6].includes(Number(r.sr_status)) && st !== 'draft' && st !== 'cancelled';
      });
      if (invalidRequests.length > 0) {
        return res.status(400).json({
          error: 'Chỉ có thể xóa yêu cầu ở trạng thái Draft hoặc Cancelled.',
          details: invalidRequests.map(r => r.request_id)
        });
      }
    }
    if (tableName === 'payment') {
      const checkRes = await pool.query('SELECT payment_id, payment_status FROM "payment" WHERE payment_id = ANY($1) AND deleted_at IS NULL', [ids]);
      const invalidPayments = checkRes.rows.filter(r => {
        enrichRecordWithStatusKeys('payment', r);
        const st = r.payment_status_key || String(r.payment_status || '').toLowerCase();
        return Number(r.payment_status) !== 30 && st !== 'draft';
      });
      if (invalidPayments.length > 0) {
        return res.status(400).json({
          error: 'Chỉ có thể xóa thanh toán ở trạng thái Draft.',
          details: invalidPayments.map(r => r.payment_id)
        });
      }
    }
    let query;
    if (dbCols.includes('deleted_at')) {
      let statusColToUpdate = null;
      if (dbCols.includes('sr_status')) statusColToUpdate = 'sr_status';
      else if (dbCols.includes('payment_status')) statusColToUpdate = 'payment_status';
      else if (dbCols.includes('invoice_status')) statusColToUpdate = 'invoice_status';
      else if (dbCols.includes('account_status')) statusColToUpdate = 'account_status';
      else if (dbCols.includes('status')) statusColToUpdate = 'status';
      else if (dbCols.includes('subscription_status')) statusColToUpdate = 'subscription_status';
      else if (dbCols.includes('billing_status')) statusColToUpdate = 'billing_status';

      if (statusColToUpdate) {
        query = `UPDATE "${tableName}" SET deleted_at = CURRENT_TIMESTAMP, "${statusColToUpdate}" = 'Deleted' WHERE (${pk} = ANY($1)`;
      } else {
        query = `UPDATE "${tableName}" SET deleted_at = CURRENT_TIMESTAMP WHERE (${pk} = ANY($1)`;
      }
      if (hasIdCol && pk !== 'id') {
        query += ` OR id::text = ANY($1::text[])`;
      }
      query += `) AND deleted_at IS NULL`;
    } else {
      query = `DELETE FROM "${tableName}" WHERE ${pk} = ANY($1)`;
      if (hasIdCol && pk !== 'id') {
        query += ` OR id::text = ANY($1::text[])`;
      }
    }
    await getPoolForTable(tableName).query(query, [ids]);
    if (['action_rules', 'exception_rules', 'column_permissions'].includes(tableName)) {
      clearPermissionCache();
    }
    res.json({ message: `Successfully deleted ${ids.length} records from ${tableName}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function validateRequestTypeRestrictions(requesterEmail, requestType, client = pool) {
  return; // Bypass validation to make REQUESTER, MY COMPANY, and PROCESS TYPE independent
  if (!requestType) return;
  const policyRes = await client.query(
    `SELECT company_id, department_id, policy_name 
     FROM policy_and_program 
     WHERE policy_id::text = $1`,
    [requestType]
  );
  if (policyRes.rows.length === 0) return;
  const policy = policyRes.rows[0];
  const policyComp = policy.company_id;
  const policyDept = policy.department_id;
  if (!policyComp && !policyDept) return;
  const empRes = await client.query(
    `SELECT company_id, department_id, employee_id 
     FROM employee 
     WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) 
        OR LOWER(TRIM(employee_id)) = LOWER(TRIM($1)) 
        OR LOWER(TRIM(username)) = LOWER(TRIM($1))`,
    [requesterEmail]
  );
  if (empRes.rows.length === 0) {
    throw new Error(`Không tìm thấy thông tin nhân viên: ${requesterEmail}`);
  }
  const emp = empRes.rows[0];
  if (policyComp && String(policyComp).trim()) {
    if (!emp.company_id || String(emp.company_id).trim() !== String(policyComp).trim()) {
      throw new Error(`Nhân viên không thuộc công ty được cấu hình cho quy trình "${policy.policy_name}"`);
    }
  }
  if (policyDept && String(policyDept).trim()) {
    if (!emp.department_id || String(emp.department_id).trim() !== String(policyDept).trim()) {
      throw new Error(`Nhân viên không thuộc phòng ban được cấu hình cho quy trình "${policy.policy_name}"`);
    }
  }
}

async function validateRequestChildPermissions(tableName, requestId, userEmployeeId, userRole, client = pool) {
  const requestChildren = ['payment', 'invoice', 'mtr', 'service', 'asset', 'target_table'];
  if (!requestChildren.includes(tableName)) return;

  if (userRole && userRole.toUpperCase() === 'SUPER ADMIN') return;

  if (!requestId) {
    throw new Error('Yêu cầu ID Request để thực hiện thao tác trên bảng con.');
  }

  const res = await client.query(
    `SELECT sr_status, process_status, sr_creater, requester, sr_owner, policy_lead FROM request WHERE request_id = $1`,
    [requestId]
  );
  if (res.rows.length === 0) {
    throw new Error('Không tìm thấy Request tương ứng.');
  }

  const req = res.rows[0];
  enrichRecordWithStatusKeys('request', req);
  const srStatus = req.sr_status_key || String(req.sr_status || '').toLowerCase();
  const processStatus = req.process_status_key || String(req.process_status || '').toLowerCase();
  const email = (userEmployeeId || '').toLowerCase();

  const srOwnerArr = Array.isArray(req.sr_owner)
    ? req.sr_owner.map(s => s.toLowerCase())
    : (req.sr_owner ? [req.sr_owner.toLowerCase()] : []);
  const policyLead = (req.policy_lead || '').toLowerCase();
  const creator = (req.sr_creater || '').toLowerCase();
  const requester = (req.requester || '').toLowerCase();

  // For target_table: Allowed by Creator / Requester or SR Owner / Policy Lead at any stage
  if (tableName === 'target_table') {
    const isAuthorized = (email === creator || email === requester || srOwnerArr.includes(email) || email === policyLead);
    if (!isAuthorized) {
      throw new Error('Chỉ Người tạo (Requester), SR Owner hoặc Policy Lead mới được phép thao tác cấu hình Target Table.');
    }
    return;
  }

  const isDraftOrRejected = [1, 4].includes(Number(req.sr_status)) || srStatus === 'draft' || srStatus === 'rejected';
  const isProcessingOrCompleted = [8, 9].includes(Number(req.process_status)) || processStatus === 'processing' || processStatus === 'completed';

  const isDraftOwner = isDraftOrRejected && (email === creator || email === requester);
  const isProcessHandler = isProcessingOrCompleted && (srOwnerArr.includes(email) || email === policyLead);

  if (!isDraftOwner && !isProcessHandler) {
    throw new Error('Bảng con chỉ cho phép thao tác khi trạng thái Request là Draft/Rejected (bởi Người tạo) hoặc Processing/Completed (bởi Người xử lý/Policy Lead).');
  }
}

// POST /api/table/:tableName/:id/restore
router.post('/:tableName/:id/restore', async (req, res) => {
  const { tableName, id } = req.params;
  const user = getUserFromReq(req);
  if (!user.role || user.role.toUpperCase() !== 'SUPER ADMIN') {
    return res.status(403).json({ error: 'Access denied: Only Super Admin can restore records.' });
  }

  const pk = getPrimaryKey(tableName);
  const dbCols = await getTableColumns(tableName);
  const hasIdCol = dbCols.includes('id');

  if (!dbCols.includes('deleted_at')) {
    return res.status(400).json({ error: 'This table does not support soft-delete/restore.' });
  }

  try {
    let query;
    let statusColToUpdate = null;
    let restoreStatusVal = 'Draft';

    if (dbCols.includes('sr_status')) { statusColToUpdate = 'sr_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'sr_status', 'Draft'); }
    else if (dbCols.includes('payment_status')) { statusColToUpdate = 'payment_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'payment_status', 'Draft'); }
    else if (dbCols.includes('invoice_status')) { statusColToUpdate = 'invoice_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'invoice_status', 'Draft'); }
    else if (dbCols.includes('account_status')) { statusColToUpdate = 'account_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'account_status', 'Active'); }
    else if (dbCols.includes('status')) {
      statusColToUpdate = 'status';
      restoreStatusVal = getRestoreStatusVal(tableName, 'status', 'Active');
    }
    else if (dbCols.includes('subscription_status')) { statusColToUpdate = 'subscription_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'subscription_status', 'Active'); }
    else if (dbCols.includes('billing_status')) { statusColToUpdate = 'billing_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'billing_status', 'Active'); }

    if (statusColToUpdate) {
      query = `UPDATE "${tableName}" SET deleted_at = NULL, "${statusColToUpdate}" = '${restoreStatusVal}' WHERE (${pk}::text = $1`;
    } else {
      query = `UPDATE "${tableName}" SET deleted_at = NULL WHERE (${pk}::text = $1`;
    }
    if (hasIdCol && pk !== 'id') {
      query += ` OR id::text = $1`;
    }
    if (tableName === 'action_rules') {
      query += ` OR action_id = $1`;
    }
    query += `) AND deleted_at IS NOT NULL RETURNING *`;
    const result = await pool.query(query, [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Record not found or already active' });

    broadcastSSE('db_change', { action: 'insert', table: tableName, id: id, record: result.rows[0] });
    res.json({ message: 'Restored successfully', record: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/table/:tableName/bulk-restore
router.post('/:tableName/bulk-restore', async (req, res) => {
  const { tableName } = req.params;
  const user = getUserFromReq(req);
  if (!user.role || user.role.toUpperCase() !== 'SUPER ADMIN') {
    return res.status(403).json({ error: 'Access denied: Only Super Admin can restore records.' });
  }

  const { ids, pk: customPk } = req.body;
  const pk = customPk || getPrimaryKey(tableName);
  const dbCols = await getTableColumns(tableName);
  if (customPk && !dbCols.includes(customPk)) {
    return res.status(400).json({ error: 'Invalid primary key column name' });
  }
  const hasIdCol = dbCols.includes('id');

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Expected an array of IDs' });
  }

  if (!dbCols.includes('deleted_at')) {
    return res.status(400).json({ error: 'This table does not support soft-delete/restore.' });
  }

  try {
    let query;
    let statusColToUpdate = null;
    let restoreStatusVal = 'Draft';

    if (dbCols.includes('sr_status')) { statusColToUpdate = 'sr_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'sr_status', 'Draft'); }
    else if (dbCols.includes('payment_status')) { statusColToUpdate = 'payment_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'payment_status', 'Draft'); }
    else if (dbCols.includes('invoice_status')) { statusColToUpdate = 'invoice_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'invoice_status', 'Draft'); }
    else if (dbCols.includes('account_status')) { statusColToUpdate = 'account_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'account_status', 'Active'); }
    else if (dbCols.includes('status')) {
      statusColToUpdate = 'status';
      restoreStatusVal = getRestoreStatusVal(tableName, 'status', 'Active');
    }
    else if (dbCols.includes('subscription_status')) { statusColToUpdate = 'subscription_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'subscription_status', 'Active'); }
    else if (dbCols.includes('billing_status')) { statusColToUpdate = 'billing_status'; restoreStatusVal = getRestoreStatusVal(tableName, 'billing_status', 'Active'); }

    if (statusColToUpdate) {
      query = `UPDATE "${tableName}" SET deleted_at = NULL, "${statusColToUpdate}" = '${restoreStatusVal}' WHERE (${pk} = ANY($1)`;
    } else {
      query = `UPDATE "${tableName}" SET deleted_at = NULL WHERE (${pk} = ANY($1)`;
    }
    if (hasIdCol && pk !== 'id') {
      query += ` OR id::text = ANY($1::text[])`;
    }
    query += `) AND deleted_at IS NOT NULL RETURNING *`;
    const result = await pool.query(query, [ids]);

    // Broadcast for each restored record
    result.rows.forEach(row => {
      const idVal = row[pk] || row.id;
      broadcastSSE('db_change', { action: 'insert', table: tableName, id: idVal, record: row });
    });

    res.json({ message: `Successfully restored ${result.rows.length} records from ${tableName}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function maskTicketComments(rows) {
  if (!rows || rows.length === 0) return rows;
  const ticketIds = [...new Set(rows.map(r => r.ticket).filter(Boolean))];
  if (ticketIds.length === 0) return rows;
  try {
    const hPool = getHelpdeskPool();
    const ticketRes = await hPool.query(
      'SELECT ticket_id, requester, sr_creater FROM ticket WHERE ticket_id = ANY($1)',
      [ticketIds]
    );
    const ticketMap = {};
    ticketRes.rows.forEach(t => {
      ticketMap[t.ticket_id] = {
        requester: (t.requester || '').toLowerCase(),
        sr_creater: (t.sr_creater || '').toLowerCase()
      };
    });
    rows.forEach(r => {
      const isFromHelpdesk = r.logs && r.logs.origin === 'helpdesk';
      const tInfo = ticketMap[r.ticket];
      const author = (r.created_by || r.comment_by || '').toLowerCase();
      const shouldMask = isFromHelpdesk || (tInfo && author !== tInfo.requester && author !== tInfo.sr_creater && author !== 'it support');
      if (shouldMask) {
        if (r.comment_by) r.comment_by = 'IT support';
        if (r.created_by) r.created_by = 'IT support';
        if (r.updated_by) r.updated_by = 'IT support';
      }
    });
  } catch (e) {
    console.error('Error masking ticket comments:', e);
  }
  return rows;
}

router.post('/api/debug-log', (req, res) => {
  console.log('[BROWSER-DEBUG]', req.body);
  res.sendStatus(200);
});

router.autoResolveFinanceLogsForSource = autoResolveFinanceLogsForSource;
router.syncFinanceLogsForSource = syncFinanceLogsForSource;
router.cleanEmptyStringsForTable = cleanEmptyStringsForTable;
router.convertStatusFieldsToIds = convertStatusFieldsToIds;

module.exports = router;

async function syncUploadedFiles(dbClient, tableName, recordId, columnName, procedureFileStr, uploadedBy) {
  let urls = [];
  try {
    if (procedureFileStr) {
      if (String(procedureFileStr).startsWith('[')) {
        urls = JSON.parse(procedureFileStr);
      } else {
        urls = String(procedureFileStr).split(',').map(s => s.trim()).filter(Boolean);
      }
    }
  } catch (e) {
    if (procedureFileStr) urls = [procedureFileStr];
  }

  // 1. Get current files in uploaded_files for this record
  const currentRes = await dbClient.query(
    `SELECT id, file_path FROM "uploaded_files" 
     WHERE table_name = $1 AND record_id = $2 AND column_name = $3 AND deleted_at IS NULL`,
    [tableName, recordId, columnName]
  );
  const currentFiles = currentRes.rows;

  // 2. Identify files to delete (present in DB but not in incoming urls)
  const filesToDelete = currentFiles.filter(f => !urls.includes(f.file_path));
  if (filesToDelete.length > 0) {
    const deleteIds = filesToDelete.map(f => f.id);
    await dbClient.query(
      `UPDATE "uploaded_files" SET deleted_at = NOW() WHERE id = ANY($1::uuid[])`,
      [deleteIds]
    );
  }

  // Helper mapping extension to mime-type
  const extToMime = {
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'svg': 'image/svg+xml',
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls': 'application/vnd.ms-excel',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'txt': 'text/plain',
    'zip': 'application/zip'
  };

  // 3. Insert new files (present in incoming urls but not in DB)
  const existingPaths = currentFiles.map(f => f.file_path);
  for (const url of urls) {
    if (!existingPaths.includes(url)) {
      const filename = url.split('/').pop();
      const ext = filename.split('.').pop().toLowerCase();
      const mimeType = extToMime[ext] || 'application/octet-stream';
      await dbClient.query(
        `INSERT INTO "uploaded_files" (id, table_name, record_id, column_name, file_name, mime_type, file_path, uploaded_by)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7)`,
        [tableName, recordId, columnName, filename, mimeType, url, uploadedBy]
      );
    }
  }
}
