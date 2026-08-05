const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://teraxadmin:TeraX123!%40%23@10.91.1.51:30543/crcdevdb' });
pool.query("SELECT request_id, approval_flow FROM request WHERE approval_flow IS NOT NULL LIMIT 2").then(r => {
  console.log(JSON.stringify(r.rows, null, 2));
  pool.end();
});
