const db = require('../server/db');
db.query("UPDATE action_rules SET view_name = 'my_team' WHERE action_id = 'change_sr_owner'")
  .then(() => {
    console.log('Successfully updated change_sr_owner view_name to my_team in action_rules table.');
    process.exit(0);
  })
  .catch(err => {
    console.error('Error updating database:', err);
    process.exit(1);
  });
