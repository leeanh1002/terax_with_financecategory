const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://teraxadmin:TeraX123!%40%23@10.91.1.51:30543/crcdevdb' });
const empId = 'EMP-0074';
const q1 = `SELECT r.request_id FROM request r WHERE r.sr_status IN ('Processing', 'Pending Approval') AND r.deleted_at IS NULL AND EXISTS (SELECT 1 FROM jsonb_array_elements(r.approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = LOWER($1))`;
pool.query(q1, [empId]).then(r => {
  console.log('Query 1 Found:', r.rows);
  const q2 = `SELECT r.request_id FROM request r WHERE r.sr_status IN ('Processing', 'Pending Approval') AND r.deleted_at IS NULL AND EXISTS (SELECT 1 FROM jsonb_array_elements(r.approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = LOWER($1) AND step->>'status' = 'Pending Approval')`;
  pool.query(q2, [empId]).then(r2 => {
    console.log('Query 2 Found:', r2.rows);
    pool.end();
  });
});
