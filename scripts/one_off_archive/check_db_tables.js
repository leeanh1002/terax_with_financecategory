const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgres://teraxadmin:TeraX123!%40%23@10.91.1.51:30543/crcdevdb'
});

client.connect()
  .then(() => client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"))
  .then(res => {
    console.log(res.rows);
    process.exit(0);
  })
  .catch(console.error);
