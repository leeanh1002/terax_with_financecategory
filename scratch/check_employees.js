const pool = require('../server/db.js');

async function run() {
  try {
    const employees = await pool.query('SELECT email, company_id FROM "employee"');
    console.log('--- EMPLOYEES ---');
    console.log(employees.rows);
  } catch(e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}

run();
