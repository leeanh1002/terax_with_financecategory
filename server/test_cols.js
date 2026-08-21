const pool = require('./db');
pool.query('SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1', ['employee'])
  .then(res => {
    console.log(JSON.stringify(res.rows, null, 2));
    process.exit(0);
  })
  .catch(console.error);
