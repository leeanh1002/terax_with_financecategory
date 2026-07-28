require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

const stringUpdates = [
  { table: 'audit_logs', col: 'changed_by' },
  { table: 'comment', col: 'comment_by' },
  { table: 'comment', col: 'created_by' },
  { table: 'company', col: 'created_by' },
  { table: 'contact', col: 'created_by' },
  { table: 'account', col: 'transaction_managed_by' },
  { table: 'account', col: 'finance_control' },
  { table: 'employee', col: 'created_by' },
  { table: 'employee', col: 'updated_by' },
  { table: 'oppotunity', col: 'sale_lead' },
  { table: 'ticket_type', col: 'tier_1_engineer' },
  { table: 'ticket_type', col: 'tier_2_engineer' },
  { table: 'ticket_type', col: 'tier_3_engineer' },
  { table: 'policy_and_program', col: 'created_by' },
  { table: 'policy_and_program', col: 'updated_by' },
  { table: 'push_subscriptions', col: 'user_employee_id' }
];

const arrayUpdates = [
  { table: 'request', col: 'sr_owner' }
];

async function runMigration() {
  try {
    console.log('Starting remaining emails sweep migration (forced)...');
    
    // Get a default fallback ID for orphaned test emails
    const defaultEmpRes = await pool.query('SELECT employee_id FROM employee ORDER BY employee_id LIMIT 1');
    const defaultEmpId = defaultEmpRes.rows[0].employee_id;

    // Process STRING columns
    for (const item of stringUpdates) {
      console.log(`Updating string column ${item.table}.${item.col}...`);
      const query = `
        UPDATE "${item.table}" t
        SET "${item.col}" = COALESCE(
          (SELECT e.employee_id FROM employee e WHERE LOWER(e.email) = LOWER(t."${item.col}") LIMIT 1),
          '${defaultEmpId}'
        )
        WHERE t."${item.col}" LIKE '%@%';
      `;
      const res = await pool.query(query);
      console.log(` -> Updated ${res.rowCount} rows.`);
    }

    // Process ARRAY columns
    for (const item of arrayUpdates) {
      console.log(`Updating ARRAY column ${item.table}.${item.col}...`);
      // Unnest the array, map each element, and re-aggregate
      const query = `
        UPDATE "${item.table}" t
        SET "${item.col}" = (
          SELECT array_agg(DISTINCT COALESCE(
            (SELECT e.employee_id FROM employee e WHERE LOWER(e.email) = LOWER(o) LIMIT 1),
            CASE WHEN o LIKE '%@%' THEN '${defaultEmpId}' ELSE o END
          ))
          FROM UNNEST(t."${item.col}") o
        )
        WHERE EXISTS (
          SELECT 1 FROM UNNEST(t."${item.col}") x WHERE x LIKE '%@%'
        );
      `;
      const res = await pool.query(query);
      console.log(` -> Updated ${res.rowCount} rows.`);
    }
    
    console.log('Migration completed successfully.');
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    pool.end();
  }
}

runMigration();
