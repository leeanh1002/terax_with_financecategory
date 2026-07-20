const { Client } = require('pg');
const client = new Client({ connectionString: 'postgres://crc_user:crc2026@100.70.140.42:9999/crc_db' });

async function run() {
  await client.connect();
  try {
    // 1. Get columns of payment table
    const columnsRes = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'payment'
    `);
    console.log('Payment Columns:');
    columnsRes.rows.forEach(row => {
      console.log(` - ${row.column_name}: ${row.data_type}`);
    });

    // 2. Count records where payment_status is 'Pending' or null
    // Let's assume the column is named 'payment_status'. We'll double check the column list first.
    const hasStatusCol = columnsRes.rows.some(row => row.column_name === 'payment_status');
    if (!hasStatusCol) {
      console.log('No "payment_status" column found in payment table!');
      return;
    }

    const countRes = await client.query(`
      SELECT payment_status, COUNT(*) as count 
      FROM payment 
      GROUP BY payment_status
    `);
    console.log('\nPayment counts by payment_status:');
    countRes.rows.forEach(row => {
      console.log(` - ${row.payment_status}: ${row.count}`);
    });

    const pendingOrNullRes = await client.query(`
      SELECT payment_id, payment_description, payment_status, due_date, value
      FROM payment
      WHERE payment_status = 'Pending' OR payment_status IS NULL
    `);
    console.log(`\nFound ${pendingOrNullRes.rows.length} records that are Pending or NULL:`);
    pendingOrNullRes.rows.forEach(row => {
      console.log(` - ID: ${row.payment_id}, Description: ${row.payment_description}, Status: ${row.payment_status}, Value: ${row.value}`);
    });

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.end();
  }
}

run();
