const fs = require('fs');
const path = require('path');

const requestModelPath = path.join(__dirname, 'server', 'models', 'requestModel.js');
let requestModel = fs.readFileSync(requestModelPath, 'utf8');

// Replace getMyApprovals
requestModel = requestModel.replace(/static async getMyApprovals\(userEmpId\) \{[\s\S]*?return result\.rows;\n  \}/, 
`static async getMyApprovals(userEmpId) {
    const query = \`
      SELECT * FROM request
      WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements(approval_flow->'steps') AS step
        WHERE LOWER(step->>'approver') = LOWER($1)
          AND step->>'status' = 'Pending Approval'
      )
    \`;
    const result = await pool.query(query, [userEmpId]);
    return result.rows;
  }`);

// Replace resolveApprovals parts
requestModel = requestModel.replace(/if \(t1Config\) \{[\s\S]*?data\.tier_1_approval = t1Config;\n        \}\n      \}/, 
`let resolvedT1 = null;
      if (t1Config) {
        if (t1Config.toLowerCase() === 'direct manager') {
          const empRes = await client.query(
            'SELECT direct_manager FROM employee WHERE LOWER(email) = LOWER($1) OR LOWER(employee_id) = LOWER($1)',
            [data.requester]
          );
          if (empRes.rows.length > 0 && empRes.rows[0].direct_manager) {
            resolvedT1 = empRes.rows[0].direct_manager;
          }
        } else {
          resolvedT1 = t1Config;
        }
      }`);

requestModel = requestModel.replace(/const steps = \[\];\n      for \(let i = 1; i <= max_tiers; i\+\+\) \{[\s\S]*?\}\n      \}/, 
`const steps = [];
      for (let i = 1; i <= max_tiers; i++) {
        let approver = null;
        if (i === 1) approver = resolvedT1;
        if (i === 2) approver = policy.tier2_approval;
        if (i === 3) approver = policy.tier3_approval;
        steps.push({
          level: i,
          status: 'Not started yet',
          action_by: null,
          action_date: null,
          approver: approver
        });
      }`);

fs.writeFileSync(requestModelPath, requestModel);
console.log('Updated requestModel.js');

const actionsPath = path.join(__dirname, 'server', 'routes', 'actions.js');
let actions = fs.readFileSync(actionsPath, 'utf8');

// Replace tier status in queries
actions = actions.replace(/tier_1_status = 'Pending Approval', tier_2_status = 'Not started yet', tier_3_status = 'Not started yet', /g, '');
actions = actions.replace(/tier_1_status = 'Not started yet', tier_2_status = 'Not started yet', tier_3_status = 'Not started yet',/g, '');

// approve logic
actions = actions.replace(/let emails = \[null, record\.tier_1_approval, record\.tier_2_approval, record\.tier_3_approval\];/g, 
`let emails = [null];
        if (flow && flow.steps) {
          flow.steps.forEach(s => emails[s.level] = s.approver);
        }`);

actions = actions.replace(/let newT1Status = record\.tier_1_status, newT2Status = record\.tier_2_status, newT3Status = record\.tier_3_status;\n/g, '');

actions = actions.replace(/let updateClauses = \[\`tier_1_status = \$2\`, \`tier_2_status = \$3\`, \`tier_3_status = \$4\`, \`approval_flow = \$5\`, \`updated_by = \$6\`\];/g, 
`let updateClauses = [\`approval_flow = $2\`, \`updated_by = $3\`];`);

actions = actions.replace(/client\.query\(\n\s*\`UPDATE request SET \$\{updateClauses\.join\(\', \'\)\}([\s\S]*?)\[record_id, newT1Status, newT2Status, newT3Status, JSON\.stringify\(flow\), user\.employee_id \|\| user\.email(.*?)\]\n/g, 
`client.query(
          \`UPDATE request SET \${updateClauses.join(', ')}$1,
          [record_id, JSON.stringify(flow), user.employee_id || user.email$2]
`);

actions = actions.replace(/client\.query\(\n\s*\`UPDATE request SET \$\{updateClauses\.join\(\', \'\)\}([\s\S]*?)\[record_id, newT1Status, newT2Status, newT3Status, JSON\.stringify\(flow\), user\.email(.*?)\]\n/g, 
`client.query(
          \`UPDATE request SET \${updateClauses.join(', ')}$1,
          [record_id, JSON.stringify(flow), user.employee_id || user.email$2]
`);

actions = actions.replace(/\`tier_1_status = \$2\`, \`tier_2_status = \$3\`, \`tier_3_status = \$4\`,\n/g, '');
actions = actions.replace(/\`approval_flow = \$5\`, \`sr_status = 'Rejected'\`, \`updated_by = \$6\`,/g, 
`\`approval_flow = $2\`, \`sr_status = 'Rejected'\`, \`updated_by = $3\`,`);

actions = actions.replace(/\[record_id, newT1Status, newT2Status, newT3Status, JSON\.stringify\(flow\), user\.email/g, 
`[record_id, JSON.stringify(flow), user.employee_id || user.email`);
actions = actions.replace(/\[record_id, newT1Status, newT2Status, newT3Status, JSON\.stringify\(flow\), user\.employee_id \|\| user\.email/g, 
`[record_id, JSON.stringify(flow), user.employee_id || user.email`);


actions = actions.replace(/tier_1_status: 'Pending Approval',\n\s*tier_2_status: 'Not started yet',\n\s*tier_3_status: 'Not started yet',/g, '');
actions = actions.replace(/sr_status, tier_1_status, tier_2_status, tier_3_status, process_status/g, 'sr_status, process_status');
actions = actions.replace(/requestData\.tier_1_status,\n\s*requestData\.tier_2_status,\n\s*requestData\.tier_3_status,/g, '');
actions = actions.replace(/user: user\.email/g, 'user: (user.employee_id || user.email)');

fs.writeFileSync(actionsPath, actions);
console.log('Updated actions.js');
