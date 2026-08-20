const fs = require('fs');
const path = require('path');

const appJsPath = path.join(__dirname, 'public', 'app.js');
let appJs = fs.readFileSync(appJsPath, 'utf8');

// 1. Dashboard View Search Bar
appJs = appJs.replace(
  /style="padding: 12px 24px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #E5E7EB; background: #ffffff; flex-shrink:0; height: 72px;"/g,
  'style="padding: 8px 24px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #E5E7EB; background: #ffffff; flex-shrink:0; height: 60px;"'
);

appJs = appJs.replace(
  /style="position: relative; flex: 1; min-width: 200px; height: 48px;"/g,
  'style="position: relative; flex: 1; min-width: 200px; height: 36px;"'
);

appJs = appJs.replace(
  /style="padding: 12px 16px 12px 44px; width: 100%; border-radius: 8px; border: 1px solid #E5E7EB; height: 48px; font-size: 13px; font-family: 'Inter', sans-serif; color: #111827; background: #FFFFFF;"/g,
  'style="padding: 8px 16px 8px 44px; width: 100%; border-radius: 6px; border: 1px solid #d1d5db; height: 36px; font-size: 13px; font-family: \'Inter\', sans-serif; color: #111827; background: #FFFFFF;"'
);

// 2. Dashboard Add Button (orange to grey)
appJs = appJs.replace(
  /style="background:#FF6A00 !important; color:#ffffff !important; border:none !important; border-radius:8px !important; padding:8px 24px !important; font-weight:600 !important; font-size:13px !important; height:40px !important; display:inline-flex !important; align-items:center !important; justify-content:center !important; box-shadow: 0 4px 12px rgba\(255, 106, 0, 0\.15\) !important; transition: all 0\.2s ease !important;" onmouseover="this\.style\.background='#ea580c !important'" onmouseout="this\.style\.background='#FF6A00 !important'"\>\+ Add/g,
  'style="background:#f3f4f6 !important; color:#374151 !important; border:1px solid #d1d5db !important; border-radius:6px !important; padding:0 16px !important; font-weight:600 !important; font-size:13px !important; height:36px !important; display:inline-flex !important; align-items:center !important; justify-content:center !important; gap:4px; box-shadow: 0 1px 2px rgba(0,0,0,0.05) !important; transition: all 0.2s ease !important;" onmouseover="this.style.background=\'#e5e7eb !important\'" onmouseout="this.style.background=\'#f3f4f6 !important\'"><span class="material-symbols-rounded" style="font-size:18px;">add</span> Add'
);

// 3. Normal view search bar
appJs = appJs.replace(
  /style="padding:16px 24px; display:flex; gap:12px; align-items:center; border-bottom:1px solid #E5E7EB; background:#ffffff; flex-shrink:0; margin-bottom: 8px;"/g,
  'style="padding:12px 24px; display:flex; gap:12px; align-items:center; border-bottom:1px solid #E5E7EB; background:#ffffff; flex-shrink:0; margin-bottom: 16px; height: 60px;"'
);

appJs = appJs.replace(
  /style="position:relative; flex:1; min-width:200px; height:40px; display:flex;"/g,
  'style="position:relative; flex:1; min-width:200px; height:36px; display:flex;"'
);

appJs = appJs.replace(
  /style="padding:0 16px 0 40px; flex:1; width:100%; border-radius:8px; border:1px solid var\(--border\); height:40px; line-height:40px; font-size:13px; font-family:'Inter',sans-serif; color:#111827; background:#FFFFFF; outline:none; box-sizing:border-box;"/g,
  'style="padding:0 16px 0 40px; flex:1; width:100%; border-radius:6px; border:1px solid #d1d5db; height:36px; line-height:36px; font-size:13px; font-family:\'Inter\',sans-serif; color:#111827; background:#FFFFFF; outline:none; box-sizing:border-box;"'
);

// 4. Automation search bar
appJs = appJs.replace(
  /style="padding:12px 24px;display:flex;gap:12px;align-items:center;border-bottom:1px solid #E5E7EB;background:#FFFFFF;height:72px;flex-shrink:0;"/g,
  'style="padding:12px 24px;display:flex;gap:12px;align-items:center;border-bottom:1px solid #E5E7EB;background:#FFFFFF;height:60px;flex-shrink:0;"'
);

appJs = appJs.replace(
  /style="position:relative;flex:1;min-width:220px;height:48px;"/g,
  'style="position:relative;flex:1;min-width:220px;height:36px;"'
);

appJs = appJs.replace(
  /style="padding:12px 16px 12px 44px;width:100%;border-radius:8px;border:1px solid #E5E7EB;height:48px;font-size:13px;font-family:'Inter',sans-serif;color:#111827;background:#FFFFFF;"/g,
  'style="padding:8px 12px 8px 36px;width:100%;border-radius:6px;border:1px solid #d1d5db;height:36px;font-size:13px;font-family:\'Inter\',sans-serif;color:#111827;background:#FFFFFF;"'
);

fs.writeFileSync(appJsPath, appJs, 'utf8');
console.log('Successfully updated app.js search bars and borders');
