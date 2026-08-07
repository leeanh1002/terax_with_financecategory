const pool = require('./server/db');

async function main() {
  try {
    const res = await pool.query(`SELECT * FROM "payment" WHERE contract_id = 'f4fe3314'`);
    console.log('Payments found:', res.rows);
  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
main();
