const express = require('express');
const router = express.Router();
const pool = require('../db');
const { v4: uuidv4 } = require('uuid');
const { broadcastSSE } = require('../helpers/sseHelper');

// GET all
router.get('/', async (req, res) => {
  const { page, limit, search, ...filters } = req.query;
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let whereClauses = isSuperAdmin ? [] : ['deleted_at IS NULL'];
    let values = [];
    let valIdx = 1;

    for (const [key, value] of Object.entries(filters)) {
      if (['slice', 'summary'].includes(key)) continue;
      whereClauses.push(`${key} = $${valIdx}`);
      values.push(value);
      valIdx++;
    }

    if (search) {
      whereClauses.push(`"MY_COMPANY"::text ILIKE $${valIdx}`);
      values.push(`%${search}%`);
      valIdx++;
    }

    const whereStr = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    if (page || limit) {
      const p = parseInt(page) || 1;
      const l = parseInt(limit) || 50;
      const offset = (p - 1) * l;

      const countResult = await pool.query(`SELECT COUNT(*) FROM MY_COMPANY ${whereStr}`, values);
      const totalCount = parseInt(countResult.rows[0].count);

      const queryParams = [...values, l, offset];
      const result = await pool.query(`SELECT * FROM MY_COMPANY ${whereStr} ORDER BY company_shortname LIMIT $${valIdx} OFFSET $${valIdx + 1}`, queryParams);

      return res.json({
        data: result.rows,
        meta: {
          total: totalCount,
          page: p,
          limit: l,
          totalPages: Math.ceil(totalCount / l)
        }
      });
    }

    const result = await pool.query(`SELECT * FROM MY_COMPANY ${whereStr} ORDER BY company_shortname`, values);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET by id
router.get('/:id', async (req, res) => {
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let query = 'SELECT * FROM MY_COMPANY WHERE my_company_id = $1';
    if (!isSuperAdmin) {
      query += ' AND deleted_at IS NULL';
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
  const { company_shortname, company_fullname, logo, tax_code, website, address, country, city, state, province, base_currency, currency_list } = req.body;
  const id = uuidv4();
  try {
    const result = await pool.query(
      `INSERT INTO MY_COMPANY (my_company_id, company_shortname, company_fullname, logo, tax_code, website, address, country, city, state, province, base_currency, currency_list)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [id, company_shortname, company_fullname, logo, tax_code, website, address, country, city, state, province, base_currency, currency_list]
    );
    broadcastSSE('db_change', { action: 'insert', table: 'my_company', record: result.rows[0] });
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update
router.put('/:id', async (req, res) => {
  const { company_shortname, company_fullname, logo, tax_code, website, address, country, city, state, province, base_currency, currency_list } = req.body;
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let query = `UPDATE MY_COMPANY SET company_shortname=$1, company_fullname=$2, logo=$3, tax_code=$4, website=$5, address=$6, country=$7, city=$8, state=$9, province=$10, base_currency=$11, currency_list=$12
       WHERE my_company_id=$13`;
    if (!isSuperAdmin) {
      query += ' AND deleted_at IS NULL';
    }
    query += ' RETURNING *';
    const result = await pool.query(
      query,
      [company_shortname, company_fullname, logo, tax_code, website, address, country, city, state, province, base_currency, currency_list, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    broadcastSSE('db_change', { action: 'update', table: 'my_company', record: result.rows[0] });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query('UPDATE MY_COMPANY SET deleted_at = CURRENT_TIMESTAMP WHERE my_company_id = $1 AND deleted_at IS NULL RETURNING *', [req.params.id]);
    if (result.rows.length > 0) {
      broadcastSSE('db_change', { action: 'delete', table: 'my_company', id: req.params.id, record: result.rows[0] });
    }
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

