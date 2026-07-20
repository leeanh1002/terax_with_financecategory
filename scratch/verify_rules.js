const db = require('../server/db');
db.query("SELECT * FROM action_rules WHERE action_id = 'change_sr_owner'")
  .then(res => {
    console.log('Current change_sr_owner rule:', res.rows[0]);
    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
