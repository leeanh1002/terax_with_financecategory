const pool = require('../server/db');

async function run() {
  try {
    console.log("=== Querying Request 24-160726-NE-1 columns ===");
    const reqRes = await pool.query(
      `SELECT request_id, sr_status, created_date,
              tier_1_approval, tier_1_status, tier_1_update_date,
              tier_2_approval, tier_2_status, tier_2_update_date,
              tier_3_approval, tier_3_status, tier_3_update_date
       FROM request 
       WHERE request_id = '24-160726-NE-1'`
    );
    console.log(JSON.stringify(reqRes.rows[0], null, 2));

    console.log("\n=== Querying JSON 'log' column elements ===");
    const logRes = await pool.query(
      `SELECT log FROM request WHERE request_id = '24-160726-NE-1'`
    );
    const logArray = logRes.rows[0].log;
    console.log(`Log array length: ${logArray ? logArray.length : 0}`);
    console.log(JSON.stringify(logArray, null, 2));
    
    console.log("\n=== Querying Request Activity Log (calculated) ===");
    const activityRes = await pool.query(
      `SELECT 
        r.request_id,
        (j.log_line)->>'user' as username,
        (j.log_line)->>'action' as action,
        (j.log_line)->>'timestamp' as timestamp,
        (j.log_line)->'changes' as changes
      FROM (
        SELECT request_id, jsonb_array_elements(log) as log_line 
        FROM request 
        WHERE request_id = '24-160726-NE-1' AND log IS NOT NULL AND jsonb_typeof(log) = 'array'
      ) r,
      LATERAL (
        SELECT r.log_line
      ) j
      WHERE jsonb_typeof(r.log_line) = 'object'`
    );
    console.log(JSON.stringify(activityRes.rows, null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

setTimeout(run, 500);
