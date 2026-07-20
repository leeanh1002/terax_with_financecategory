const pool = require('../server/db');

async function run() {
  try {
    console.log("=== 1. Checking request table for IDs containing '160726' or 'ne-1' ===");
    const reqRes = await pool.query(
      "SELECT request_id, sr_status, process_status, created_date, tier_1_approval, tier_1_status, tier_1_update_date, tier_2_approval, tier_2_status, tier_2_update_date, tier_3_approval, tier_3_status, tier_3_update_date FROM request WHERE LOWER(request_id) LIKE '%160726%' OR LOWER(request_id) LIKE '%ne-1%'"
    );
    console.log(`Found ${reqRes.rows.length} matching requests:`);
    for (const row of reqRes.rows) {
      console.log(JSON.stringify(row, null, 2));
    }

    console.log("\n=== 2. List all tables in public schema ===");
    const tablesRes = await pool.query(
      `SELECT table_name, table_type 
       FROM information_schema.tables 
       WHERE table_schema = 'public'`
    );
    console.log("Tables in public schema:", tablesRes.rows.map(t => t.table_name));

    // Also look for any audit or activity logs in request_activity_log if it exists
    const hasActivityLogTable = tablesRes.rows.some(t => t.table_name === 'request_activity_log');
    if (hasActivityLogTable) {
      console.log("\n=== 3. Inspecting request_activity_log table ===");
      const logRes = await pool.query(
        "SELECT * FROM request_activity_log WHERE LOWER(request_id) LIKE '%160726%' OR LOWER(request_id) LIKE '%ne-1%' LIMIT 50"
      );
      console.log(`Found ${logRes.rows.length} log entries:`);
      console.log(JSON.stringify(logRes.rows, null, 2));
    }

    // Let's also check the 'log' column contents of the matched requests if they have it
    if (reqRes.rows.length > 0) {
      console.log("\n=== 4. Checking the JSON log column for the first matched request ===");
      const fullReqRes = await pool.query(
        "SELECT request_id, log FROM request WHERE request_id = $1",
        [reqRes.rows[0].request_id]
      );
      if (fullReqRes.rows[0]) {
        console.log(`Request ID: ${fullReqRes.rows[0].request_id}`);
        console.log("Log values:");
        console.log(JSON.stringify(fullReqRes.rows[0].log, null, 2));
      }
    }
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

// Wait for pool/db initiation to finish
setTimeout(run, 1000);
