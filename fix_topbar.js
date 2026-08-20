const fs = require('fs');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// Fix topbar-title and topbar-subtitle null reference errors
appJs = appJs.replace(/document\.getElementById\('topbar-title'\)\.innerHTML\s*=\s*([^;]+);/g, "if (document.getElementById('topbar-title')) document.getElementById('topbar-title').innerHTML = $1;");
appJs = appJs.replace(/document\.getElementById\('topbar-subtitle'\)\.textContent\s*=\s*([^;]+);/g, "if (document.getElementById('topbar-subtitle')) document.getElementById('topbar-subtitle').textContent = $1;");

fs.writeFileSync('public/app.js', appJs);
console.log('Successfully fixed topbar references');
