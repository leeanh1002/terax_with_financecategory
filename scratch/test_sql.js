const pool = require('../server/db');

async function run() {
  try {
    const tableName = 'mtr';
    const userEmail = 'tuanh.ha@mps-asia.com';
    const whereClauses = [];
    const values = [];
    let valIdx = 1;
    
    // deleted_at check
    whereClauses.push(`"${tableName}"."deleted_at" IS NULL`);

    // Add where clause for account=703 (from req.query)
    whereClauses.push(`"${tableName}"."account" = $${valIdx}`);
    values.push('703');
    valIdx++;

    // Row-level security check from dynamic_crud.js
    whereClauses.push(`(
      LOWER("${tableName}"."request") IN (
        SELECT LOWER(request_id)
        FROM "request"
        WHERE
          LOWER(requester) = $${valIdx} OR
          LOWER(sr_creater) = $${valIdx} OR
          $${valIdx} = ANY(SELECT LOWER(x) FROM UNNEST(sr_owner) x) OR
          LOWER(policy_lead) = $${valIdx} OR
          LOWER(COALESCE(tier_1_approval, '')) = $${valIdx} OR
          LOWER(COALESCE(tier_2_approval, '')) = $${valIdx} OR
          LOWER(COALESCE(tier_3_approval, '')) = $${valIdx} OR
          EXISTS (SELECT 1 FROM "employee" mgr WHERE LOWER(mgr.email) = $${valIdx} AND LOWER(mgr.email) = (SELECT LOWER(emp.direct_manager) FROM "employee" emp WHERE LOWER(emp.email) = ANY(SELECT LOWER(x) FROM UNNEST(sr_owner) x) LIMIT 1))
      ) OR EXISTS (
        SELECT 1 FROM "account" acc
        WHERE acc.account_id = "${tableName}"."account" AND (
          string_to_array(REPLACE(REPLACE(LOWER(COALESCE(acc.finance_control, '')), ' ', ''), '@mps-aisa.com', '@mps-asia.com'), ',') @> ARRAY[$${valIdx}] OR
          string_to_array(REPLACE(REPLACE(LOWER(COALESCE(acc.transaction_managed_by, '')), ' ', ''), '@mps-aisa.com', '@mps-asia.com'), ',') @> ARRAY[$${valIdx}]
        )
      )
    )`);
    values.push(userEmail);
    valIdx++;

    const baseTableOrCTE = `(
      SELECT m.*, mc.company_shortname as company_id,
        acc.currency, acc.account_number, acc.account_status as account_status,
        m.amount * COALESCE(m.exchange_rate, acc.exchange_rate, 1) as value_in_base_currency,
        (SELECT p.payment_id FROM "payment" p WHERE p.transaction_id = m.transaction_id LIMIT 1) as payment_id
      FROM "mtr" m
      LEFT JOIN "account" acc ON m.account = acc.account_id
      LEFT JOIN "my_company" mc ON acc.company_entity = mc.my_company_id
    ) as "${tableName}"`;

    const whereStr = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const query = `SELECT * FROM ${baseTableOrCTE} ${whereStr} LIMIT 10`;

    console.log("SQL Query:", query);
    console.log("Values:", values);

    const res = await pool.query(query, values);
    console.log("Result rows count:", res.rows.length);
  } catch (e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
run();
