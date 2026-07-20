const fs = require('fs');
const content = fs.readFileSync('public/app.js', 'utf8');
const lines = content.split('\n');
const query = process.argv[2] || 'submit';
console.log(`Searching for "${query}":`);
let count = 0;
lines.forEach((line, index) => {
  if (line.toLowerCase().includes(query.toLowerCase())) {
    console.log(`${index + 1}: ${line.trim()}`);
    count++;
    if (count > 50) {
      console.log('... truncated after 50 matches ...');
      process.exit(0);
    }
  }
});
console.log(`Total matches: ${count}`);
