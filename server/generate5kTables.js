require('dotenv').config({path: '../.env'});
const pool = require('./db');
const { v4: uuidv4 } = require('uuid');

async function run() {
  const TOTAL = 5000;
  const BATCH = 1000;
  
  const tables = ['expense', 'contract', 'payment', 'invoice', 'mtr'];
  for (let t of tables) {
    console.log(`Deleting old test data for ${t}...`);
    await pool.query(`DELETE FROM ${t} WHERE created_by = 'system_test@user.com'`);
  }

  const testDate = new Date();

  // EXPENSE
  for(let i=0; i < TOTAL/BATCH; i++) {
    const vals = [];
    const ph = [];
    for(let j=0; j<BATCH; j++) {
      const idx = i*BATCH + j;
      vals.push(
        uuidv4(), // expense_id
        uuidv4(), // request
        'Expense ' + idx, // expense
        'Description for expense ' + idx, // description
        'employee@test.com', // employee
        1000 + (idx % 100) * 10, // value_before_vat
        100 + (idx % 10), // vat_value
        ['VND', 'USD'][idx % 2], // currency
        idx % 2 === 0 ? 1 : 25000, // exchange_rate
        'Type ' + (idx % 3), // expense_type
        'Cost ' + (idx % 2), // cost_type
        testDate, // created_date
        'system_test@user.com', // created_by
        'system_test@user.com' // updated_by
      );
      ph.push(`($${Array.from({length: 14}, (_, k) => (j*14)+k+1).join(', $')})`);
    }
    await pool.query(`
      INSERT INTO expense (expense_id, request, expense, description, employee, value_before_vat, vat_value, currency, exchange_rate, expense_type, cost_type, created_date, created_by, updated_by)
      VALUES ${ph.join(', ')}
    `, vals);
    console.log(`Expense batch ${i+1} inserted`);
  }

  // CONTRACT
  for(let i=0; i < TOTAL/BATCH; i++) {
    const vals = [];
    const ph = [];
    for(let j=0; j<BATCH; j++) {
      const idx = i*BATCH + j;
      vals.push(
        uuidv4(), // contract_id
        uuidv4(), // request
        (idx % 10) + 1, // my_company (integer)
        'owner@test.com', // contract_owner
        ['Service', 'Product'][idx % 2], // type
        (idx % 20) + 1, // contractor (integer)
        'Project ' + idx, // project
        'PO-' + idx, // contractspood_no
        'Contract name ' + idx, // contract_name_or_description
        testDate, // contract_signed_date
        5000, // value_before_vat
        500, // vat_value
        'USD', // currency
        25000, // exchance_rate
        'system_test@user.com', // created_by
        testDate, // created_date
        'system_test@user.com' // updated_by
      );
      ph.push(`($${Array.from({length: 17}, (_, k) => (j*17)+k+1).join(', $')})`);
    }
    await pool.query(`
      INSERT INTO contract (contract_id, request, my_company, contract_owner, type, contractor, project, contractspood_no, contract_name_or_description, contract_signed_date, value_before_vat, vat_value, currency, exchance_rate, created_by, created_date, updated_by)
      VALUES ${ph.join(', ')}
    `, vals);
    console.log(`Contract batch ${i+1} inserted`);
  }

  // PAYMENT
  for(let i=0; i < TOTAL/BATCH; i++) {
    const vals = [];
    const ph = [];
    for(let j=0; j<BATCH; j++) {
      const idx = i*BATCH + j;
      vals.push(
        uuidv4(), uuidv4(), 'SPOOD-' + idx, 'My Company', ['In', 'Out'][idx%2],
        'Counter Party ' + idx, 'Company ' + idx, 'emp@test.com', 'Payment desc ' + idx,
        (idx % 12) + 1, testDate, 10000, 'VND', 1, 'Transfer',
        'Bank 1234', ['Paid', 'Pending'][idx%2], testDate, uuidv4(), uuidv4(),
        'system_test@user.com', testDate, 'system_test@user.com'
      );
      ph.push(`($${Array.from({length: 23}, (_, k) => (j*23)+k+1).join(', $')})`);
    }
    await pool.query(`
      INSERT INTO payment (payment_id, request, contractspood, my_company, payment_type, counter_party, company, employee, payment_description, payment_period, due_date, value, currency, exchange_rate, payment_method, bank_info, payment_status, payment_date, transaction_id, payment_request, created_by, created_date, updated_by)
      VALUES ${ph.join(', ')}
    `, vals);
    console.log(`Payment batch ${i+1} inserted`);
  }

  // INVOICE
  for(let i=0; i < TOTAL/BATCH; i++) {
    const vals = [];
    const ph = [];
    for(let j=0; j<BATCH; j++) {
      const idx = i*BATCH + j;
      vals.push(
        uuidv4(), uuidv4(), uuidv4(), 'My Company', ['VAT', 'Non-VAT'][idx%2],
        'Counter Party ' + idx, 'INV-' + idx, 'Desc ' + idx, testDate,
        ['Paid', 'Unpaid'][idx%2], 'Transfer', 500.50, '50', 'USD', 25000,
        'link_to_file', 'system_test@user.com', testDate, 'system_test@user.com'
      );
      ph.push(`($${Array.from({length: 19}, (_, k) => (j*19)+k+1).join(', $')})`);
    }
    await pool.query(`
      INSERT INTO invoice (invoice_id, request, contract_id, my_company, invoice_type, counter_party, invoice_no, description, invoice_date, invoice_status, payment_method, value_before_vat, vat_value, currency, exchange_rate, attached_file, created_by, created_date, updated_by)
      VALUES ${ph.join(', ')}
    `, vals);
    console.log(`Invoice batch ${i+1} inserted`);
  }

  // MTR
  for(let i=0; i < TOTAL/BATCH; i++) {
    const vals = [];
    const ph = [];
    for(let j=0; j<BATCH; j++) {
      const idx = i*BATCH + j;
      vals.push(
        uuidv4(), 'ACC-' + idx, testDate, ['Deposit', 'Withdraw'][idx%2],
        'Desc ' + idx, 5000, 1, 'Note ' + idx, ['Success', 'Failed'][idx%2],
        'system_test@user.com', testDate, 'system_test@user.com', uuidv4()
      );
      ph.push(`($${Array.from({length: 13}, (_, k) => (j*13)+k+1).join(', $')})`);
    }
    await pool.query(`
      INSERT INTO mtr (transaction_id, account, transaction_date, transaction_type, description, amount, exchange_rate, note, status, created_by, created_date, updated_by, request)
      VALUES ${ph.join(', ')}
    `, vals);
    console.log(`MTR batch ${i+1} inserted`);
  }

  console.log('All 5 tables populated with 5k rows!');
  pool.end();
}

setTimeout(run, 1000);
