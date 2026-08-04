const fs = require('fs');
const path = require('path');

const files = [
  path.join(__dirname, 'server', 'routes', 'dynamic_crud.js'),
  path.join(__dirname, 'server', 'helpers', 'fileStorageHelper.js')
];

for (const filePath of files) {
  let content = fs.readFileSync(filePath, 'utf8');
  content = content.replace(
    /SELECT 1 FROM comment WHERE request = \$1 AND LOWER\(tag\) LIKE LOWER\(\$2\) LIMIT 1/g,
    'SELECT 1 FROM comment WHERE request::text = $1::text AND LOWER(tag) LIKE LOWER($2) LIMIT 1'
  );
  fs.writeFileSync(filePath, content);
}
console.log('Fixed text=integer error in comment tag checks!');
