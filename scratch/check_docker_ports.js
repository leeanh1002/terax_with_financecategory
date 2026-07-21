const { Client } = require('ssh2');

const CONFIG = {
  host: '10.91.1.51',
  port: 22,
  username: 'terax',
  password: 'welcome1'
};

function runCommand(conn, cmd) {
  return new Promise((resolve, reject) => {
    console.log(`\n==================================================`);
    console.log(`🚀 Executing: ${cmd}`);
    console.log(`==================================================`);
    conn.exec(cmd, (err, stream) => {
      if (err) return reject(err);
      let stdout = '';
      let stderr = '';
      stream.on('close', (code) => resolve({ code, stdout, stderr }));
      stream.on('data', (d) => process.stdout.write(d.toString()));
      stream.stderr.on('data', (d) => process.stderr.write(d.toString()));
    });
  });
}

async function main() {
  const conn = new Client();
  conn.on('ready', async () => {
    try {
      await runCommand(conn, 'echo "welcome1" | sudo -S docker ps --format "table {{.Names}}\t{{.Ports}}\t{{.Status}}"');
    } catch (e) {
      console.error(e);
    } finally {
      conn.end();
    }
  });
  conn.connect(CONFIG);
}

main();
