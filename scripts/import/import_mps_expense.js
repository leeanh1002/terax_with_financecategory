const fs = require('fs');
const { Pool } = require('pg');
require('dotenv').config();

const DRY_RUN = false; // Set to false to perform the actual import

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`EXPENSE IMPORT — DRY_RUN=${DRY_RUN}`);
  console.log('='.repeat(60));

  console.log('\nReading mymps.json...');
  let raw;
  if (fs.existsSync('data/mymps.json')) {
    raw = fs.readFileSync('data/mymps.json', 'utf8');
  } else if (fs.existsSync('mymps.json')) {
    raw = fs.readFileSync('mymps.json', 'utf8');
  } else {
    throw new Error('Could not find mymps.json!');
  }
  const mymps = JSON.parse(raw);
  const expenseRows = mymps.tables['EXPENSE']?.rows || [];
  console.log(`Total MPS expenses: ${expenseRows.length}`);

  // Fetch active Request IDs from DB to ensure referential integrity
  const reqRes = await pool.query('SELECT request_id FROM request');
  const validRequestIds = new Set(reqRes.rows.map(r => r.request_id));

  // Build employee UUID mapping
  const empRows = mymps.tables['EMPLOYEE']?.rows || [];
  const uuidToEmailMap = new Map();
  empRows.forEach(emp => {
    if (emp.ID && emp.EMAIL) {
      uuidToEmailMap.set(String(emp.ID).toUpperCase().trim(), emp.EMAIL.trim().toLowerCase());
    }
  });

  function resolveEmp(val) {
    if (!val) return null;
    const clean = String(val).toUpperCase().trim();
    if (uuidToEmailMap.has(clean)) {
      return uuidToEmailMap.get(clean);
    }
    return null;
  }

  // Lookups
  const currencyMap = {};
  mymps.tables['CURRENCY']?.rows.forEach(r => {
    currencyMap[r.ID] = r.SHORT_NAME;
  });

  const expenseTypeMap = {};
  mymps.tables['EXPENSE_TYPE']?.rows.forEach(r => {
    expenseTypeMap[r.ID] = r.NAME;
  });

  const costTypeMap = {};
  mymps.tables['EXPENSE_COST_TYPE']?.rows.forEach(r => {
    costTypeMap[r.ID] = r.NAME;
  });

  // Build mapped rows
  const mapped = [];
  let skippedNoRequest = 0;

  for (const r of expenseRows) {
    const requestId = String(r.REQUEST__ID_REQUEST);
    if (!validRequestIds.has(requestId)) {
      skippedNoRequest++;
      continue;
    }

    mapped.push({
      expense_id: String(r.ID),
      request: requestId,
      expense: r.EXPENSE__ID_OPERATION_PROGRAM ? String(r.EXPENSE__ID_OPERATION_PROGRAM) : null,
      description: r.DESCRIPTION || null,
      employee: resolveEmp(r.EMPLOYEE_ID__EMPLOYEE),
      value_before_vat: r.VALUE_BEFORE_VAT !== null ? parseInt(r.VALUE_BEFORE_VAT) : 0,
      vat_value: r.VAT_VALUE !== null ? parseInt(r.VAT_VALUE) : 0,
      currency: currencyMap[r.CURRENCY__ID_CURRENCY] || 'VND',
      exchange_rate: r.EXCHANGE_RATE !== null ? parseInt(r.EXCHANGE_RATE) : 1,
      expense_type: expenseTypeMap[r.EXPENSE_TYPE__ID_EXPENSE_TYPE] || null,
      cost_type: costTypeMap[r.COST__ID_COST_TYPE] || null,
      created_date: r.CREATED_DATE ? new Date(r.CREATED_DATE) : new Date(),
      created_by: 'mps_import',
      updated_by: null,
      updated_date: null,
      log: r.OLD_ID ? `MPS_OLD_ID:${r.OLD_ID}` : null
    });
  }

  console.log(`\n===== SUMMARY =====`);
  console.log(`Total to INSERT: ${mapped.length}`);
  console.log(`Skipped (request not found in DB): ${skippedNoRequest}`);

  if (DRY_RUN) {
    console.log('\n⚠️  DRY_RUN=true — No DB changes made.');
    await pool.end();
    return;
  }

  // ===== ACTUAL IMPORT =====
  console.log('\n🔴 TRUNCATING expense table...');
  if (process.env.NO_TRUNCATE === 'true') {
    console.log('Skipping truncate for: expense CASCADE');
  } else {
    await pool.query('TRUNCATE TABLE expense CASCADE');
  }
  console.log('✅ Truncated.');

  console.log('\n📥 Inserting expenses (batch of 200)...');
  let inserted = 0;
  const BATCH = 200;

  for (let i = 0; i < mapped.length; i += BATCH) {
    const batch = mapped.slice(i, i + BATCH);
    for (const r of batch) {
      try {
        await pool.query(`
          INSERT INTO expense (
            expense_id, request, expense, description, employee,
            value_before_vat, vat_value, currency, exchange_rate,
            expense_type, cost_type, created_date, created_by,
            updated_by, updated_date, log
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
          ) ON CONFLICT (expense_id) DO NOTHING
        `, [
          r.expense_id, r.request, r.expense, r.description, r.employee,
          r.value_before_vat, r.vat_value, r.currency, r.exchange_rate,
          r.expense_type, r.cost_type, r.created_date, r.created_by,
          r.updated_by, r.updated_date, r.log
        ]);
        inserted++;
      } catch (e) {
        console.error(`  ❌ Failed to insert expense ${r.expense_id}:`, e.message);
      }
    }
    console.log(`  Progress: ${inserted}/${mapped.length}...`);
  }

  console.log(`\n✅ DONE: ${inserted}/${mapped.length} expenses inserted.`);
  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });
