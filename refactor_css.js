const fs = require('fs');
const path = require('path');

const cssPath = path.join(__dirname, 'public', 'style.css');
let css = fs.readFileSync(cssPath, 'utf8');

// Replace orange focus ring with grey focus ring
css = css.replace(/rgba\(249,\s*115,\s*22,\s*\.12\)/g, 'rgba(156, 163, 175, .2)');

// Change button and input font-size
// Often they are 14px or 13px. 
// I'll ensure any border: 1px solid var(--accent-orange) on inputs/actions becomes grey.
css = css.replace(/var\(--accent-orange\)/g, '#d1d5db');

fs.writeFileSync(cssPath, css, 'utf8');
console.log('Successfully updated style.css focus rings and borders');
