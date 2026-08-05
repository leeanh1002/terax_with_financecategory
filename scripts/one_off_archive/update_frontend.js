const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, 'server', '..', 'public', 'config.js');
let configStr = fs.readFileSync(configPath, 'utf8');

const regex = /\{\s*section:\s*'approval status'\s*\},[\s\S]*?(?=\{\s*section:\s*'process information'\s*\})/g;

configStr = configStr.replace(regex, `{ section: 'approval status' },
      { key: 'approval_flow', label: 'Approval Status', type: 'approval_flow_widget', full: true, optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      `);

fs.writeFileSync(configPath, configStr);

const appPath = path.join(__dirname, 'server', '..', 'public', 'app.js');
let appStr = fs.readFileSync(appPath, 'utf8');

const insertWidget = `
      } else if (fieldCfg && fieldCfg.type === 'approval_flow_widget' || row.key === 'approval_flow') {
        let flowObj = null;
        try {
          if (typeof val === 'string') {
            flowObj = JSON.parse(val);
          } else if (val && typeof val === 'object') {
            flowObj = val;
          }
        } catch(e){}

        if (!flowObj || !flowObj.steps || flowObj.steps.length === 0) {
          valHTML = \`<span style="color: #94A3B8; font-style: italic;">Không có luồng duyệt</span>\`;
        } else {
          let stepsHTML = '';
          flowObj.steps.forEach(step => {
            const approverName = resolveLookupValue(moduleKey, 'approval_flow', step.approver) || step.approver || 'System';
            const stepStatus = step.status || 'Pending';
            let statusColor = '#6B7280';
            if (stepStatus.toLowerCase() === 'approved') statusColor = '#10B981';
            else if (stepStatus.toLowerCase() === 'rejected') statusColor = '#EF4444';
            else if (stepStatus.toLowerCase() === 'pending approval') statusColor = '#F59E0B';

            let dateHtml = step.action_date ? \`<div style="font-size: 11px; color: #6B7280; margin-top: 4px;">\${new Date(step.action_date).toLocaleString()}</div>\` : '';

            stepsHTML += \`
              <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 4px; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">
                <div style="font-size: 12px; font-weight: 600; color: #475569; text-transform: uppercase;">Tier \${step.level} Approver</div>
                <div style="font-size: 14px; font-weight: 500; color: #1E293B;">\${escapeHTML(approverName)}</div>
                <div style="display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 600; background: \${statusColor}15; color: \${statusColor}; align-self: flex-start; margin-top: 4px;">\${escapeHTML(stepStatus)}</div>
                \${dateHtml}
              </div>
            \`;
          });
          valHTML = \`<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; width: 100%;">\${stepsHTML}</div>\`;
        }`;

appStr = appStr.replace(/} else if \(\(fieldCfg && fieldCfg\.type === 'file'\) \|\| row\.key === 'file'\) \{/g, insertWidget + '\n      } else if ((fieldCfg && fieldCfg.type === \'file\') || row.key === \'file\') {');

fs.writeFileSync(appPath, appStr);

console.log('Frontend updated!');
