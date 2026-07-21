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
      stream.on('data', (d) => { process.stdout.write(d.toString()); stdout += d.toString(); });
      stream.stderr.on('data', (d) => { process.stderr.write(d.toString()); stderr += d.toString(); });
    });
  });
}

async function main() {
  const conn = new Client();
  conn.on('ready', async () => {
    try {
      const res = await runCommand(conn, 'echo "welcome1" | sudo -S kubectl get pods -l app=crc-dev-app -o jsonpath="{.items[0].metadata.name}"');
      const podName = res.stdout.replace('[sudo] password for terax:', '').trim();
      console.log('\nParsed Pod Name:', podName);
      await runCommand(conn, `echo "welcome1" | sudo -S kubectl exec ${podName} -- env`);
      await runCommand(conn, `echo "welcome1" | sudo -S kubectl exec ${podName} -- grep -n "MTR" server/routes/actions.js`);
      await runCommand(conn, `echo "welcome1" | sudo -S kubectl exec ${podName} -- grep -n "my_company" server/routes/actions.js`);
    } catch (e) {
      console.error(e);
    } finally {
      conn.end();
    }
  });
  conn.connect(CONFIG);
}

main();
