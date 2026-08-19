const fs = require('fs');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// Fix isEdit reference error in buildFormHTML
appJs = appJs.replace(/if \(moduleKey === 'request' && !isEdit && hasAssignTask\)/g, "if (moduleKey === 'request' && hasAssignTask)");

// Fix corrupted text in wizard
appJs = appJs.replace(/<div id="wizard-detail" class="wizard-content" style="display:none;"><div style="padding: 16px; text-align: center; color: #6b7280; font-style: italic;">Request Detail feature will be updated in the next version.<\/div><\/div>/g, '<div id="wizard-detail" class="wizard-content" style="display:none;"><div style="padding: 16px; text-align: center; color: #6b7280; font-style: italic;">Tính năng Request Detail sẽ được cập nhật ở phiên bản sau.</div></div>');

fs.writeFileSync('public/app.js', appJs);
console.log('Fixed wizard text and isEdit reference');
