const fs = require('fs');
const path = require('path');

function refactorFile(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');

    // 1. Array fallbacks
    content = content.replace(/\[u\.employee_id,\s*u\.email,\s*u\.username\]/g, '[u.employee_id]');
    content = content.replace(/\[user\.employee_id,\s*user\.email,\s*user\.username\]/g, '[user.employee_id]');
    content = content.replace(/\[user\.employee_id,\s*user\.email,\s*user\.username,\s*user\.full_name\]/g, '[user.employee_id]');
    content = content.replace(/\[userEmployeeId,\s*req\.user\.email,\s*req\.user\.username,\s*req\.user\.full_name\]/g, '[userEmployeeId]');

    // 2. OR fallbacks
    content = content.replace(/\(user\.employee_id\s*\|\|\s*user\.email\)/g, 'user.employee_id');
    content = content.replace(/user\.employee_id\s*\|\|\s*user\.email/g, 'user.employee_id');
    content = content.replace(/user\.email\s*\|\|\s*user\.employee_id/g, 'user.employee_id');

    // 3. Comparisons and variables
    content = content.replace(/u\.email\.toLowerCase\(\)/g, 'u.employee_id.toLowerCase()');
    content = content.replace(/user\.email\.toLowerCase\(\)/g, 'user.employee_id.toLowerCase()');
    content = content.replace(/normalizeEmail\(user\.email\)/g, '(user.employee_id || "").toLowerCase()');
    content = content.replace(/normalizeEmail\(u\.email\)/g, '(u.employee_id || "").toLowerCase()');
    content = content.replace(/includes\(user\.email\)/g, 'includes(user.employee_id)');

    // 4. Assignments
    content = content.replace(/by:\s*user\.email/g, 'by: user.employee_id');
    content = content.replace(/sr_creater:\s*user\.email/g, 'sr_creater: user.employee_id');
    content = content.replace(/requester:\s*user\.email/g, 'requester: user.employee_id');
    content = content.replace(/created_by:\s*user\.email/g, 'created_by: user.employee_id');
    content = content.replace(/updated_by:\s*user\.email/g, 'updated_by: user.employee_id');
    
    // 5. Array binds
    content = content.replace(/\[record_id,\s*user\.email\]/g, '[record_id, user.employee_id]');
    content = content.replace(/\[record\.request_id,\s*user\.email\]/g, '[record.request_id, user.employee_id]');

    // 6. Template literals / logs
    content = content.replace(/user=\$\{user\.email\}/g, 'user=${user.employee_id}');
    content = content.replace(/user:\s*user\.email/g, 'user: user.employee_id');

    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Refactored ' + filePath);
}

refactorFile(path.join(__dirname, 'server/routes/actions.js'));
refactorFile(path.join(__dirname, 'server/routes/dynamic_crud.js'));

console.log('Done refactoring!');
