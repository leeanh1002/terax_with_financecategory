require('dotenv').config({path: '../.env'});
const pool = require('./db');

async function run() {
  try {
    console.log('Fetching 5000 request IDs...');
    const reqResult = await pool.query('SELECT request_id FROM request LIMIT 5000');
    const requestIds = reqResult.rows.map(r => r.request_id);
    
    if (requestIds.length === 0) {
      console.log('No requests found!');
      return pool.end();
    }

    const tables = ['expense', 'contract', 'payment', 'invoice', 'mtr'];
    
    for (let table of tables) {
      console.log(`Linking ${table}...`);
      
      // Fetch primary keys of the rows to update
      let pkCol = table + '_id';
      if (table === 'mtr') pkCol = 'transaction_id';
      
      const rowsRes = await pool.query(`SELECT ${pkCol} FROM ${table} WHERE created_by = 'system_test@user.com' LIMIT 5000`);
      const pks = rowsRes.rows.map(r => r[pkCol]);
      
      const maxLen = Math.min(requestIds.length, pks.length);
      
      // Update in batches
      const BATCH = 1000;
      for (let i = 0; i < maxLen; i += BATCH) {
        const batchPks = pks.slice(i, i + BATCH);
        const batchReqs = requestIds.slice(i, i + BATCH);
        
        // Build CASE statement for batch update
        let caseStr = '';
        const vals = [];
        let vIdx = 1;
        
        for (let j = 0; j < batchPks.length; j++) {
          caseStr += `WHEN $${vIdx} THEN $${vIdx+1} `;
          vals.push(batchPks[j], batchReqs[j]);
          vIdx += 2;
        }
        
        // Add IN clause values
        const inClause = batchPks.map((_, j) => `$${(j*2)+1}`).join(', ');
        
        const q = `
          UPDATE ${table}
          SET request = CASE ${pkCol} ${caseStr} END
          WHERE ${pkCol} IN (${inClause})
        `;
        
        await pool.query(q, vals);
      }
      
      console.log(`Successfully linked ${maxLen} rows in ${table} to actual requests.`);
    }
    
    console.log('All tables successfully linked to valid request_ids!');
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

setTimeout(run, 1000);
