const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgres://teraxadmin:TeraX123!%40%23@10.91.1.51:30543/crcdevdb'
});

client.connect()
  .then(() => client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'request'"))
  .then(res => {
    console.log("=== request table ===");
    console.log(res.rows.map(r => r.column_name).join(', '));
    return client.query("SELECT table_name, column_name, data_type FROM information_schema.columns WHERE column_name = 'log' OR column_name ILIKE '%log%' OR column_name ILIKE '%created_by%' OR column_name ILIKE '%updated_by%' OR column_name ILIKE '%action_by%'");
  })
  .then(res => {
    console.log("=== Log / By columns in all tables ===");
    console.log(res.rows);
    process.exit(0);
  })
  .catch(console.error);
