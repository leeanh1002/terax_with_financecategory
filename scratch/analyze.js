const fs = require('fs');
const readline = require('readline');

const rl = readline.createInterface({
    input: fs.createReadStream('init.sql'),
    crlfDelay: Infinity
});

let currentTable = null;
let testRowsCount = {};
let realRowsCount = {};
let samples = {};

rl.on('line', (line) => {
    if (line.startsWith('COPY public.')) {
        const match = line.match(/COPY public\.([a-zA-Z0-9_]+)/);
        if (match) {
            currentTable = match[1];
            testRowsCount[currentTable] = 0;
            realRowsCount[currentTable] = 0;
            samples[currentTable] = [];
        }
    } else if (line === '\\.') {
        currentTable = null;
    } else if (currentTable) {
        const isTest = line.includes('system_test@user.com') || 
                       line.includes('owner@test.com') || 
                       line.includes('employee@test.com') || 
                       line.includes('Test Policy') ||
                       line.includes('Counter Party') ||
                       line.includes('Description for expense') ||
                       line.includes('PO-') ||
                       line.includes('ACC-');
        if (isTest) {
            testRowsCount[currentTable]++;
        } else {
            realRowsCount[currentTable]++;
            if (samples[currentTable].length < 3) {
                samples[currentTable].push(line);
            }
        }
    }
});

rl.on('close', () => {
    console.log('Table Breakdown (Test vs Real):');
    for (const table of Object.keys(testRowsCount)) {
        console.log(`  ${table.padEnd(25)} | Test: ${testRowsCount[table]} | Real: ${realRowsCount[table]}`);
        if (realRowsCount[table] > 0 && testRowsCount[table] > 0) {
            console.log('    Real samples:', samples[table]);
        }
    }
});
