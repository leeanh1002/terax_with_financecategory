const fs = require('fs');

let html = fs.readFileSync('public/index.html', 'utf8');

// 1. Add mobileMenuBtn and topbar-tabs-container to topbar if not present
if (!html.includes('id="topbar-tabs-container"')) {
  html = html.replace(
    /<div id="topbar-title"[\s\S]*?Manage internal company data<\/div>/m,
    `<!-- Tabs container -->
      <div id="topbar-tabs-container" style="display:flex; overflow-x:auto; gap:4px; flex:1; max-width:calc(100vw - 350px); scrollbar-width:none; align-items:center;"></div>`
  );
}

if (!html.includes('id="mobileMenuBtn"')) {
  html = html.replace(
    /<div class="topbar-left" style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">/m,
    `<div class="topbar-left" style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
      <button class="mobile-menu-btn" id="mobileMenuBtn" style="display:none;" onclick="toggleSidebar()"><span style="font-weight:900; font-size:18px; color:#ea580c;">X</span></button>`
  );
}

// 2. Remove orange borders from topbar buttons
html = html.replace(
  /id="topbar-greeting-wrapper" onclick="toggleUserSwitcher\(event\)" style="[^"]*"/m,
  'id="topbar-greeting-wrapper" onclick="toggleUserSwitcher(event)" style="display:flex; align-items:center; padding:4px 12px; border-radius:20px; font-size:12.5px; font-weight:600; color:var(--text-primary); gap:4px; cursor:pointer; font-family:inherit; background:transparent; border:none;"'
);

html = html.replace(
  /<div style="display:flex; align-items:center; background:rgba\(255,255,255,0\.05\); border:1px solid rgba\(255,255,255,0\.08\); border-radius:20px; padding:2px 8px; box-shadow:0 1px 3px rgba\(0,0,0,0\.1\); gap:4px; flex-shrink:0;">/m,
  '<div style="display:flex; align-items:center; padding:2px 8px; gap:4px; flex-shrink:0;">'
);

// 3. Bump all version tags to v=1010
html = html.replace(/href="style\.css\?v=[^"]*"/g, 'href="style.css?v=1010"');
html = html.replace(/src="i18n\.js\?v=[^"]*"/g, 'src="i18n.js?v=1010"');
html = html.replace(/src="config\.js\?v=[^"]*"/g, 'src="config.js?v=1010"');
html = html.replace(/src="app\.js\?v=[^"]*"/g, 'src="app.js?v=1010"');
html = html.replace(/src="notifications\.js\?v=[^"]*"/g, 'src="notifications.js?v=1010"');
html = html.replace(/src="dashboard\.js\?v=[^"]*"/g, 'src="dashboard.js?v=1010"');

fs.writeFileSync('public/index.html', html);
console.log('Successfully updated index.html with v=1010!');
