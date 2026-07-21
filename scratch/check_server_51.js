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
      stream.on('close', (code) => {
        resolve({ code, stdout, stderr });
      });
      stream.on('data', (d) => { process.stdout.write(d.toString()); stdout += d.toString(); });
      stream.stderr.on('data', (d) => { process.stderr.write(d.toString()); stderr += d.toString(); });
    });
  });
}

async function main() {
  const conn = new Client();
  conn.on('ready', async () => {
    console.log('✅ Connected to 10.91.1.51');
    try {
      await runCommand(conn, 'echo "welcome1" | sudo -S docker ps');
      await runCommand(conn, 'echo "welcome1" | sudo -S kubectl get pods -o wide');
      await runCommand(conn, 'echo "welcome1" | sudo -S kubectl get svc -o wide');
      await runCommand(conn, 'echo "welcome1" | sudo -S kubectl get ingress -A');
      await runCommand(conn, 'echo "welcome1" | sudo -S pm2 status');
      await runCommand(conn, 'ls -la /opt/app/dev/crc_app/public/app.js');
      await runCommand(conn, 'grep -n "update-payment" /opt/app/dev/crc_app/server/routes/actions.js || grep -n "MTR" /opt/app/dev/crc_app/server/routes/actions.js || head -n 30 /opt/app/dev/crc_app/server/routes/actions.js');
    } catch (e) {
      console.error(e);
    } finally {
      conn.end();
    }
  });
  conn.connect(CONFIG);
}

main();
