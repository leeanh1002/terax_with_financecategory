const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'server', 'routes', 'dynamic_crud.js');
let content = fs.readFileSync(filePath, 'utf8');

const replacement = `
          let isInApprovalFlow = false;
          if (targetRequest.approval_flow && Array.isArray(targetRequest.approval_flow.steps)) {
            isInApprovalFlow = targetRequest.approval_flow.steps.some(step => 
              step.approver && step.approver.toLowerCase() === userEmployeeId
            );
          }

          const isDirectlyInvolved = (
            userEmployeeId === requester || userEmployeeId === creator ||
            srOwnerArr.includes(userEmployeeId) || userEmployeeId === policyLead ||
            isInApprovalFlow
          );`;

content = content.replace(/const isDirectlyInvolved = \([\s\S]*?\(tier3 && userEmployeeId === tier3\)\s*\);/, replacement);

fs.writeFileSync(filePath, content);
console.log('Fixed dynamic_crud.js');
