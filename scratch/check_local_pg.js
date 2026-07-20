const { Client } = require('pg');

async function testConnection(password) {
  const client = new Client({
    connectionString: `postgres://teraxadmin:${encodeURIComponent(password)}@10.91.1.51:30543/postgres`
  });
  try {
    await client.connect();
    console.log(`Successfully connected with password: ${password}`);
    const res = await client.query("SELECT datname FROM pg_database;");
    console.log("Databases list:", res.rows.map(r => r.datname));
    await client.end();
    return true;
  } catch (err) {
    console.log(`Failed to connect with password: ${password}. Error: ${err.message}`);
    return false;
  }
}

async function main() {
  const success1 = await testConnection('TeraX123!@#');
  if (!success1) {
    await testConnection('Terax123!@#');
  }
}

main();
