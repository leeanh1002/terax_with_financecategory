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
      WHERE table_name='service' AND column_name='my_company'
    `);
    
    if (checkRes.rows.length === 0) {
      console.log('Adding my_company column to service table...');
      await pool.query('ALTER TABLE "service" ADD COLUMN "my_company" VARCHAR(50);');
      console.log('Column added successfully!');
    } else {
      console.log('my_company column already exists in service table.');
    }
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    await pool.end();
  }
}

migrate();
