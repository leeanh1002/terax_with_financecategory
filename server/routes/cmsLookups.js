const express = require('express');
const { Pool } = require('pg');

const router = express.Router();

const cmsPool = new Pool({
  host: process.env.CMS_LOOKUP_DB_HOST || '10.91.1.100',
  port: parseInt(process.env.CMS_LOOKUP_DB_PORT || '30543', 10),
  user: process.env.CMS_LOOKUP_DB_USER || 'teraxadmin',
  password: process.env.CMS_LOOKUP_DB_PASSWORD || 'TeraX123!@#',
  database: process.env.CMS_LOOKUP_DB_NAME || 'cms_terax',
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

router.get('/countries', async (req, res) => {
  try {
    const result = await cmsPool.query(`
      SELECT id::text AS id, name, code
      FROM country
      WHERE name IS NOT NULL AND BTRIM(name) <> ''
      ORDER BY name ASC
    `);
    res.json({ data: result.rows });
  } catch (err) {
    console.error('[CMS Lookups] Failed to fetch countries:', err.message);
    res.status(500).json({ error: 'Failed to fetch countries' });
  }
});

router.get('/cities', async (req, res) => {
  const countryId = req.query.country_id || null;
  const countryName = req.query.country || null;

  try {
    const values = [];
    let where = `WHERE ci.name IS NOT NULL AND BTRIM(ci.name) <> ''`;

    if (countryId) {
      values.push(String(countryId));
      where += ` AND ci.in__country::text = $${values.length}`;
    } else if (countryName) {
      values.push(String(countryName));
      where += ` AND co.name = $${values.length}`;
    }

    const result = await cmsPool.query(`
      SELECT
        ci.id::text AS id,
        ci.name,
        ci.in__country::text AS country_id,
        co.name AS country_name
      FROM city ci
      LEFT JOIN country co ON co.id = ci.in__country
      ${where}
      ORDER BY ci.name ASC
    `, values);

    res.json({ data: result.rows });
  } catch (err) {
    console.error('[CMS Lookups] Failed to fetch cities:', err.message);
    res.status(500).json({ error: 'Failed to fetch cities' });
  }
});

router.get('/currencies', async (req, res) => {
  try {
    const result = await cmsPool.query(`
      SELECT DISTINCT
        currency_code AS code,
        currency_code AS label
      FROM exchange_rate
      WHERE currency_code IS NOT NULL AND BTRIM(currency_code) <> ''
      ORDER BY currency_code ASC
    `);
    res.json({ data: result.rows });
  } catch (err) {
    console.error('[CMS Lookups] Failed to fetch currencies:', err.message);
    res.status(500).json({ error: 'Failed to fetch currencies' });
  }
});

module.exports = router;
