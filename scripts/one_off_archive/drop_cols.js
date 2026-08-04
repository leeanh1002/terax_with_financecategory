const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL || 'postgres://teraxadmin:TeraX123!%40%23@10.91.1.51:30543/crcdevdb'
});

async function dropCols() {
  await client.connect();
  try {
    const colsToDrop = [
      'tier_1_approval', 'tier_1_status', 'tier_1_update_date',
      'tier_2_approval', 'tier_2_status', 'tier_2_update_date',
      'tier_3_approval', 'tier_3_status', 'tier_3_update_date',
      'subdomain', 'is_support'
    ];
    for (const col of colsToDrop) {
      await client.query(`ALTER TABLE "request" DROP COLUMN IF EXISTS "${col}"`);
      console.log(`Dropped column ${col}`);
    }
  } catch (err) {
    console.error(err);
  } finally {
    client.end();
  }
}
dropCols();
