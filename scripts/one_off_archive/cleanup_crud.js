const fs = require('fs');
const path = require('path');

const crudPath = path.join(__dirname, 'server', 'routes', 'dynamic_crud.js');
let content = fs.readFileSync(crudPath, 'utf8');

// Replace tier engineer resolve
content = content.replace(/if \(policy\.tier_2_engineer\) data\.tier_2_approval = policy\.tier_2_engineer;\n\s*if \(policy\.tier_3_engineer\) data\.tier_3_approval = policy\.tier_3_engineer;/g, '');
content = content.replace(/data\.tier_1_approval = t1_eng;/g, '');
content = content.replace(/const engineer = i === 1 \? data\.tier_1_approval : \(i === 2 \? data\.tier_2_approval : data\.tier_3_approval\);/g, `const engineer = i === 1 ? t1_eng : (i === 2 ? policy.tier_2_engineer : policy.tier_3_engineer);`);

// Replace RLS conditions for tier_x_approval
content = content.replace(/LOWER\(COALESCE\("?request"?\."?tier_1_approval"?, ''\)\) = \$\$\{valIdx\} OR\n\s*LOWER\(COALESCE\("?request"?\."?tier_2_approval"?, ''\)\) = \$\$\{valIdx\} OR\n\s*LOWER\(COALESCE\("?request"?\."?tier_3_approval"?, ''\)\) = \$\$\{valIdx\}/g,
`EXISTS (SELECT 1 FROM jsonb_array_elements("request".approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = \$\${valIdx})`);

content = content.replace(/LOWER\(COALESCE\(tier_1_approval, ''\)\) = \$\$\{valIdx\} OR\n\s*LOWER\(COALESCE\(tier_2_approval, ''\)\) = \$\$\{valIdx\} OR\n\s*LOWER\(COALESCE\(tier_3_approval, ''\)\) = \$\$\{valIdx\}/g,
`EXISTS (SELECT 1 FROM jsonb_array_elements(approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = \$\${valIdx})`);

// Replace JOINs for tier names
content = content.replace(/, e3\.full_name as tier_1_approval_name, e4\.full_name as tier_2_approval_name, e5\.full_name as tier_3_approval_name/g, '');
content = content.replace(/LEFT JOIN "employee" e3 ON r\.tier_1_approval = e3\.employee_id OR LOWER\(r\.tier_1_approval\) = LOWER\(e3\.email\)\n\s*LEFT JOIN "employee" e4 ON r\.tier_2_approval = e4\.employee_id OR LOWER\(r\.tier_2_approval\) = LOWER\(e4\.email\)\n\s*LEFT JOIN "employee" e5 ON r\.tier_3_approval = e5\.employee_id OR LOWER\(r\.tier_3_approval\) = LOWER\(e5\.email\)/g, '');

// Replace manual permission checking
content = content.replace(/const tier1 = \(targetRequest\.tier_1_approval \|\| ''\)\.toLowerCase\(\);\n\s*const tier2 = \(targetRequest\.tier_2_approval \|\| ''\)\.toLowerCase\(\);\n\s*const tier3 = \(targetRequest\.tier_3_approval \|\| ''\)\.toLowerCase\(\);\n\s*isApprover = \(tier1 === userEmployeeId \|\| tier2 === userEmployeeId \|\| tier3 === userEmployeeId\);/g,
`if (targetRequest.approval_flow && typeof targetRequest.approval_flow === 'string') {
            try {
              const fl = JSON.parse(targetRequest.approval_flow);
              if (fl.steps) isApprover = fl.steps.some(s => s.approver && s.approver.toLowerCase() === userEmployeeId);
            } catch(e) {}
          } else if (targetRequest.approval_flow && targetRequest.approval_flow.steps) {
            isApprover = targetRequest.approval_flow.steps.some(s => s.approver && s.approver.toLowerCase() === userEmployeeId);
          }`);

// Replace columns in skip array
content = content.replace(/'tier_1_approval', 'tier_1_status', 'tier_1_update_date',\n\s*'tier_2_approval', 'tier_2_status', 'tier_2_update_date',\n\s*'tier_3_approval', 'tier_3_status', 'tier_3_update_date',/g, '');

fs.writeFileSync(crudPath, content);
console.log('Cleaned up dynamic_crud.js');
