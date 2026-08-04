const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'server', 'helpers', 'fileStorageHelper.js');
let content = fs.readFileSync(filePath, 'utf8');

const regex = /const isDirectlyInvolved = \([\s\S]*?isInApprovalFlow\s*\);/;

const replacement = `let isTaggedInComment = false;
          if (targetRequest.request_id) {
            try {
              const tagRes = await pool.query(
                \`SELECT 1 FROM comment WHERE request = $1 AND LOWER(tag) LIKE LOWER($2) LIMIT 1\`,
                [targetRequest.request_id, \`%\${userEmpId}%\`]
              );
              if (tagRes.rows.length > 0) isTaggedInComment = true;
            } catch (err) {
              console.error('Error checking comment tags:', err);
            }
          }

          const isDirectlyInvolved = (
            userEmpId === requester || userEmpId === creator ||
            srOwnerArr.includes(userEmpId) || userEmpId === policyLead ||
            isInApprovalFlow || isTaggedInComment
          );`;

content = content.replace(regex, replacement);
fs.writeFileSync(filePath, content);
console.log('Fixed fileStorageHelper.js for tagged comment!');
