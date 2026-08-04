const fs = require('fs');
const path = require('path');

const myViewsPath = path.join(__dirname, 'server', 'routes', 'myViews.js');
let myViews = fs.readFileSync(myViewsPath, 'utf8');

myViews = myViews.replace(
  /AND EXISTS \(SELECT 1 FROM jsonb_array_elements\(r\.approval_flow->'steps'\) AS step WHERE LOWER\(step->>'approver'\) = LOWER\(\$1\)\)\n\s*AND NOT EXISTS \(SELECT 1 FROM jsonb_array_elements\(r\.approval_flow->'steps'\) AS step WHERE step->>'status' NOT IN \('Approved', 'approved', 'Not started yet'\)\)/g,
  `AND EXISTS (SELECT 1 FROM jsonb_array_elements(r.approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = LOWER($1) AND step->>'status' = 'Pending Approval')`
);

myViews = myViews.replace(
  /EXISTS \(SELECT 1 FROM jsonb_array_elements\(r\.approval_flow->'steps'\) AS step WHERE LOWER\(step->>'approver'\) = LOWER\(\$1\)\)/g,
  `EXISTS (SELECT 1 FROM jsonb_array_elements(r.approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = LOWER($1) AND step->>'status' = 'Pending Approval')`
);

fs.writeFileSync(myViewsPath, myViews);
console.log('Fixed myViews.js');
