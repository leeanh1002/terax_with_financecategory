const express = require('express');
const router = express.Router();
const pool = require('../db');
const { generateSequentialId } = require('../helpers/idGenerator');
const { broadcastSSE } = require('../helpers/sseHelper');

// GET all
router.get('/', async (req, res) => {
  const { page, limit, search, sort_by, sort_dir, ...filters } = req.query;
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let whereClauses = isSuperAdmin ? [] : ['deleted_at IS NULL'];
    let values = [];
    let valIdx = 1;
    const facetWhereClauses = [...whereClauses];
    const facetValues = [];
    let facetValIdx = 1;

    for (const [key, value] of Object.entries(filters)) {
      if (['slice', 'summary'].includes(key)) continue;
      const isTypeFilter = key === 'type';
      whereClauses.push(isTypeFilter
        ? `COALESCE(NULLIF(TRIM("${key}"), ''), 'Unassigned') = ANY($${valIdx}::text[])`
        : `"${key}" = $${valIdx}`);
      values.push(isTypeFilter ? String(value).split(',').filter(Boolean) : value);
      valIdx++;

      // The type badge list must always show the complete breakdown, even when
      // one of its own badges is selected.
      if (key !== 'type') {
        facetWhereClauses.push(`"${key}" = $${facetValIdx}`);
        facetValues.push(value);
        facetValIdx++;
      }
    }

    let orderBy = 'company_shortname';
    if (sort_by) {
      const allowedCols = ['company_id', 'company_shortname', 'company_fullname', 'country', 'city'];
      if (allowedCols.includes(sort_by)) {
        const dir = (sort_dir && sort_dir.toUpperCase() === 'ASC') ? 'ASC' : 'DESC';
        orderBy = `"${sort_by}" ${dir}`;
      }
    }

    if (search) {
      whereClauses.push(`"COMPANY"::text ILIKE $${valIdx}`);
      values.push(`%${search}%`);
      facetWhereClauses.push(`"COMPANY"::text ILIKE $${facetValIdx}`);
      facetValues.push(`%${search}%`);
      valIdx++;
      facetValIdx++;
    }

    const whereStr = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const facetWhereStr = facetWhereClauses.length > 0 ? `WHERE ${facetWhereClauses.join(' AND ')}` : '';

    if (page || limit) {
      const p = parseInt(page) || 1;
      const l = parseInt(limit) || 50;
      const offset = (p - 1) * l;

      const countResult = await pool.query(`SELECT COUNT(*) FROM COMPANY ${whereStr}`, values);
      const totalCount = parseInt(countResult.rows[0].count);
      const typeCountResult = await pool.query(
        `SELECT COALESCE(NULLIF(TRIM(type), ''), 'Unassigned') AS type, COUNT(*)::int AS count
         FROM COMPANY ${facetWhereStr}
         GROUP BY COALESCE(NULLIF(TRIM(type), ''), 'Unassigned')
         ORDER BY type`,
        facetValues
      );
      const type_counts = Object.fromEntries(typeCountResult.rows.map(row => [row.type, row.count]));

      const queryParams = [...values, l, offset];
      const result = await pool.query(`SELECT * FROM COMPANY ${whereStr} ORDER BY ${orderBy} LIMIT $${valIdx} OFFSET $${valIdx + 1}`, queryParams);

      return res.json({
        data: result.rows,
        meta: {
          total: totalCount,
          page: p,
          limit: l,
          totalPages: Math.ceil(totalCount / l),
          type_counts
        }
      });
    }

    const result = await pool.query(`SELECT * FROM COMPANY ${whereStr} ORDER BY ${orderBy}`, values);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET by id
router.get('/:id', async (req, res) => {
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let query = 'SELECT * FROM COMPANY WHERE company_id = $1';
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
  const { company_shortname, company_fullname, type, logo, website, address, country, city } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const id = await generateSequentialId('company', client);
    const result = await client.query(
      `INSERT INTO COMPANY (company_id, company_shortname, company_fullname, type, logo, website, address, country, city)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [id, company_shortname, company_fullname, type, logo, website, address, country, city]
    );
    await client.query('COMMIT');
    broadcastSSE('db_change', { action: 'insert', table: 'company', record: result.rows[0] });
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
  const { company_shortname, company_fullname, type, logo, website, address, country, city } = req.body;
  const isSuperAdmin = req.user && req.user.role && req.user.role.toUpperCase() === 'SUPER ADMIN';
  try {
    let query = `UPDATE COMPANY SET company_shortname=$1, company_fullname=$2, type=$3, logo=$4, website=$5, address=$6, country=$7, city=$8
       WHERE company_id=$9`;
    if (!isSuperAdmin) {
      query += ' AND deleted_at IS NULL';
    }
    query += ' RETURNING *';
    const result = await pool.query(
      query,
      [company_shortname, company_fullname, type, logo, website, address, country, city, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    broadcastSSE('db_change', { action: 'update', table: 'company', record: result.rows[0] });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query('UPDATE COMPANY SET deleted_at = CURRENT_TIMESTAMP WHERE company_id = $1 AND deleted_at IS NULL RETURNING *', [req.params.id]);
    if (result.rows.length > 0) {
      broadcastSSE('db_change', { action: 'delete', table: 'company', id: req.params.id, record: result.rows[0] });
    }
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
