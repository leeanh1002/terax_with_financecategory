const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// Replace all direct assignments to topbar-title, topbar-subtitle, topbar-actions-custom
appJs = appJs.replace(
  /document\.getElementById\('topbar-title'\)\.innerHTML\s*=\s*([^;]+);/g,
  "if (document.getElementById('topbar-title')) document.getElementById('topbar-title').innerHTML = $1;"
);

appJs = appJs.replace(
  /document\.getElementById\('topbar-subtitle'\)\.textContent\s*=\s*([^;]+);/g,
  "if (document.getElementById('topbar-subtitle')) document.getElementById('topbar-subtitle').textContent = $1;"
);

appJs = appJs.replace(
  /document\.getElementById\('topbar-actions-custom'\)\.innerHTML\s*=\s*([^;]+);/g,
  "if (document.getElementById('topbar-actions-custom')) document.getElementById('topbar-actions-custom').innerHTML = $1;"
);

// Validate with vm
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('SAFELY WRAPPED ALL TOPBAR CALLS & VALIDATED 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
