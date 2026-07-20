require('dotenv').config({path: '../.env'});
const pool = require('../server/db');

async function run() {
  try {
    const res = await pool.query(
      `SELECT table_name 
       FROM information_schema.tables 
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`
    );
    const tables = res.rows.map(r => r.table_name);
    console.log("All tables:", tables);
    
    // Check if there are foreign keys and what ON DELETE actions they have
    const fkRes = await pool.query(`
      SELECT
        tc.table_name AS child_table, 
        kcu.column_name AS child_column,
        ccu.table_name AS parent_table,
        ccu.column_name AS parent_column,
        rc.delete_rule AS delete_rule
      FROM 
        information_schema.table_constraints AS tc 
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.referential_constraints AS rc
          ON tc.constraint_name = rc.constraint_name
        JOIN information_schema.constraint_column_usage AS ccu
          ON rc.unique_constraint_name = ccu.constraint_name
          AND rc.unique_constraint_schema = ccu.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY'
    `);
    console.log("Foreign keys:", fkRes.rows);
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}
setTimeout(run, 1000);
