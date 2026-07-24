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

  try {
    let whereClause = '';
    let values = [limit, offset];

    if (search) {
      whereClause = `
        AND (
          r.request_id ILIKE $3 OR 
          r.description ILIKE $3 OR 
          (j.log_line::jsonb)->>'user' ILIKE $3 OR
          (j.log_line::jsonb)->>'action' ILIKE $3
        )
      `;
      values.push(`%${search}%`);
    }

    const totalQuery = `
      SELECT COUNT(*) FROM (
        SELECT 
          r.request_id,
          (j.log_line)->>'user' as username
        FROM (
          SELECT request_id, description, jsonb_array_elements(log) as log_line 
          FROM request 
          WHERE log IS NOT NULL AND jsonb_typeof(log) = 'array'
        ) r,
        LATERAL (
          SELECT r.log_line
        ) j
        WHERE jsonb_typeof(r.log_line) = 'object'
        ${search ? `AND (r.request_id ILIKE $1 OR r.description ILIKE $1 OR (j.log_line)->>'user' ILIKE $1 OR (j.log_line)->>'action' ILIKE $1)` : ''}
      ) count_wrapper
    `;
    const countRes = await pool.query(totalQuery, search ? [`%${search}%`] : []);
    const total = parseInt(countRes.rows[0].count);

    const dataQuery = `
      SELECT 
        r.request_id,
        r.description,
        (j.log_line)->>'user' as username,
        (j.log_line)->>'action' as action,
        (j.log_line)->>'timestamp' as timestamp,
        (j.log_line)->'changes' as changes,
        CASE 
          WHEN (j.log_line)->>'timestamp' LIKE '%T%' THEN to_timestamp((j.log_line)->>'timestamp', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
          ELSE to_timestamp((j.log_line)->>'timestamp', 'MM/DD/YYYY HH24:MI:SS')
        END as log_time
      FROM (
        SELECT request_id, description, jsonb_array_elements(log) as log_line 
        FROM request 
        WHERE log IS NOT NULL AND jsonb_typeof(log) = 'array'
      ) r,
      LATERAL (
        SELECT r.log_line
      ) j
      WHERE jsonb_typeof(r.log_line) = 'object'
      ${whereClause}
      ORDER BY log_time DESC NULLS LAST
      LIMIT $1 OFFSET $2
    `;

    const result = await pool.query(dataQuery, values);
    res.json({
      data: result.rows,
      meta: {
        total,
        page,
        limit
      }
    });
  } catch (err) {
    console.error('Error in request-activity-log:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/my-views/:viewType
 * viewType: 'my-request' | 'my-approval' | 'my-task'
 * Returns all matching requests for the logged-in user
 */
router.get('/:viewType', async (req, res) => {
  const { viewType } = req.params;
  const user = req.user;
  if (!user || !user.email) return res.status(401).json({ error: 'Unauthorized' });

  const email = user.email.toLowerCase();
  const isSuperAdmin = user.role && user.role.toUpperCase() === 'SUPER ADMIN';

  try {
    let query = '';
    let values = [];

    if (viewType === 'my-request') {
      // Requests where user is sr_creater or requester
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name 
        FROM request r
        LEFT JOIN employee e ON r.requester = e.email
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        WHERE (r.sr_creater = $1 OR r.requester = $1)
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST
        LIMIT 1000
      `;
      values = [email];
    } else if (viewType === 'my-approval') {
      // Requests where user is one of the tier approvers
      // Exclude requests where a preceding tier has already rejected
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name 
        FROM request r
        LEFT JOIN employee e ON r.requester = e.email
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
      values = [email];
    } else if (viewType === 'my-task') {
      // Requests where user is sr_owner
      query = `
        SELECT r.*, mc.company_shortname as company_id, p.policy_name 
        FROM request r
        LEFT JOIN employee e ON r.requester = e.email
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        WHERE $1 = ANY(r.sr_owner)
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST
        LIMIT 1000
      `;
      values = [email];
    } else if (viewType === 'my-team') {
      // Requests where user is policy_lead OR the manager of the sr_owner
      // AND sr_status = 'Approved'
      query = `
        SELECT DISTINCT ON (r.created_date, r.request_id) r.*, mc.company_shortname as company_id, p.policy_name, emp.full_name as sr_owner_fullname, emp.direct_manager
        FROM request r
        LEFT JOIN employee e ON r.requester = e.email
        LEFT JOIN my_company mc ON e.company_id = mc.my_company_id
        LEFT JOIN policy_and_program p ON r.request_type = p.policy_id::text
        LEFT JOIN employee emp ON emp.email = ANY(r.sr_owner)
        WHERE (r.policy_lead = $1 OR emp.direct_manager = $1)
          AND (r.tier_1_approval IS NULL OR r.tier_1_approval = '' OR r.tier_1_status IN ('Approved', 'approved'))
          AND (r.tier_2_approval IS NULL OR r.tier_2_approval = '' OR r.tier_2_status IN ('Approved', 'approved'))
          AND (r.tier_3_approval IS NULL OR r.tier_3_approval = '' OR r.tier_3_status IN ('Approved', 'approved'))
          AND r.sr_status NOT IN ('Draft', 'Rejected', 'Cancelled')
          ${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
        ORDER BY r.created_date DESC NULLS LAST, r.request_id
        LIMIT 1000
      `;
      values = [email];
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
