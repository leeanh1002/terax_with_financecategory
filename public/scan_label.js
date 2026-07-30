const fs = require('fs');
const content = fs.readFileSync('app.js', 'utf-8');
const lines = content.split('\n');
lines.forEach((line, i) => {
  if (line.includes('.label')) {
    console.log(`Line ${i + 1}: ${line}`);
  }
});
