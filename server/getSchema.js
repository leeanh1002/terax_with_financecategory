require('dotenv').config({path: '../.env'});
const pool = require('./db');

async function getSchema() {
  try {
    const res = await pool.query(
      `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='request'`
    );
    console.log(JSON.stringify(res.rows, null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}
getSchema();
