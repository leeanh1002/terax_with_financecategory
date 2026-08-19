const fs = require('fs');

// Fix index.html
let html = fs.readFileSync('public/index.html', 'utf8');
// Remove tabs-bar
html = html.replace(/<div class="tabs-bar" id="tabs-bar"[^>]*><\/div>/, '');
// Change orange icons to muted
html = html.replace(/color:#fbbf24;/g, 'color:var(--text-muted);');
fs.writeFileSync('public/index.html', html);

// Fix app.js
let appJs = fs.readFileSync('public/app.js', 'utf8');
appJs = appJs.replace(/getElementById\('tabs-bar'\)/g, "getElementById('topbar-tabs-container')");
fs.writeFileSync('public/app.js', appJs);

console.log('Fixed tabs and colors in index.html and app.js');
