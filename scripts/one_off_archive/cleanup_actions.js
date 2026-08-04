const fs = require('fs');
const path = require('path');

const actionsPath = path.join(__dirname, 'server', 'routes', 'actions.js');
let actions = fs.readFileSync(actionsPath, 'utf8');

actions = actions.replace(/const approvers = \[null, r\.tier_1_approval, r\.tier_2_approval, r\.tier_3_approval\];/g, 
`let approvers = [null];
      if (r.approval_flow && typeof r.approval_flow === 'string') {
        try {
          const fl = JSON.parse(r.approval_flow);
          if (fl.steps) fl.steps.forEach(s => approvers[s.level] = s.approver);
        } catch(e) {}
      } else if (r.approval_flow && r.approval_flow.steps) {
        r.approval_flow.steps.forEach(s => approvers[s.level] = s.approver);
      }`);

actions = actions.replace(/const emails = \[null, record\.tier_1_approval, record\.tier_2_approval, record\.tier_3_approval\];/g, 
`let emails = [null];
                  if (flow && flow.steps) {
                    flow.steps.forEach(s => emails[s.level] = s.approver);
                  }`);

actions = actions.replace(/if \(level === 1\) \{ newT1Status = 'Approved'; dateUpdates\.push\(\`tier_1_update_date = CURRENT_TIMESTAMP\`\); \}/g, '');
actions = actions.replace(/if \(level === 2\) \{ newT2Status = 'Approved'; dateUpdates\.push\(\`tier_2_update_date = CURRENT_TIMESTAMP\`\); \}/g, '');
actions = actions.replace(/if \(level === 3\) \{ newT3Status = 'Approved'; dateUpdates\.push\(\`tier_3_update_date = CURRENT_TIMESTAMP\`\); \}/g, '');

actions = actions.replace(/if \(level === 1\) \{ newT1Status = 'Rejected'; dateUpdates\.push\(\`tier_1_update_date = CURRENT_TIMESTAMP\`\); \}/g, '');
actions = actions.replace(/if \(level === 2\) \{ newT2Status = 'Rejected'; dateUpdates\.push\(\`tier_2_update_date = CURRENT_TIMESTAMP\`\); \}/g, '');
actions = actions.replace(/if \(level === 3\) \{ newT3Status = 'Rejected'; dateUpdates\.push\(\`tier_3_update_date = CURRENT_TIMESTAMP\`\); \}/g, '');

actions = actions.replace(/\`tier_1_status = \$2\`, \`tier_2_status = \$3\`, \`tier_3_status = \$4\`,/g, '');

actions = actions.replace(/tier_1_approval, tier_2_approval, tier_3_approval,/g, '');
actions = actions.replace(/requestData\.tier_1_approval \|\| null,\n\s*requestData\.tier_2_approval \|\| null,\n\s*requestData\.tier_3_approval \|\| null,/g, '');

fs.writeFileSync(actionsPath, actions);
console.log('Cleaned up actions.js');
