const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'server', 'helpers', 'fileStorageHelper.js');
let content = fs.readFileSync(filePath, 'utf8');

const regex = /const tier1 = targetRequest\.tier_1_approval \|\| '';\s*const tier2 = targetRequest\.tier_2_approval \|\| '';\s*const tier3 = targetRequest\.tier_3_approval \|\| '';\s*const isDirectlyInvolved = \([\s\S]*?\(tier3 && userEmpId === tier3\)\s*\);/;

const replacement = `          let isInApprovalFlow = false;
          if (targetRequest.approval_flow && Array.isArray(targetRequest.approval_flow.steps)) {
            isInApprovalFlow = targetRequest.approval_flow.steps.some(step => 
              step.approver && step.approver === userEmpId
            );
          }
          const isDirectlyInvolved = (
            userEmpId === requester || userEmpId === creator ||
            srOwnerArr.includes(userEmpId) || userEmpId === policyLead ||
            isInApprovalFlow
          );`;

content = content.replace(regex, replacement);
fs.writeFileSync(filePath, content);
console.log('Fixed fileStorageHelper.js');
