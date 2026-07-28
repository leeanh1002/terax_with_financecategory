const express = require('express');
const router = express.Router();
const pool = require('../db');
const RequestModel = require('../models/requestModel');

router.get('/request-activity-log', async (req, res) => {
  const user = req.user;
  if (!user || !user.email) return res.status(401).json({ error: 'Unauthorized' });

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const offset = (page - 1) * limit;
  const search = req.query.search || '';

  // Dropdown filters
  const tableFilter = req.query.table_name;
  const monthFilter = req.query.month;
  const yearFilter = req.query.year;

  const ALLOWED_TABLES = ['employee', 'payment', 'expense', 'request', 'service', 'asset', 'mtr', 'account'];
  const allowedLogsTables = ALLOWED_TABLES.map(t => `'${t}'`).join(',');

  try {
    let whereConditions = [`a.table_name IN (${allowedLogsTables})`];
    let values = [];
    let paramIdx = 1;

    // Search condition
    if (search) {
      whereConditions.push(`(
        a.record_id ILIKE $${paramIdx} OR 
        a.changed_by ILIKE $${paramIdx} OR
        a.action ILIKE $${paramIdx} OR
        COALESCE(r.description, p.counter_party, ex.description) ILIKE $${paramIdx}
      )`);
      values.push(`%${search}%`);
      paramIdx++;
    }

    // Table filter
    if (tableFilter) {
      const tables = tableFilter.split(',').map(t => t.trim());
      if (tables.length > 0) {
        const placeHolders = tables.map((_, i) => `$${paramIdx + i}`).join(',');
        whereConditions.push(`a.table_name IN (${placeHolders})`);
        values.push(...tables);
        paramIdx += tables.length;
      }
    }

    // Month filter
    if (monthFilter) {
      const months = monthFilter.split(',').map(m => m.trim().padStart(2, '0'));
      if (months.length > 0) {
        const placeHolders = months.map((_, i) => `$${paramIdx + i}`).join(',');
        whereConditions.push(`to_char(a.created_at, 'MM') IN (${placeHolders})`);
        values.push(...months);
        paramIdx += months.length;
      }
    }

    // Year filter
    if (yearFilter) {
      const years = yearFilter.split(',').map(y => y.trim());
      if (years.length > 0) {
        const placeHolders = years.map((_, i) => `$${paramIdx + i}`).join(',');
        whereConditions.push(`to_char(a.created_at, 'YYYY') IN (${placeHolders})`);
        values.push(...years);
        paramIdx += years.length;
      }
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Total records count query
    const totalQuery = `
      SELECT COUNT(*)
      FROM audit_logs a
      LEFT JOIN request r ON a.table_name = 'request' AND a.record_id = r.request_id
      LEFT JOIN payment p ON a.table_name = 'payment' AND a.record_id = p.payment_id
      LEFT JOIN expense ex ON a.table_name = 'expense' AND a.record_id = ex.expense_id
      ${whereClause}
    `;
    const countRes = await pool.query(totalQuery, values);
    const total = parseInt(countRes.rows[0].count);

    // Data query
    const dataQuery = `
      SELECT 
        a.id,
        a.table_name,
        a.record_id AS request_id,
        COALESCE(
          r.description,
          p.counter_party,
          ex.description,
          a.table_name || ' #' || a.record_id
        ) AS description,
        a.changed_by AS username,
        a.action,
        to_char(a.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS timestamp,
        a.changes,
        a.created_at AS log_time
      FROM audit_logs a
      LEFT JOIN request r ON a.table_name = 'request' AND a.record_id = r.request_id
      LEFT JOIN payment p ON a.table_name = 'payment' AND a.record_id = p.payment_id
      LEFT JOIN expense ex ON a.table_name = 'expense' AND a.record_id = ex.expense_id
      ${whereClause}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT $${paramIdx} OFFSET $${paramIdx + 1}
    `;
    const result = await pool.query(dataQuery, [...values, limit, offset]);

    // Faceted summary logic
    let faceted_summary = {};
    if (page === 1) {
      // Get table counts
      const tableRes = await pool.query(
        `SELECT table_name, COUNT(*)::int FROM audit_logs WHERE table_name IN (${allowedLogsTables}) GROUP BY table_name`
      );
      const table_name = {};
      tableRes.rows.forEach(r => { table_name[r.table_name] = r.count; });
      faceted_summary.table_name = table_name;

      // Get month counts
      const monthRes = await pool.query(
        `SELECT to_char(created_at, 'MM') AS m, COUNT(*)::int FROM audit_logs WHERE table_name IN (${allowedLogsTables}) GROUP BY to_char(created_at, 'MM')`
      );
      const month = {};
      monthRes.rows.forEach(r => { month[r.m] = r.count; });
      faceted_summary.month = month;

      // Get year counts
      const yearRes = await pool.query(
        `SELECT to_char(created_at, 'YYYY') AS y, COUNT(*)::int FROM audit_logs WHERE table_name IN (${allowedLogsTables}) GROUP BY to_char(created_at, 'YYYY')`
      );
      const year = {};
      yearRes.rows.forEach(r => { year[r.y] = r.count; });
      faceted_summary.year = year;
    }

    res.json({
      data: result.rows,
      meta: {
        total,
        page,
        limit,
        faceted_summary
      }
    });
  } catch (err) {
    console.error('Error in request-activity-log:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/request-activity-log/:id', async (req, res) => {
  const { id } = req.params;
  const user = req.user;
  if (!user || !user.email) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const logRes = await pool.query(
      `SELECT 
        a.id,
        a.table_name,
        a.record_id AS request_id,
        COALESCE(
          r.description,
          p.counter_party,
          ex.description,
          a.table_name || ' #' || a.record_id
        ) AS description,
        a.changed_by AS username,
        a.action,
        to_char(a.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS timestamp,
        a.changes,
        a.created_at AS log_time
      FROM audit_logs a
      LEFT JOIN request r ON a.table_name = 'request' AND a.record_id = r.request_id
      LEFT JOIN payment p ON a.table_name = 'payment' AND a.record_id = p.payment_id
      LEFT JOIN expense ex ON a.table_name = 'expense' AND a.record_id = ex.expense_id
      WHERE a.id = $1`,
      [id]
    );

    if (logRes.rows.length === 0) {
      return res.status(404).json({ error: 'Log entry not found' });
    }

    res.json(logRes.rows[0]);
  } catch (err) {
    console.error('Error fetching single log entry:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/my-views/:viewType
 * viewType: 'my-request' | 'my-approval' | 'my-task'
 * Returns all matching requests for the logged-in user
 */
router.get('/:viewType', async (req, res) => {
  try {
    const viewType = req.params.viewType; // e.g. "my-request", "my-approval", "my-task", "my-team"
    const user = req.user;

    let empId = user.employee_id;
    if (!empId && (user.email || user.username)) {
      const resDb = await pool.query('SELECT employee_id FROM employee WHERE email = $1 OR username = $2', [user.email, user.username]);
      if (resDb.rows.length > 0) {
        empId = resDb.rows[0].employee_id;
      }
    }
    
    console.log(`[myViews] viewType=${viewType}, user=${JSON.stringify(user)}, resolved empId=${empId}`);

    if (!empId) {
      console.log(`[myViews] No empId found. Returning empty array.`);
      return res.json({ data: [] });
    }

    let query = '';
    let values = [];
    const isSuperAdmin = user.role && user.role.toUpperCase() === 'SUPER ADMIN';

    if (viewType === 'my-request') {
      // Requests where user is sr_creater or requester
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name,
          e.full_name as requester, e2.full_name as sr_creater, e3.full_name as tier_1_approval, e4.full_name as tier_2_approval, e5.full_name as tier_3_approval, e6.full_name as policy_lead,
          (
            SELECT array_agg(e7.full_name) 
            FROM unnest(r.sr_owner) AS owner_id 
            LEFT JOIN employee e7 ON e7.employee_id = owner_id
          ) as sr_owner
        FROM request r
        LEFT JOIN employee e ON r.requester = e.employee_id
        LEFT JOIN employee e2 ON r.sr_creater = e2.employee_id
        LEFT JOIN employee e3 ON r.tier_1_approval = e3.employee_id
        LEFT JOIN employee e4 ON r.tier_2_approval = e4.employee_id
        LEFT JOIN employee e5 ON r.tier_3_approval = e5.employee_id
        LEFT JOIN employee e6 ON r.policy_lead = e6.employee_id
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        WHERE (LOWER(r.sr_creater) = LOWER($1) OR LOWER(r.requester) = LOWER($1))
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST
        LIMIT 1000
      `;
      values = [empId];
    } else if (viewType === 'my-approval') {
      // Requests where user is one of the tier approvers
      // Exclude requests where a preceding tier has already rejected
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name,
          e.full_name as requester, e2.full_name as sr_creater, e3.full_name as tier_1_approval, e4.full_name as tier_2_approval, e5.full_name as tier_3_approval, e6.full_name as policy_lead,
          (
            SELECT array_agg(e7.full_name) 
            FROM unnest(r.sr_owner) AS owner_id 
            LEFT JOIN employee e7 ON e7.employee_id = owner_id
          ) as sr_owner
        FROM request r
        LEFT JOIN employee e ON r.requester = e.employee_id
        LEFT JOIN employee e2 ON r.sr_creater = e2.employee_id
        LEFT JOIN employee e3 ON r.tier_1_approval = e3.employee_id
        LEFT JOIN employee e4 ON r.tier_2_approval = e4.employee_id
        LEFT JOIN employee e5 ON r.tier_3_approval = e5.employee_id
        LEFT JOIN employee e6 ON r.policy_lead = e6.employee_id
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        WHERE r.sr_status IN ('Processing', 'Pending Approval')
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
          AND (
            LOWER(r.tier_1_approval) = LOWER($1)
            OR (LOWER(r.tier_2_approval) = LOWER($1) AND COALESCE(LOWER(r.tier_1_status), '') != 'rejected')
            OR (LOWER(r.tier_3_approval) = LOWER($1) AND COALESCE(LOWER(r.tier_1_status), '') != 'rejected' AND COALESCE(LOWER(r.tier_2_status), '') != 'rejected')
          )
        ORDER BY r.created_date DESC NULLS LAST
        LIMIT 1000
      `;
      values = [empId];
    } else if (viewType === 'my-task') {
      // Requests where user is sr_owner
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name,
          e.full_name as requester, e2.full_name as sr_creater, e3.full_name as tier_1_approval, e4.full_name as tier_2_approval, e5.full_name as tier_3_approval, e6.full_name as policy_lead,
          (
            SELECT array_agg(e7.full_name) 
            FROM unnest(r.sr_owner) AS owner_id 
            LEFT JOIN employee e7 ON e7.employee_id = owner_id
          ) as sr_owner
        FROM request r
        LEFT JOIN employee e ON r.requester = e.employee_id
        LEFT JOIN employee e2 ON r.sr_creater = e2.employee_id
        LEFT JOIN employee e3 ON r.tier_1_approval = e3.employee_id
        LEFT JOIN employee e4 ON r.tier_2_approval = e4.employee_id
        LEFT JOIN employee e5 ON r.tier_3_approval = e5.employee_id
        LEFT JOIN employee e6 ON r.policy_lead = e6.employee_id
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        WHERE LOWER($1) = ANY(SELECT LOWER(unnest) FROM unnest(r.sr_owner))
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST
        LIMIT 1000
      `;
      values = [empId];
    } else if (viewType === 'my-team') {
      // Requests where user is policy_lead OR the manager of the sr_owner
      // AND sr_status = 'Approved'
      query = `
        SELECT DISTINCT ON (r.created_date, r.request_id) r.*, mc.company_shortname as company_id, p.policy_name,
          e.full_name as requester, e2.full_name as sr_creater, e3.full_name as tier_1_approval, e4.full_name as tier_2_approval, e5.full_name as tier_3_approval, e6.full_name as policy_lead,
          (
            SELECT array_agg(e7.full_name) 
            FROM unnest(r.sr_owner) AS owner_id 
            LEFT JOIN employee e7 ON e7.employee_id = owner_id
          ) as sr_owner
        FROM request r
        LEFT JOIN employee e ON r.requester = e.employee_id
        LEFT JOIN employee e2 ON r.sr_creater = e2.employee_id
        LEFT JOIN employee e3 ON r.tier_1_approval = e3.employee_id
        LEFT JOIN employee e4 ON r.tier_2_approval = e4.employee_id
        LEFT JOIN employee e5 ON r.tier_3_approval = e5.employee_id
        LEFT JOIN employee e6 ON r.policy_lead = e6.employee_id
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        LEFT JOIN employee emp ON emp.employee_id = ANY(r.sr_owner)
        WHERE (LOWER(r.policy_lead) = LOWER($1) OR LOWER(emp.direct_manager) = LOWER($1))
          AND (r.tier_1_approval IS NULL OR r.tier_1_approval = '' OR r.tier_1_status IN ('Approved', 'approved'))
          AND (r.tier_2_approval IS NULL OR r.tier_2_approval = '' OR r.tier_2_status IN ('Approved', 'approved'))
          AND (r.tier_3_approval IS NULL OR r.tier_3_approval = '' OR r.tier_3_status IN ('Approved', 'approved'))
          AND r.sr_status NOT IN ('Draft', 'Rejected', 'Cancelled')
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST, r.request_id
        LIMIT 1000
      `;
      values = [empId];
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

    // No post-processing filter needed as database query pre-filters duplicates and tier rejections

    data.forEach(r => RequestModel.enrichRequest(r));

    res.json({ data });
  } catch (err) {
    console.error('Error in my-views:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
