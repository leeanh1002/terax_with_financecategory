const fs = require('fs');
const content = fs.readFileSync('server/routes/dynamic_crud.js', 'utf8');
const lines = content.split('\n');
lines.forEach((line, idx) => {
  if (line.includes('validateTableData')) {
    console.log(`${idx + 1}: ${line.trim()}`);
  }
});
