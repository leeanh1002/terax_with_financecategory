const fs = require('fs');
const readline = require('readline');

const inputStream = fs.createReadStream('init.sql');
const outputStream = fs.createWriteStream('init_clean.sql');

const rl = readline.createInterface({
    input: inputStream,
    crlfDelay: Infinity
});

let currentTable = null;
let removedCount = 0;
let keptCount = 0;

rl.on('line', (line) => {
    if (line.startsWith('COPY public.')) {
        const match = line.match(/COPY public\.([a-zA-Z0-9_]+)/);
        if (match) {
            currentTable = match[1];
        }
        outputStream.write(line + '\n');
    } else if (line === '\\.') {
        currentTable = null;
        outputStream.write(line + '\n');
    } else if (currentTable) {
        const isTest = line.includes('system_test@user.com') || 
                       line.includes('owner@test.com') || 
                       line.includes('employee@test.com') || 
                       line.includes('Test Policy') ||
                       line.includes('Counter Party') ||
                       line.includes('Description for expense') ||
                       line.includes('PO-') ||
                       line.includes('ACC-') ||
                       line.includes('SPOOD-');
        
        if (isTest) {
            removedCount++;
        } else {
            keptCount++;
            outputStream.write(line + '\n');
        }
    } else {
        outputStream.write(line + '\n');
    }
});

rl.on('close', () => {
    console.log(`Clean process complete!`);
    console.log(`Removed ${removedCount} dummy data rows.`);
    console.log(`Kept ${keptCount} real seed data rows.`);
});
