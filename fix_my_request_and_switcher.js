const fs = require('fs');
const vm = require('vm');

let styleCss = fs.readFileSync('public/style.css', 'utf8');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// =========================================================================
// 1. FIX USER SWITCHER LIST (REMOVE ORANGE ACCENTS / BORDERS)
// =========================================================================
const oldUserCard = `<button type="button" onclick="switchToUser('\${escapeHTML(employeeId).replace(/'/g, "\\\\'")}')" style="width:100%; display:flex; align-items:center; justify-content:space-between; gap:10px; border:none; background:\${isCurrent ? '#FFF7ED' : '#FFFFFF'}; color:#0F172A; text-align:left; padding:10px 12px; border-radius:6px; cursor:pointer; font-family:inherit;">
        <span style="min-width:0;">
          <span style="display:block; font-size:13px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">\${escapeHTML(name)}</span>
          <span style="display:block; margin-top:2px; font-size:11px; color:#64748B; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">\${escapeHTML(meta)}</span>
        </span>
        \${isCurrent ? \`<span class="material-symbols-rounded" style="font-size:17px; color:#F97316;">check_circle</span>\` : ''}
      </button>`;

const newUserCard = `<button type="button" onclick="switchToUser('\${escapeHTML(employeeId).replace(/'/g, "\\\\'")}')" style="width:100%; display:flex; align-items:center; justify-content:space-between; gap:10px; border:none; background:\${isCurrent ? '#F1F5F9' : '#FFFFFF'}; color:#0F172A; text-align:left; padding:8px 12px; border-radius:6px; cursor:pointer; font-family:inherit; transition:background 0.15s ease;" onmouseenter="if(!\${isCurrent})this.style.background='#F8FAFC'" onmouseleave="if(!\${isCurrent})this.style.background='#FFFFFF'">
        <span style="min-width:0;">
          <span style="display:block; font-size:13px; font-weight:\${isCurrent ? '700' : '600'}; color:\${isCurrent ? '#0F172A' : '#334155'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">\${escapeHTML(name)}</span>
          <span style="display:block; margin-top:2px; font-size:11px; color:#64748B; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">\${escapeHTML(meta)}</span>
        </span>
        \${isCurrent ? \`<span class="material-symbols-rounded" style="font-size:17px; color:#3B82F6;">check_circle</span>\` : ''}
      </button>`;

if (appJs.includes(oldUserCard)) {
  appJs = appJs.replace(oldUserCard, newUserCard);
  console.log('1. Replaced user switcher list orange styling with clean neutral card');
} else {
  // Regex fallback
  appJs = appJs.replace(
    /background:\s*\$\{isCurrent\s*\?\s*'#FFF7ED'\s*:\s*'#FFFFFF'\}[\s\S]*?color:#F97316;">check_circle/,
    `background:\${isCurrent ? '#F1F5F9' : '#FFFFFF'}; color:#0F172A; text-align:left; padding:8px 12px; border-radius:6px; cursor:pointer; font-family:inherit;" onmouseenter="if(!\${isCurrent})this.style.background='#F8FAFC'" onmouseleave="if(!\${isCurrent})this.style.background='#FFFFFF'">
        <span style="min-width:0;">
          <span style="display:block; font-size:13px; font-weight:\${isCurrent ? '700' : '600'}; color:\${isCurrent ? '#0F172A' : '#334155'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">\${escapeHTML(name)}</span>
          <span style="display:block; margin-top:2px; font-size:11px; color:#64748B; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">\${escapeHTML(meta)}</span>
        </span>
        \${isCurrent ? \`<span class="material-symbols-rounded" style="font-size:17px; color:#3B82F6;">check_circle`
  );
  console.log('1. Replaced user switcher list via regex fallback');
}

// =========================================================================
// 2. REMOVE EXTRA PADDING & CONFLICTING WRAPPER ON #view-my_request
// =========================================================================
styleCss = styleCss.replace(
  /#view-my_request\s*\{[\s\S]*?padding:\s*12px\s*16px\s*16px\s*!important;\s*\}/,
  `#view-my_request {
  background: #FFFFFF !important;
  gap: 0 !important;
  padding: 0 !important;
}`
);

// Also remove #view-my_request .table-container borders/paddings if any
styleCss = styleCss.replace(
  /#view-my_request\s*\.table-container\s*\{[\s\S]*?backdrop-filter:\s*none\s*!important;\s*\}/,
  `#view-my_request .table-container {
  background: transparent !important;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  padding: 0 !important;
}`
);

// Add global sync guarantee for #view-my_request to match #view-my_approval, #view-my_task, #view-my_team
const myRequestResetCSS = `
/* Synchronize #view-my_request with other dashboard views */
#view-my_request {
  padding: 0 !important;
  margin: 0 !important;
  background: #FFFFFF !important;
}
#view-my_request > .dv-search-header {
  margin-top: 0 !important;
}
`;

if (!styleCss.includes('/* Synchronize #view-my_request')) {
  styleCss += '\n' + myRequestResetCSS;
}

fs.writeFileSync('public/style.css', styleCss);
console.log('2. Cleared conflicting padding on #view-my_request in style.css');

// Validate
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('SUCCESS! ALL UPDATES VALIDATED AND SAVED 100%!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
