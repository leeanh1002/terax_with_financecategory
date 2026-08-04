const fs = require('fs');
const path = require('path');

const fileStoragePath = path.join(__dirname, 'server', 'helpers', 'fileStorageHelper.js');
let fileStorage = fs.readFileSync(fileStoragePath, 'utf8');

fileStorage = fileStorage.replace(/const tier1 = targetRequest\.tier_1_approval \|\| '';\n\s*const tier2 = targetRequest\.tier_2_approval \|\| '';\n\s*const tier3 = targetRequest\.tier_3_approval \|\| '';\n\s*isApprover = \(tier1\.toLowerCase\(\) === userEmail \|\| tier2\.toLowerCase\(\) === userEmail \|\| tier3\.toLowerCase\(\) === userEmail\);/g, 
`if (targetRequest.approval_flow && typeof targetRequest.approval_flow === 'string') {
          try {
            const fl = JSON.parse(targetRequest.approval_flow);
            if (fl.steps) isApprover = fl.steps.some(s => s.approver && s.approver.toLowerCase() === userEmail.toLowerCase());
          } catch(e) {}
        } else if (targetRequest.approval_flow && targetRequest.approval_flow.steps) {
          isApprover = targetRequest.approval_flow.steps.some(s => s.approver && s.approver.toLowerCase() === userEmail.toLowerCase());
        }`);
fs.writeFileSync(fileStoragePath, fileStorage);

const notifPath = path.join(__dirname, 'server', 'helpers', 'notificationHelper.js');
let notif = fs.readFileSync(notifPath, 'utf8');
notif = notif.replace(/await notifyTier\(oldRecord \? oldRecord\.tier_1_status : null, newRecord\.tier_1_status, newRecord\.tier_1_approval, 'Tier 1'\);\n\s*await notifyTier\(oldRecord \? oldRecord\.tier_2_status : null, newRecord\.tier_2_status, newRecord\.tier_2_approval, 'Tier 2'\);\n\s*await notifyTier\(oldRecord \? oldRecord\.tier_3_status : null, newRecord\.tier_3_status, newRecord\.tier_3_approval, 'Tier 3'\);/g, 
`// Fallback logic for ticket, etc. But for request, handle approval flow
            if (tableName === 'request') {
              let flow = null;
              if (newRecord.approval_flow && typeof newRecord.approval_flow === 'string') {
                try { flow = JSON.parse(newRecord.approval_flow); } catch(e) {}
              } else {
                flow = newRecord.approval_flow;
              }
              if (flow && flow.steps) {
                 for (let i = 0; i < flow.steps.length; i++) {
                   const step = flow.steps[i];
                   const oldStep = (oldRecord && oldRecord.approval_flow && oldRecord.approval_flow.steps) ? oldRecord.approval_flow.steps[i] : null;
                   await notifyTier(oldStep ? oldStep.status : null, step.status, step.approver, 'Tier ' + (i+1));
                 }
              }
            } else {
              await notifyTier(oldRecord ? oldRecord.tier_1_status : null, newRecord.tier_1_status, newRecord.tier_1_approval, 'Tier 1');
              await notifyTier(oldRecord ? oldRecord.tier_2_status : null, newRecord.tier_2_status, newRecord.tier_2_approval, 'Tier 2');
              await notifyTier(oldRecord ? oldRecord.tier_3_status : null, newRecord.tier_3_status, newRecord.tier_3_approval, 'Tier 3');
            }`);
fs.writeFileSync(notifPath, notif);

const myViewsPath = path.join(__dirname, 'server', 'routes', 'myViews.js');
let myViews = fs.readFileSync(myViewsPath, 'utf8');
myViews = myViews.replace(/LOWER\(r\.tier_1_approval\) = LOWER\(\$1\)\n\s*OR \(LOWER\(r\.tier_2_approval\) = LOWER\(\$1\) AND COALESCE\(LOWER\(r\.tier_1_status\), ''\) != 'rejected'\)\n\s*OR \(LOWER\(r\.tier_3_approval\) = LOWER\(\$1\) AND COALESCE\(LOWER\(r\.tier_1_status\), ''\) != 'rejected' AND COALESCE\(LOWER\(r\.tier_2_status\), ''\) != 'rejected'\)/g, 
`EXISTS (SELECT 1 FROM jsonb_array_elements(r.approval_flow->'steps') AS step WHERE LOWER(step->>'approver') = LOWER($1))`);

myViews = myViews.replace(/AND \(r\.tier_1_approval IS NULL OR r\.tier_1_approval = '' OR r\.tier_1_status IN \('Approved', 'approved'\)\)\n\s*AND \(r\.tier_2_approval IS NULL OR r\.tier_2_approval = '' OR r\.tier_2_status IN \('Approved', 'approved'\)\)\n\s*AND \(r\.tier_3_approval IS NULL OR r\.tier_3_approval = '' OR r\.tier_3_status IN \('Approved', 'approved'\)\)/g, 
`AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(r.approval_flow->'steps') AS step WHERE step->>'status' NOT IN ('Approved', 'approved', 'Not started yet'))`);
fs.writeFileSync(myViewsPath, myViews);

const validationPath = path.join(__dirname, 'server', 'helpers', 'validation.js');
let valid = fs.readFileSync(validationPath, 'utf8');
valid = valid.replace(/tier_1_approval: z\.string\(\)\.optional\(\)\.nullable\(\),\n\s*tier_1_status: z\.string\(\)\.optional\(\)\.nullable\(\),\n\s*tier_1_update_date: z\.string\(\)\.optional\(\)\.nullable\(\),\n\s*tier_2_approval: z\.string\(\)\.optional\(\)\.nullable\(\),\n\s*tier_2_status: z\.string\(\)\.optional\(\)\.nullable\(\),\n\s*tier_2_update_date: z\.string\(\)\.optional\(\)\.nullable\(\),\n\s*tier_3_approval: z\.string\(\)\.optional\(\)\.nullable\(\),\n\s*tier_3_status: z\.string\(\)\.optional\(\)\.nullable\(\),\n\s*tier_3_update_date: z\.string\(\)\.optional\(\)\.nullable\(\),/g, '');
fs.writeFileSync(validationPath, valid);

const crudPath = path.join(__dirname, 'server', 'routes', 'dynamic_crud.js');
let crud = fs.readFileSync(crudPath, 'utf8');
crud = crud.replace(/const tier1 = \(targetRequest\.tier_1_approval \|\| ''\)\.toLowerCase\(\);\n\s*const tier2 = \(targetRequest\.tier_2_approval \|\| ''\)\.toLowerCase\(\);\n\s*const tier3 = \(targetRequest\.tier_3_approval \|\| ''\)\.toLowerCase\(\);/g, '');
fs.writeFileSync(crudPath, crud);

console.log('Fixed other files');
