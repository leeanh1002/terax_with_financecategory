const pool = require('../server/db');
async function run() {
  const res = await pool.query("SELECT email, independent_id, role, full_name FROM employee WHERE independent_id IS NOT NULL OR role ILIKE '%admin%'");
  console.log(res.rows);
  pool.end();
}
run().catch(console.error);
