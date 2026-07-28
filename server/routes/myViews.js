const express = require('express');
const router = express.Router();
const pool = require('../db');
const RequestModel = require('../models/requestModel');

router.get('/request-activity-log', async (req, res) => {
  const user = req.user;
  if (!user || !user.employee_id) return res.status(401).json({ error: 'Unauthorized' });

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const offset = (page - 1) * limit;
  const search = req.query.search || '';

  // Dropdown filters
  const tableFilter = req.query.table_name;
  const monthFilter = req.query.month;
  const yearFilter = req.query.year;

  const ALLOWED_TABLES = ['employee', 'payment', 'expense', 'request', 'service', 'asset', 'mtr', 'account'];

  try {
    let query = `
      SELECT al.*, e.full_name as changer_name, e.employee_id
      FROM audit_logs al
      LEFT JOIN employee e ON al.changed_by = e.employee_id OR al.changed_by = e.email
      WHERE 1=1
    `;
    let values = [];
    let valIdx = 1;

    // Filter tables to prevent sql injection
    if (tableFilter) {
      if (!ALLOWED_TABLES.includes(tableFilter.toLowerCase())) {
        return res.status(400).json({ error: 'Invalid table filter' });
      }
      query += ` AND al.table_name = $${valIdx++}`;
      values.push(tableFilter);
    }

    if (monthFilter) {
      query += ` AND EXTRACT(MONTH FROM al.changed_at) = $${valIdx++}`;
      values.push(parseInt(monthFilter));
    }

    if (yearFilter) {
      query += ` AND EXTRACT(YEAR FROM al.changed_at) = $${valIdx++}`;
      values.push(parseInt(yearFilter));
    }

    if (search) {
      query += ` AND (
        al.record_id ILIKE $${valIdx} 
        OR al.action ILIKE $${valIdx} 
        OR e.full_name ILIKE $${valIdx}
      )`;
      values.push(`%${search}%`);
      valIdx++;
    }

    // Row-level visibility for non-admin users
    const isSuperAdmin = user.role && (
      user.role.toUpperCase() === 'SUPER ADMIN' ||
      user.role.toUpperCase() === 'HR' ||
      user.role.toUpperCase() === 'ADMINISTRATOR' ||
      user.role.toUpperCase() === 'ADMIN'
    );

    if (!isSuperAdmin) {
      // Non-admins can only see logs of requests they own, created, or are tier approvers of
      query += ` AND (
        al.table_name = 'request' AND al.record_id IN (
          SELECT request_id FROM request 
          WHERE requester = $${valIdx} 
             OR sr_creater = $${valIdx} 
             OR $${valIdx} = ANY(sr_owner) 
             OR policy_lead = $${valIdx} 
             OR tier_1_approval = $${valIdx} 
             OR tier_2_approval = $${valIdx} 
             OR tier_3_approval = $${valIdx}
        )
      )`;
      values.push(user.employee_id);
      valIdx++;
    }

    // Pagination
    query += ` ORDER BY al.changed_at DESC LIMIT $${valIdx++} OFFSET $${valIdx++}`;
    values.push(limit, offset);

    const result = await pool.query(query, values);

    // Get count for pagination
    let countQuery = `
      SELECT COUNT(*) 
      FROM audit_logs al
      LEFT JOIN employee e ON al.changed_by = e.employee_id OR al.changed_by = e.email
      WHERE 1=1
    `;
    let countValues = [];
    let countValIdx = 1;

    if (tableFilter) {
      countQuery += ` AND al.table_name = $${countValIdx++}`;
      countValues.push(tableFilter);
    }
    if (monthFilter) {
      countQuery += ` AND EXTRACT(MONTH FROM al.changed_at) = $${countValIdx++}`;
      countValues.push(parseInt(monthFilter));
    }
    if (yearFilter) {
      countQuery += ` AND EXTRACT(YEAR FROM al.changed_at) = $${countValIdx++}`;
      countValues.push(parseInt(yearFilter));
    }
    if (search) {
      countQuery += ` AND (
        al.record_id ILIKE $${countValIdx} 
        OR al.action ILIKE $countValIdx 
        OR e.full_name ILIKE $${countValIdx}
      )`;
      countValues.push(`%${search}%`);
      countValIdx++;
    }
    if (!isSuperAdmin) {
      countQuery += ` AND (
        al.table_name = 'request' AND al.record_id IN (
          SELECT request_id FROM request 
          WHERE requester = $${countValIdx} 
             OR sr_creater = $${countValIdx} 
             OR $${countValIdx} = ANY(sr_owner) 
             OR policy_lead = $${countValIdx} 
             OR tier_1_approval = $${countValIdx} 
             OR tier_2_approval = $${countValIdx} 
             OR tier_3_approval = $${countValIdx}
        )
      )`;
      countValues.push(user.employee_id);
      countValIdx++;
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    console.error('Error fetching request activity log:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/my-views/summary-metrics
router.get('/summary-metrics', async (req, res) => {
  const user = req.user;
  if (!user || !user.employee_id) return res.status(401).json({ error: 'Unauthorized' });

  const employeeId = user.employee_id;
  try {
    // 1. My Request count
    const reqRes = await pool.query(
      `SELECT COUNT(*) FROM request WHERE (sr_creater = $1 OR requester = $1) AND deleted_at IS NULL`,
      [employeeId]
    );

    // 2. My Approval count (pending level matching user)
    const appRes = await pool.query(
      `SELECT COUNT(*) FROM request 
       WHERE sr_status != 'Draft' AND deleted_at IS NULL
         AND (
           (tier_1_approval = $1 AND tier_1_status = 'Pending Approval')
           OR (tier_2_approval = $1 AND tier_2_status = 'Pending Approval' AND COALESCE(LOWER(tier_1_status), '') != 'rejected')
           OR (tier_3_approval = $1 AND tier_3_status = 'Pending Approval' AND COALESCE(LOWER(tier_1_status), '') != 'rejected' AND COALESCE(LOWER(tier_2_status), '') != 'rejected')
         )`,
      [employeeId]
    );

    // 3. My Task count
    const taskRes = await pool.query(
      `SELECT COUNT(*) FROM request WHERE $1 = ANY(sr_owner) AND deleted_at IS NULL`,
      [employeeId]
    );

    res.json({
      myRequestCount: parseInt(reqRes.rows[0].count, 10),
      myApprovalCount: parseInt(appRes.rows[0].count, 10),
      myTaskCount: parseInt(taskRes.rows[0].count, 10)
    });
  } catch (err) {
    console.error('Error fetching summary metrics:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/my-views/:viewType
 * viewType: 'my-request' | 'my-approval' | 'my-task' | 'my-team'
 * Returns all matching requests for the logged-in user
 */
router.get('/:viewType', async (req, res) => {
  const { viewType } = req.params;
  const user = req.user;
  if (!user || !user.employee_id) return res.status(401).json({ error: 'Unauthorized' });

  const employeeId = user.employee_id;
  const isSuperAdmin = user.role && user.role.toUpperCase() === 'SUPER ADMIN';

  try {
    let query = '';
    let values = [];

    if (viewType === 'my-request') {
      // Requests where user is sr_creater or requester
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name 
        FROM request r
        LEFT JOIN employee e ON r.requester = e.employee_id
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        WHERE (r.sr_creater = $1 OR r.requester = $1)
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST
        LIMIT 1000
      `;
      values = [employeeId];
    } else if (viewType === 'my-approval') {
      // Requests where user is one of the tier approvers
      // Exclude requests where a preceding tier has already rejected
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name 
        FROM request r
        LEFT JOIN employee e ON r.requester = e.employee_id
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        WHERE r.sr_status != 'Draft'
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
          AND (
            r.tier_1_approval = $1
            OR (r.tier_2_approval = $1 AND COALESCE(LOWER(r.tier_1_status), '') != 'rejected')
            OR (r.tier_3_approval = $1 AND COALESCE(LOWER(r.tier_1_status), '') != 'rejected' AND COALESCE(LOWER(r.tier_2_status), '') != 'rejected')
          )
        ORDER BY r.created_date DESC NULLS LAST
        LIMIT 1000
      `;
      values = [employeeId];
    } else if (viewType === 'my-task') {
      // Requests where user is sr_owner
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name 
        FROM request r
        LEFT JOIN employee e ON r.requester = e.employee_id
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        WHERE $1 = ANY(r.sr_owner)
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST
        LIMIT 1000
      `;
      values = [employeeId];
    } else if (viewType === 'my-team') {
      // Requests where user is policy_lead OR the manager of the sr_owner
      // AND sr_status = 'Approved'
      query = `
        SELECT DISTINCT ON (r.created_date, r.request_id) r.*, mc.company_shortname as company_id, p.policy_name, emp.full_name as sr_owner_fullname, emp.direct_manager
        FROM request r
        LEFT JOIN employee e ON r.requester = e.employee_id
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        LEFT JOIN employee emp ON emp.employee_id = ANY(r.sr_owner)
        WHERE (r.policy_lead = $1 OR emp.direct_manager = $1)
          AND (r.tier_1_approval IS NULL OR r.tier_1_approval = '' OR r.tier_1_status IN ('Approved', 'approved'))
          AND (r.tier_2_approval IS NULL OR r.tier_2_approval = '' OR r.tier_2_status IN ('Approved', 'approved'))
          AND (r.tier_3_approval IS NULL OR r.tier_3_approval = '' OR r.tier_3_status IN ('Approved', 'approved'))
          AND r.sr_status NOT IN ('Draft', 'Rejected', 'Cancelled')
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST, r.request_id
        LIMIT 1000
      `;
      values = [employeeId];
    } else {
      return res.status(400).json({ error: 'Invalid view type' });
    }

    const search = req.query.search;
    if (search) {
      query = `
        SELECT * FROM (
          ${query}
        ) as search_wrapper
        WHERE (
          request_id ILIKE $2 OR
          description ILIKE $2 OR
          policy_name ILIKE $2 OR
          requester ILIKE $2 OR
          EXISTS (SELECT 1 FROM UNNEST(COALESCE(sr_owner, ARRAY[]::text[])) x WHERE x ILIKE $2)
        )
      `;
      values.push(`%${search}%`);
    }

    const result = await pool.query(query, values);
    let data = result.rows;

    data.forEach(r => RequestModel.enrichRequest(r));

    res.json({ data });
  } catch (err) {
    console.error('Error in my-views:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
