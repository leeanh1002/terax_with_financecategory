const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const res = await pool.query(`
    SELECT policy_id, policy_name, approval_level, tier1_approval, tier2_approval, tier3_approval 
    FROM policy_and_program 
    ORDER BY policy_name ASC
  `);
  
  console.log('Total processes:', res.rows.length);
  
  const lessThan3 = res.rows.filter(r => {
    const lvl = (r.approval_level || '').toLowerCase();
    // If it contains "tier 3", it's equal to 3. If it contains "tier 1", "tier 2", or "tier 0" (or is null/empty), it's < 3.
    // Wait, let's look at all of them, but specifically highlight < 3.
    return lvl.includes('tier 0') || lvl.includes('tier 1') || lvl.includes('tier 2') || !lvl;
  });

  console.log('\n--- Processes with Approval Tier < 3 ---');
  lessThan3.forEach(r => {
    console.log(`ID: ${r.policy_id} | Name: ${r.policy_name} | Approval Level: ${r.approval_level} | T1: ${r.tier1_approval} | T2: ${r.tier2_approval} | T3: ${r.tier3_approval}`);
  });

  await pool.end();
}

main().catch(console.error);
