const fs = require('fs');
const path = require('path');

const myViewsPath = path.join(__dirname, 'server', 'routes', 'myViews.js');
let content = fs.readFileSync(myViewsPath, 'utf8');

const regex = /WHERE r\.sr_status IN \('Processing', 'Pending Approval'\)[\s\S]*?AND \([\s\S]*?EXISTS \(SELECT 1 FROM jsonb_array_elements\(r\.approval_flow->'steps'\) AS step WHERE LOWER\(step->>'approver'\) = LOWER\(\$1\) AND step->>'status' = 'Pending Approval'\)[\s\S]*?\)/;

const replacement = `WHERE r.sr_status != 'Draft'
          \${isSuperAdmin ? '' : 'AND r.deleted_at IS NULL'}
          AND EXISTS (SELECT 1 FROM jsonb_array_elements(r.approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = LOWER($1))`;

content = content.replace(regex, replacement);
fs.writeFileSync(myViewsPath, content);
console.log('Fixed my-approval query!');
