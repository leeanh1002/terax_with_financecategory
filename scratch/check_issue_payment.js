const pool = require('../server/db');

async function run() {
  try {
    const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'mtr'");
    console.log("--- mtr columns ---");
    res.rows.forEach(c => console.log(` - ${c.column_name}: ${c.data_type}`));
  } catch (e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
run();
