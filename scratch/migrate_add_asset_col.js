const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function migrate() {
  try {
    console.log('Connecting to database...');
    // Check if column exists first
    const checkRes = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='asset' AND column_name='value_in_base_currency'
    `);
    
    if (checkRes.rows.length === 0) {
      console.log('Adding value_in_base_currency column to asset table...');
      await pool.query('ALTER TABLE "asset" ADD COLUMN "value_in_base_currency" NUMERIC;');
      console.log('Column added successfully!');
    } else {
      console.log('value_in_base_currency column already exists in asset table.');
    }
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    await pool.end();
  }
}

migrate();
