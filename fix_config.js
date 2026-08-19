const fs = require('fs');

let configJs = fs.readFileSync('public/config.js', 'utf8');

// Use exact string replacement or regex that captures the suffix
configJs = configJs.replace(/Debit .* u k.*?3/g, "Debit đầu kỳ");
configJs = configJs.replace(/Credit .* u k.*?3/g, "Credit đầu kỳ");
configJs = configJs.replace(/Debit trong k.*?3/g, "Debit trong kỳ");
configJs = configJs.replace(/Credit trong k.*?3/g, "Credit trong kỳ");
configJs = configJs.replace(/Debit cu.*i k.*?3/g, "Debit cuối kỳ");
configJs = configJs.replace(/Credit cu.*i k.*?3/g, "Credit cuối kỳ");

configJs = configJs.replace(/N.*Ti th.*t v.*n phA.*ng/g, "Nội thất văn phòng");
configJs = configJs.replace(/KhA.*c/g, "Khác");
configJs = configJs.replace(/KhA'ng .*c s.* d.*ng/g, "Không được sử dụng");

fs.writeFileSync('public/config.js', configJs);

console.log('Fixed config.js encodings!');
