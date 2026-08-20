const fs = require('fs');
const path = require('path');

const appJsPath = path.join(__dirname, 'public', 'app.js');
let appJs = fs.readFileSync(appJsPath, 'utf8');

// Scrub heights from search headers and inputs
// dv-search-header
appJs = appJs.replace(/height:60px;/g, '');
appJs = appJs.replace(/height:72px;/g, '');
appJs = appJs.replace(/height:48px;/g, '');
appJs = appJs.replace(/height:40px;/g, '');
appJs = appJs.replace(/height:\s*36px\s*!important;/gi, '');
appJs = appJs.replace(/height:\s*36px;/gi, '');

// table-toolbar search-box
appJs = appJs.replace(
  /<div class="search-box" style="display:flex; justify-content:space-between; align-items:center; gap:12px; width:100%; margin-bottom:12px;">/g,
  '<div class="search-box" style="display:flex; justify-content:space-between; align-items:center; gap:12px; width:100%; margin-bottom:16px;">'
);

appJs = appJs.replace(
  /<div class="search-input-group" style="flex:1; min-width:200px; height:40px; position:relative; display:flex;">/g,
  '<div class="search-input-group" style="flex:1; min-width:200px; position:relative; display:flex;">'
);

// Remove specific inline line-heights that might clash
appJs = appJs.replace(/line-height:36px;/gi, '');
appJs = appJs.replace(/line-height:40px;/gi, '');

// Make sure Add buttons use the correct structure
appJs = appJs.replace(
  /\<span class="material-symbols-rounded"\>add\<\/span\>\<span\>(\$\{t\('table\.add',\s*'Add'\)\})\<\/span\>/g,
  '<span class="material-symbols-rounded">add</span><span>$1</span>'
);

// The bulk edit button
appJs = appJs.replace(
  /background: #ea580c; color: white; border-color: #ea580c;/g,
  'background: var(--bg-primary, #1e293b); color: white; border-color: transparent;'
);

fs.writeFileSync(appJsPath, appJs, 'utf8');
console.log('Successfully scrubbed app.js inline heights and styles');
