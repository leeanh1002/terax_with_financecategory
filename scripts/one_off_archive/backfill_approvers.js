const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://teraxadmin:TeraX123!%40%23@10.91.1.51:30543/crcdevdb' });

async function backfillApprovers() {
  try {
    const reqRes = await pool.query("SELECT request_id, request_type, requester, approval_flow FROM request WHERE approval_flow IS NOT NULL");
    
    let updatedCount = 0;
    for (const row of reqRes.rows) {
      if (!row.approval_flow || typeof row.approval_flow !== 'object' || !row.approval_flow.steps) continue;
      let flow = row.approval_flow;
      let needsUpdate = false;

      // Check if any step is missing approver
      if (flow.steps.some(s => !s.approver)) {
        // Fetch policy
        const policyRes = await pool.query(
          'SELECT tier1_approval, tier2_approval, tier3_approval FROM policy_and_program WHERE policy_id = $1 OR policy_name = $1',
          [row.request_type]
        );
        if (policyRes.rows.length > 0) {
          const policy = policyRes.rows[0];
          let t1Config = policy.tier1_approval;
          let resolvedT1 = null;

          if (t1Config) {
            if (t1Config.toLowerCase() === 'direct manager') {
              const empRes = await pool.query('SELECT direct_manager FROM employee WHERE email = $1 OR employee_id = $1', [row.requester]);
              if (empRes.rows.length > 0 && empRes.rows[0].direct_manager) {
                resolvedT1 = empRes.rows[0].direct_manager;
              }
            } else {
              resolvedT1 = t1Config;
            }
          }

          for (let i = 0; i < flow.steps.length; i++) {
            const step = flow.steps[i];
            if (!step.approver) {
              if (step.level === 1) step.approver = resolvedT1;
              if (step.level === 2) step.approver = policy.tier2_approval;
              if (step.level === 3) step.approver = policy.tier3_approval;
              needsUpdate = true;
            }
          }
        }
      }

      if (needsUpdate) {
        await pool.query("UPDATE request SET approval_flow = $1 WHERE request_id = $2", [JSON.stringify(flow), row.request_id]);
        updatedCount++;
      }
    }
    console.log('Backfilled approvers for ' + updatedCount + ' requests.');
  } catch (e) {
    console.error(e);
  } finally {
    pool.end();
  }
}

backfillApprovers();
