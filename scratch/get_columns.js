const pool = require('../server/db');
async function run() {
  for (const table of ['request', 'expense', 'payment', 'service', 'asset']) {
    const res = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1", [table]);
    console.log(table, res.rows.map(r => r.column_name));
  }
  pool.end();
}
run().catch(console.error);
