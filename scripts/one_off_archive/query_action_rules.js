const pool = require('./server/db');
(async () => {
  try {
    // Wait 2 seconds for server/db.js internal async migrations to finish
    await new Promise(r => setTimeout(r, 2000));
    const res = await pool.query(`
      SELECT id, action_id, view_name, roles, display, display_name, exceptions, levels, positions
      FROM action_rules 
      WHERE action_id LIKE '%payment%'
         OR action_id LIKE '%expense%'
         OR action_id LIKE '%service%'
         OR action_id LIKE '%asset%'
         OR action_id LIKE '%mtr%'
         OR action_id LIKE '%invoice%'
      ORDER BY action_id
    `);
    console.log(JSON.stringify(res.rows, null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
})();
