const fs = require('fs');

let configJs = fs.readFileSync('public/config.js', 'utf8');

configJs = configJs.replace(/Debit .* u k.*/g, "Debit đầu kỳ");
configJs = configJs.replace(/Credit .* u k.*/g, "Credit đầu kỳ");
configJs = configJs.replace(/Debit trong k.*/g, "Debit trong kỳ");
configJs = configJs.replace(/Credit trong k.*/g, "Credit trong kỳ");
configJs = configJs.replace(/Debit cu.*i k.*/g, "Debit cuối kỳ");
configJs = configJs.replace(/Credit cu.*i k.*/g, "Credit cuối kỳ");

configJs = configJs.replace(/N.*Ti th.*t v.*n phA.*ng/g, "Nội thất văn phòng");
configJs = configJs.replace(/KhA.*c/g, "Khác");
configJs = configJs.replace(/KhA'ng .*c s.* d.*ng/g, "Không được sử dụng");

fs.writeFileSync('public/config.js', configJs);

let appJs = fs.readFileSync('public/app.js', 'utf8');
appJs = appJs.replace(/GHI CHAs/g, 'GHI CHÚ');
appJs = appJs.replace(/CA.*c tr.*ng cA3 d.*u \* lA b.*t bu.*Tc/g, 'Các trường có dấu * là bắt buộc');
appJs = appJs.replace(/S.* d.*ng validation realtime khi ng.*i dA1ng nh.*p li.*u/g, 'Sử dụng validation realtime khi người dùng nhập liệu');
appJs = appJs.replace(/Disable nA.*t Save n.*u ch.*a .*i.*n .*  thA'ng tin b.*t bu.*Tc/g, 'Disable nút Save nếu chưa điền đủ thông tin bắt buộc');
appJs = appJs.replace(/H.*- tr.* kAco th.* file vAo vA1ng upload/g, 'Hỗ trợ kéo thả file vào vùng upload');

fs.writeFileSync('public/app.js', appJs);

console.log('Fixed encodings!');
