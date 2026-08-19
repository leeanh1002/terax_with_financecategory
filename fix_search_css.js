const fs = require('fs');
let appJs = fs.readFileSync('public/app.js', 'utf8');

// Strip all inline heights and excessive paddings from search headers
appJs = appJs.replace(/height:\s*72px;?/g, '');
appJs = appJs.replace(/height:\s*48px;?/g, '');
appJs = appJs.replace(/height:\s*40px\s*!important;?/g, '');

// Fix search input padding and heights
appJs = appJs.replace(/padding:\s*12px\s*16px\s*12px\s*44px;?/g, 'padding: 0 16px 0 32px;');
appJs = appJs.replace(/padding:\s*12px\s*24px;?/g, 'padding: 8px 15px;');

fs.writeFileSync('public/app.js', appJs);

let styleCss = fs.readFileSync('public/style.css', 'utf8');
styleCss += `\n
.dv-search-header {
    height: 44px !important;
    padding: 8px 15px !important;
}
.search-input, .form-input, .form-select, .btn, .dashboard-filter-toggle {
    height: 28px !important;
    line-height: 26px !important;
    box-sizing: border-box !important;
    padding-top: 0 !important;
    padding-bottom: 0 !important;
}
.search-input {
    padding-left: 32px !important;
}
.material-symbols-rounded {
    display: inline-flex;
    align-items: center;
    justify-content: center;
}
`;
fs.writeFileSync('public/style.css', styleCss);

console.log('Fixed search and action bar CSS');
