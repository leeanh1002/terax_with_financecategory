const fs = require('fs');
const path = require('path');

const crudPath = path.join(__dirname, 'server', 'routes', 'dynamic_crud.js');
let content = fs.readFileSync(crudPath, 'utf8');

content = content.replace(/\} else if \(tableName === 'ticket' \|\| tableName === 'request'\) \{/g, `} else if (tableName === 'ticket') {`);
content = content.replace(/} else if \(hasRequestCol\) \{\n\s*whereClauses\.push\(`\("\$\{tableName\}"\."request" IN \(SELECT "request_id" FROM "request" WHERE "subdomain" = \$\$\{valIdx\} OR "subdomain" IS NULL OR "subdomain" = ''\)\)`\);\n\s*values\.push\(requestHost\);\n\s*valIdx\+\+;\n\s*\}/g, '}');

content = content.replace(/if \(tableName === 'ticket' \|\| tableName === 'request'\) \{/g, `if (tableName === 'ticket') {`);

fs.writeFileSync(crudPath, content);
console.log('Removed request subdomain references in dynamic_crud.js');
