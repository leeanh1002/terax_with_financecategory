const express = require('express');
const router = express.Router();
const pool = require('../db');
const { generateSequentialId } = require('../helpers/idGenerator');
const { broadcastSSE } = require('../helpers/sseHelper');

// GET all
router.get('/', async (req, res) => {
  const { search, sort_by, sort_dir, ...filters } = req.query;
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let whereClauses = isSuperAdmin ? [] : ['d.deleted_at IS NULL'];
    let values = [];
    let valIdx = 1;

    for (const [key, value] of Object.entries(filters)) {
      if (['page', 'limit', 'slice', 'summary'].includes(key)) continue;
      // Handle the case where the key might be in the d. prefix or similar
      const dbKey = key === 'company_id' ? 'd.company_id' : `d.${key}`;
      whereClauses.push(`${dbKey} = $${valIdx}`);
      values.push(value);
      valIdx++;
    }

    let orderBy = 'd.department_name';
    if (sort_by) {
      const allowedCols = ['department_id', 'department_name', 'company_shortname'];
      if (allowedCols.includes(sort_by)) {
        const dir = (sort_dir && sort_dir.toUpperCase() === 'ASC') ? 'ASC' : 'DESC';
        if (sort_by === 'company_shortname') {
          orderBy = `mc.company_shortname ${dir}`;
        } else {
          orderBy = `d."${sort_by}" ${dir}`;
        }
      }
    }

    if (search) {
      whereClauses.push(`"DEPARTMENT"::text ILIKE $${valIdx}`);
      values.push(`%${search}%`);
      valIdx++;
    }

    const whereStr = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const query = `
      SELECT d.*, mc.company_shortname 
      FROM DEPARTMENT d
      LEFT JOIN MY_COMPANY mc ON d.company_id = mc.my_company_id
      ${whereStr}
      ORDER BY ${orderBy}
    `;

    const result = await pool.query(query, values);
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
      SELECT d.*, mc.company_shortname 
      FROM DEPARTMENT d
      LEFT JOIN MY_COMPANY mc ON d.company_id = mc.my_company_id
      WHERE d.department_id = $1
    `;
    if (!isSuperAdmin) {
      query += ' AND d.deleted_at IS NULL';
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
  const { department_name, manager_email, company_id } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const id = await generateSequentialId('department', client);
    const result = await client.query(
      `INSERT INTO DEPARTMENT (department_id, department_name, manager_email, company_id)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [id, department_name, manager_email, company_id]
    );
    await client.query('COMMIT');
    broadcastSSE('db_change', { action: 'insert', table: 'department', record: result.rows[0] });
    res.status(201).json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// PUT update
router.put('/:id', async (req, res) => {
  const { department_name, manager_email, company_id } = req.body;
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let query = `UPDATE DEPARTMENT SET department_name=$1, manager_email=$2, company_id=$3
       WHERE department_id=$4`;
    if (!isSuperAdmin) {
      query += ' AND deleted_at IS NULL';
    }
    query += ' RETURNING *';
    const result = await pool.query(
      query,
      [department_name, manager_email, company_id, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    broadcastSSE('db_change', { action: 'update', table: 'department', record: result.rows[0] });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query('UPDATE DEPARTMENT SET deleted_at = CURRENT_TIMESTAMP WHERE department_id = $1 AND deleted_at IS NULL RETURNING *', [req.params.id]);
    if (result.rows.length > 0) {
      broadcastSSE('db_change', { action: 'delete', table: 'department', id: req.params.id, record: result.rows[0] });
    }
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

