const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://teraxadmin:TeraX123!%40%23@10.91.1.51:30543/crcdevdb'
});

async function migrateJsonbLogs() {
  const client = await pool.connect();
  try {
    console.log('Starting JSONB log migration...');

    // 1. Fetch employee mapping
    const empRes = await client.query('SELECT email, employee_id FROM employee WHERE email IS NOT NULL AND employee_id IS NOT NULL');
    const empMap = {};
    empRes.rows.forEach(r => {
      empMap[r.email.toLowerCase()] = r.employee_id;
    });
    console.log(`Loaded ${Object.keys(empMap).length} employees for mapping.`);

    // 2. Fetch all tables with a 'log' JSONB column
    const colRes = await client.query(`
      SELECT table_name, column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
        AND data_type = 'jsonb'
        AND column_name = 'log'
    `);

    for (const row of colRes.rows) {
      const { table_name, column_name } = row;
      console.log(`Processing ${table_name}.${column_name}...`);

      const pkRes = await client.query(`
        SELECT column_name 
        FROM information_schema.key_column_usage 
        WHERE table_name = $1 
          AND constraint_name = (
            SELECT constraint_name 
            FROM information_schema.table_constraints 
            WHERE table_name = $1 AND constraint_type = 'PRIMARY KEY' LIMIT 1
          )
      `, [table_name]);
      const pk = pkRes.rows[0] ? pkRes.rows[0].column_name : null;
      if (!pk) {
         console.log(`Skipping ${table_name} because no PK found.`);
         continue;
      }

      const rowsRes = await client.query(`SELECT "${pk}", "${column_name}" FROM "${table_name}" WHERE "${column_name}" IS NOT NULL`);
      let updatedCount = 0;

      for (const record of rowsRes.rows) {
        let logs = record[column_name];
        if (typeof logs === 'string') {
          try { logs = JSON.parse(logs); } catch (e) { continue; }
        }
        
        if (!Array.isArray(logs)) continue;

        let changed = false;
        for (const entry of logs) {
          if (entry.user && entry.user.includes('@')) {
            const emailKey = entry.user.toLowerCase();
            if (empMap[emailKey]) {
              entry.user = empMap[emailKey];
              changed = true;
            }
          }
        }

        if (changed) {
          const pkValue = record[pk];
          if (pkValue) {
             await client.query(`UPDATE "${table_name}" SET "${column_name}" = $1 WHERE "${pk}" = $2`, [JSON.stringify(logs), pkValue]);
             updatedCount++;
          }
        }
      }
      if (updatedCount > 0) console.log(`Updated ${updatedCount} rows in ${table_name}.${column_name}`);
    }

    console.log('JSONB log migration complete!');
  } catch (err) {
    console.error('Error during migration:', err);
  } finally {
    client.release();
    pool.end();
  }
}

migrateJsonbLogs();
