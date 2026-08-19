const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. UPDATE renderTabsBar TO RENDER GORGEOUS TOPBAR TABS
// =========================================================================
const updatedTabsBarCode = `function renderTabsBar() {
  const tabsBar = document.getElementById('topbar-tabs-container') || document.getElementById('tabs-bar');
  if (!tabsBar) return;
  const panes = Array.from(document.querySelectorAll('.main > .content, .main > [id^="pane-"]'));

  if (panes.length === 0) {
    tabsBar.innerHTML = '';
    return;
  }

  let html = '';
  panes.forEach(p => {
    const isActive = p.id === 'content';
    const hash = p.dataset.hash || p.id.replace('pane-', '').replace(/-/, '/');
    let title = p.dataset.title || 'Tab';
    if (title.length > 22) title = title.substring(0, 22) + '...';

    const bg = isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.12)';
    const color = isActive ? '#0F172A' : '#E2E8F0';
    const border = isActive ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.12)';
    const fontWeight = isActive ? '600' : '500';
    const shadow = isActive ? '0 1px 3px rgba(0,0,0,0.12)' : 'none';

    html += \`
      <div onclick="window.location.hash = '\${hash}'" title="\${escapeHTML(p.dataset.title || '')}" style="display:inline-flex; align-items:center; gap:6px; padding:0 10px; height:28px; background:\${bg}; border:\${border}; border-radius:6px; cursor:pointer; color:\${color}; font-size:12px; font-weight:\${fontWeight}; max-width:180px; box-shadow:\${shadow}; transition:all 0.15s ease; flex-shrink:0; user-select:none;" onmouseenter="if(!\${isActive})this.style.background='rgba(255,255,255,0.22)'" onmouseleave="if(!\${isActive})this.style.background='rgba(255,255,255,0.12)'">
        <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:140px;">\${escapeHTML(title)}</span>
        \${panes.length > 1 ? \`<span class="material-symbols-rounded" style="font-size:13px; opacity:0.6; cursor:pointer; margin-left:2px;" onclick="closeTabPane('\${p.id}', event)" onmouseover="this.style.opacity=1" onmouseout="this.style.opacity=0.6" title="Close">close</span>\` : ''}
      </div>
    \`;
  });
  tabsBar.innerHTML = html;
  tabsBar.style.display = 'flex';
}`;

// Replace renderTabsBar in app.js
appJs = appJs.replace(
  /function renderTabsBar\(\) \{[\s\S]*?\n\}/m,
  updatedTabsBarCode
);

// =========================================================================
// 2. PRESERVE TAB PANES ACROSS DIFFERENT VIEWS IN handleHashChange
// =========================================================================
// Remove the aggressive clearing of non-detail tabs
appJs = appJs.replace(
  /\/\/ If navigating to a List View \(no ID\) and NOT going back, CLEAR the tab stack[\s\S]*?if \(\(!pkValCheck \|\| moduleKey === 'cms_tenant_info'\) && !isBackNavigation\) \{[\s\S]*?\}\s*\}/m,
  `// Tab preservation enabled: Panes remain open across navigation`
);

// =========================================================================
// 3. VALIDATE & BUMP INDEX.HTML TO v=1003
// =========================================================================
indexHtml = indexHtml.replace(/style\.css\?v=\d+/g, 'style.css?v=1003');
indexHtml = indexHtml.replace(/app\.js\?v=\d+/g, 'app.js?v=1003');
indexHtml = indexHtml.replace(/config\.js\?v=\d+/g, 'config.js?v=1003');
indexHtml = indexHtml.replace(/notifications\.js\?v=\d+/g, 'notifications.js?v=1003');
indexHtml = indexHtml.replace(/dashboard\.js\?v=\d+/g, 'dashboard.js?v=1003');
fs.writeFileSync('public/index.html', indexHtml);
console.log('1. Bumped index.html to v=1003');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('2. Successfully validated and updated app.js for multi-view tabs!');
} catch (e) {
  console.error('Validation error in app.js:', e);
  process.exit(1);
}
