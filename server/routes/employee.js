const express = require('express');
const router = express.Router();
const pool = require('../db');
const { v4: uuidv4 } = require('uuid');
const { validateTableData } = require('../helpers/validation');
const { broadcastSSE } = require('../helpers/sseHelper');

// GET all
router.get('/', async (req, res) => {
  let { page, limit, status, company_id, department_id, search, my_company, department_name } = req.query;
  
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  let whereClauses = isSuperAdmin ? [] : ['e.deleted_at IS NULL'];
  let values = [];
  let paramIndex = 1;

  if (status) { whereClauses.push(`e.status = $${paramIndex++}`); values.push(status); }
  if (company_id) { whereClauses.push(`e.company_id = $${paramIndex++}`); values.push(company_id); }
  if (department_id) { whereClauses.push(`e.department_id = $${paramIndex++}`); values.push(department_id); }
  if (search) { whereClauses.push(`e::text ILIKE $${paramIndex++}`); values.push(`%${search}%`); }

  if (my_company) {
    const companyNames = my_company.split(',');
    const inPlaceholders = companyNames.map((_, i) => `$${paramIndex + i}`).join(', ');
    whereClauses.push(`e.company_id IN (SELECT my_company_id FROM my_company WHERE company_shortname IN (${inPlaceholders}) OR company_fullname IN (${inPlaceholders}))`);
    values.push(...companyNames);
    paramIndex += companyNames.length;
  }
  if (department_name) {
    const deptNames = department_name.split(',');
    const inPlaceholders = deptNames.map((_, i) => `$${paramIndex + i}`).join(', ');
    whereClauses.push(`e.department_id IN (SELECT department_id FROM department WHERE department_name IN (${inPlaceholders}))`);
    values.push(...deptNames);
    paramIndex += deptNames.length;
  }

  const whereString = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

  try {
    if (page || limit) {
      page = parseInt(page) || 1;
      limit = parseInt(limit) || 50;
      const offset = (page - 1) * limit;

      const countResult = await pool.query(`SELECT COUNT(*) FROM EMPLOYEE e ${whereString}`, values);
      const totalCount = parseInt(countResult.rows[0].count);

      const queryStr = `
        SELECT e.*, d.department_name, mc.company_shortname,
               m.full_name AS manager_name
        FROM EMPLOYEE e
        LEFT JOIN DEPARTMENT d ON e.department_id = d.department_id
        LEFT JOIN MY_COMPANY mc ON e.company_id = mc.my_company_id
        LEFT JOIN EMPLOYEE m ON e.direct_manager = m.email
        ${whereString}
        ORDER BY e.full_name
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;
      const result = await pool.query(queryStr, [...values, limit, offset]);

      const statusRes = await pool.query(`
        SELECT COALESCE(status, 'Unknown') as name, COUNT(*)::int as count 
        FROM EMPLOYEE e 
        ${whereString} 
        GROUP BY status
      `, values);
      let statusSummary = {};
      statusRes.rows.forEach(r => { statusSummary[r.name] = r.count; });

      const companyRes = await pool.query(`
        SELECT COALESCE(mc.company_shortname, 'Unknown') as name, COUNT(e.*)::int as count
        FROM EMPLOYEE e
        LEFT JOIN MY_COMPANY mc ON e.company_id = mc.my_company_id
        ${whereString}
        GROUP BY mc.company_shortname
      `, values);
      let companySummary = {};
      companyRes.rows.forEach(r => { companySummary[r.name] = r.count; });

      const deptRes = await pool.query(`
        SELECT COALESCE(d.department_name, 'Unknown') as name, COUNT(e.*)::int as count
        FROM EMPLOYEE e
        LEFT JOIN DEPARTMENT d ON e.department_id = d.department_id
        ${whereString}
        GROUP BY d.department_name
      `, values);
      let deptSummary = {};
      deptRes.rows.forEach(r => { deptSummary[r.name] = r.count; });

      return res.json({
        data: result.rows,
        meta: {
          total: totalCount,
          page,
          limit,
          totalPages: Math.ceil(totalCount / limit),
          summary: statusSummary,
          faceted_summary: {
            status: statusSummary,
            company_shortname: companySummary,
            department_name: deptSummary
          }
        }
      });
    }

    const queryStr = `
      SELECT e.*, d.department_name, mc.company_shortname,
             m.full_name AS manager_name
      FROM EMPLOYEE e
      LEFT JOIN DEPARTMENT d ON e.department_id = d.department_id
      LEFT JOIN MY_COMPANY mc ON e.company_id = mc.my_company_id
      LEFT JOIN EMPLOYEE m ON e.direct_manager = m.email
      ${whereString}
      ORDER BY e.full_name
    `;
    const result = await pool.query(queryStr, values);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET by id
router.get('/:id', async (req, res) => {
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let query = `
      SELECT e.*, d.department_name, mc.company_shortname,
             m.full_name AS manager_name
      FROM EMPLOYEE e
      LEFT JOIN DEPARTMENT d ON e.department_id = d.department_id
      LEFT JOIN MY_COMPANY mc ON e.company_id = mc.my_company_id
      LEFT JOIN EMPLOYEE m ON e.direct_manager = m.email
      WHERE e.email = $1
    `;
    if (!isSuperAdmin) {
      query += ' AND e.deleted_at IS NULL';
    }
    const result = await pool.query(query, [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create
router.post('/', async (req, res) => {
  const data = { ...req.body };
  const userEmail = req.user && req.user.email ? req.user.email : 'system';

  // Validate incoming employee data using Zod
  const validationErrors = validateTableData('employee', data, false);
  if (validationErrors) {
    return res.status(400).json({ error: 'Dữ liệu không hợp lệ', details: validationErrors });
  }

  const {
    independent_id, full_name, avatar, gen, position, employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email, phone, address,
    emergency_contact_name, emergency_contact_phone, social_insurance_code,
    pit_code, start_date, end_date, bank_account, bank_name, bank_city, sow
  } = data;

  let resolvedRole = role;
  if (!role || String(role).trim() === '' || String(role).toLowerCase() === 'undefined' || String(role).toLowerCase() === 'null') {
    resolvedRole = 'Staff';
  } else if (String(role).toLowerCase() === 'staff') {
    resolvedRole = 'Staff';
  }
  
  const tzTimeStr = new Date().toISOString();
  const logEntry = { timestamp: tzTimeStr, user: userEmail, action: 'created employee' };

  try {
    const result = await pool.query(
      `INSERT INTO EMPLOYEE (
        independent_id, full_name, avatar, gen, position, employee_level, company_id, department_id,
        status, direct_manager, role, location_base, email, phone, address,
        emergency_contact_name, emergency_contact_phone, social_insurance_code,
        pit_code, start_date, end_date, bank_account, bank_name, bank_city, sow,
        created_by, log
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27::jsonb)
      RETURNING *`,
      [independent_id, full_name, avatar, gen, position, employee_level, company_id, department_id,
       status, direct_manager, resolvedRole, location_base, email, phone, address,
       emergency_contact_name, emergency_contact_phone, social_insurance_code,
       pit_code, start_date, end_date, bank_account, bank_name, bank_city, sow,
       userEmail, JSON.stringify([logEntry])]
    );
    broadcastSSE('db_change', { action: 'insert', table: 'employee', record: result.rows[0] });
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update
router.put('/:id', async (req, res) => {
  const data = { ...req.body };
  const userEmail = req.user && req.user.email ? req.user.email : 'system';

  // Validate incoming employee data for updates using Zod (partial validation)
  const validationErrors = validateTableData('employee', data, true);
  if (validationErrors) {
    return res.status(400).json({ error: 'Dữ liệu không hợp lệ', details: validationErrors });
  }

  const {
    independent_id, full_name, avatar, gen, position, employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email, phone, address,
    emergency_contact_name, emergency_contact_phone, social_insurance_code,
    pit_code, start_date, end_date, bank_account, bank_name, bank_city, sow
  } = data;

  let resolvedRole = role;
  if (role !== undefined) {
    if (!role || String(role).trim() === '' || String(role).toLowerCase() === 'undefined' || String(role).toLowerCase() === 'null') {
      resolvedRole = 'Staff';
    } else if (String(role).toLowerCase() === 'staff') {
      resolvedRole = 'Staff';
    }
  }
  
  const tzTimeStr = new Date().toISOString();
  const logEntry = { timestamp: tzTimeStr, user: userEmail, action: 'updated employee details' };

  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let query = `UPDATE EMPLOYEE SET
        independent_id=$1, full_name=$2, avatar=$3, gen=$4, position=$5, employee_level=$6, company_id=$7, department_id=$8,
        status=$9, direct_manager=$10, role=$11, location_base=$12, email=$13, phone=$14, address=$15,
        emergency_contact_name=$16, emergency_contact_phone=$17, social_insurance_code=$18, pit_code=$19, start_date=$20, end_date=$21, bank_account=$22, bank_name=$23, bank_city=$24, sow=$25,
        updated_by=$26, updated_date=CURRENT_TIMESTAMP, log=COALESCE(log, '[]'::jsonb) || $27::jsonb
       WHERE email=$28`;
    if (!isSuperAdmin) {
      query += ' AND deleted_at IS NULL';
    }
    query += ' RETURNING *';
    const result = await pool.query(
      query,
      [independent_id, full_name, avatar, gen, position, employee_level, company_id, department_id,
       status, direct_manager, resolvedRole, location_base, email, phone, address,
       emergency_contact_name, emergency_contact_phone, social_insurance_code,
       pit_code, start_date, end_date, bank_account, bank_name, bank_city, sow,
       userEmail, JSON.stringify([logEntry]), req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    broadcastSSE('db_change', { action: 'update', table: 'employee', record: result.rows[0] });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query('UPDATE EMPLOYEE SET deleted_at = CURRENT_TIMESTAMP WHERE email = $1 AND deleted_at IS NULL RETURNING *', [req.params.id]);
    if (result.rows.length > 0) {
      broadcastSSE('db_change', { action: 'delete', table: 'employee', id: req.params.id, record: result.rows[0] });
    }
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
