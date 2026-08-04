const fs = require('fs');
const path = require('path');

const crudPath = path.join(__dirname, 'server', 'routes', 'dynamic_crud.js');
let content = fs.readFileSync(crudPath, 'utf8');

content = content.replace(/const oldTier1Status = \(oldRecord\.tier_1_status \|\| 'Not started yet'\)\.toLowerCase\(\);\n\s*const isDraftOrRejected = \['draft', 'rejected'\]\.includes\(oldStatus\);\n\s*const isPendingApproval = \['submit', 'submitted', 'pending approval'\]\.includes\(oldStatus\);\n\s*const isTier1Approved = oldTier1Status\.startsWith\('approved'\);\n\s*const isEditableStatus = isDraftOrRejected \|\| \(isPendingApproval && !isTier1Approved\);/g,
`let isTier1Approved = false;
    if (oldRecord.approval_flow && typeof oldRecord.approval_flow === 'string') {
      try {
        const fl = JSON.parse(oldRecord.approval_flow);
        if (fl.steps && fl.steps.length > 0 && fl.steps[0].status.toLowerCase().startsWith('approved')) {
          isTier1Approved = true;
        }
      } catch(e) {}
    } else if (oldRecord.approval_flow && oldRecord.approval_flow.steps && oldRecord.approval_flow.steps.length > 0) {
      if (oldRecord.approval_flow.steps[0].status.toLowerCase().startsWith('approved')) {
        isTier1Approved = true;
      }
    }
    const isDraftOrRejected = ['draft', 'rejected'].includes(oldStatus);
    const isPendingApproval = ['submit', 'submitted', 'pending approval'].includes(oldStatus);
    const isEditableStatus = isDraftOrRejected || (isPendingApproval && !isTier1Approved);`);

fs.writeFileSync(crudPath, content);
console.log('Fixed oldTier1Status in dynamic_crud.js');
