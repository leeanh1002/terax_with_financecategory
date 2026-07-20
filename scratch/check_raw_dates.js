const pool = require('../server/db');

async function run() {
  try {
    const res = await pool.query(
      `SELECT request_id, 
              tier_1_update_date::text as t1_text,
              tier_2_update_date::text as t2_text,
              tier_3_update_date::text as t3_text,
              tier_1_update_date,
              tier_2_update_date,
              tier_3_update_date
       FROM request 
       WHERE request_id = '24-160726-NE-1'`
    );
    console.log("Raw text from database vs parsed JS Dates:");
    console.log(JSON.stringify(res.rows[0], null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

setTimeout(run, 500);
