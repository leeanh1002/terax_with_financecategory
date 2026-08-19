const fs = require('fs');
const path = require('path');

const cssPath = path.join(__dirname, 'public', 'style.css');
let css = fs.readFileSync(cssPath, 'utf8');

// Ensure base inputs and buttons are exactly 36px
const globalCss = `
.search-input, .form-input, .form-select, .btn {
  height: 28px !important;
  box-sizing: border-box !important;
  font-size: 13px !important;
  border-radius: 6px !important;
}
.btn {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
}
.search-box {
  margin-bottom: 16px !important;
}
`;

css += '\n' + globalCss;

// Also remove orange border styles in style.css
// I will replace #ea580c and #F97316 borders with #d1d5db globally where it applies to borders
// Focus styles
css = css.replace(/border-color:\s*var\(--accent\)/g, 'border-color: #d1d5db');
css = css.replace(/border-color:\s*var\(--accent-orange\)/g, 'border-color: #d1d5db');
css = css.replace(/border-color:\s*var\(--terax-orange\)/g, 'border-color: #d1d5db');

// Specifically for button overrides
// "border: 1px solid #FF6A00" -> "#d1d5db"
css = css.replace(/border:\s*1px\s*solid\s*#FF6A00/gi, 'border: 1px solid #d1d5db');
css = css.replace(/border-color:\s*#FF6A00/gi, 'border-color: #d1d5db');

fs.writeFileSync(cssPath, css, 'utf8');
console.log('Successfully updated style.css with global search bar css');
