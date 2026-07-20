const pool = require('../server/db');

async function run() {
  try {
    const res = await pool.query(
      `SELECT log FROM request WHERE request_id = '24-160726-NE-1'`
    );
    const log = res.rows[0].log;
    
    console.log("=== Log entries for 24-160726-NE-1 ===");
    log.forEach((item, idx) => {
      console.log(`[${idx}] Time: ${item.timestamp} | User: ${item.user} | Action: ${item.action}`);
      if (item.changes) {
        console.log("  Changes:", JSON.stringify(item.changes));
      }
    });

    console.log("\n=== Direct column values for 24-160726-NE-1 ===");
    const reqRes = await pool.query(
      `SELECT tier_1_update_date, tier_2_update_date, tier_3_update_date FROM request WHERE request_id = '24-160726-NE-1'`
    );
    console.log(JSON.stringify(reqRes.rows[0], null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

setTimeout(run, 500);
