const pool = require('../server/db');

async function run() {
  try {
    const res = await pool.query('SHOW TIMEZONE');
    console.log("Database timezone:", res.rows[0].TimeZone);
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

setTimeout(run, 500);
