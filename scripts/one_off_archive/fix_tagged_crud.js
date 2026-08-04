const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'server', 'routes', 'dynamic_crud.js');
let content = fs.readFileSync(filePath, 'utf8');

const regex = /const isDirectlyInvolved = \([\s\S]*?isInApprovalFlow\s*\);/;

const replacement = `let isTaggedInComment = false;
          if (targetRequest.request_id) {
            try {
              const tagRes = await pool.query(
                \`SELECT 1 FROM comment WHERE request = $1 AND LOWER(tag) LIKE LOWER($2) LIMIT 1\`,
                [targetRequest.request_id, \`%\${userEmployeeId}%\`]
              );
              if (tagRes.rows.length > 0) isTaggedInComment = true;
            } catch (err) {
              console.error('Error checking comment tags:', err);
            }
          }

          const isDirectlyInvolved = (
            userEmployeeId === requester || userEmployeeId === creator ||
            srOwnerArr.includes(userEmployeeId) || userEmployeeId === policyLead ||
            isInApprovalFlow || isTaggedInComment
          );`;

content = content.replace(regex, replacement);
fs.writeFileSync(filePath, content);
console.log('Fixed dynamic_crud.js for tagged comment!');
