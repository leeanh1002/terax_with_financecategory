const pool = require('./server/db');

async function main() {
  try {
    const res = await pool.query(`SELECT * FROM "contract" WHERE contract_id = 'f4fe3314'`);
    console.log(res.rows[0]);
  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
main();
