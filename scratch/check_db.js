const { Client } = require('pg');
const client = new Client({ connectionString: 'postgres://crc_user:crc2026@100.70.140.42:9999/crc_db' });
client.connect()
  .then(() => client.query("SELECT policy_id, policy_name, sr_owner FROM policy_and_program WHERE sr_owner IS NOT NULL LIMIT 10"))
  .then(res => {
    console.log('policy_and_program records:', res.rows);
    client.end();
  })
  .catch(err => {
    console.error(err);
    client.end();
  });
