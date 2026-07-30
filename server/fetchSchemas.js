require('dotenv').config({path: '../.env'});
const pool = require('./db');

async function run() {
  const tables = ['expense', 'contract', 'payment', 'invoice', 'mtr'];
  for (let t of tables) {
    const res = await pool.query('SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1', [t]);
    console.log(t, res.rows.map(c => c.column_name + ':' + c.data_type).join(', '));
  }
  pool.end();
}
setTimeout(run, 1000); // wait for db.js auto-migration to finish
