const pool = require('../server/db');

async function run() {
  try {
    const res = await pool.query(
      `SELECT column_name, data_type, udt_name 
       FROM information_schema.columns 
       WHERE table_name = 'request' AND column_name LIKE '%update_date%'`
    );
    console.log("Column data types:");
    console.log(JSON.stringify(res.rows, null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

setTimeout(run, 500);
