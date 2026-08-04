const fs = require('fs');
const path = require('path');

const appPath = path.join(__dirname, 'server', '..', 'public', 'app.js');
let appStr = fs.readFileSync(appPath, 'utf8');

const insertBackfill = `
    // BACKFILL TIER 1, 2, 3 FROM JSONB FOR BACKWARD COMPATIBILITY
    if (record.approval_flow && record.approval_flow.steps && record.approval_flow.steps.length > 0) {
      record.approval_flow.steps.forEach(step => {
         const tier = step.level;
         const approverId = step.approver;
         let approverName = approverId;
         if (approverId && window.employeeList) {
             const emp = window.employeeList.find(e => e.employee_id === approverId || e.email === approverId);
             if (emp) approverName = emp.full_name;
         }
         record[\`tier_\${tier}_approval\`] = approverName;
         record[\`tier_\${tier}_status\`] = step.status;
         record[\`tier_\${tier}_update_date\`] = step.action_date ? new Date(step.action_date).toLocaleString() : '';
      });
    }
    
    const auditKeys = ['created_by', 'created_date', 'updated_by', 'updated_date'];
`;

appStr = appStr.replace(/const auditKeys = \['created_by', 'created_date', 'updated_by', 'updated_date'\];/g, insertBackfill);

fs.writeFileSync(appPath, appStr);

console.log('Frontend backward compatibility restored!');
