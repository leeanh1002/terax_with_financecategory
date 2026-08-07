const pool = require('./server/db');

async function main() {
  try {
    const logsRes = await pool.query(`SELECT * FROM "finance_logs"`);
    console.log('Total finance logs:', logsRes.rows.length);
    if (logsRes.rows.length > 0) {
      console.log('Sample logs:', logsRes.rows.slice(0, 5));
    }
  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
main();
