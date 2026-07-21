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
      console.log('📦 Importing Docker images into K3s containerd...');
      const importCmd = `
        echo "welcome1" | sudo -S docker save crc-dev-app:latest | sudo k3s ctr images import -
        echo "welcome1" | sudo -S docker save crc-web-app:latest | sudo k3s ctr images import -
        echo "welcome1" | sudo -S kubectl rollout restart deployment/crc-dev-deployment
        echo "welcome1" | sudo -S kubectl rollout restart deployment/crc-app-deployment
        echo "welcome1" | sudo -S kubectl rollout status deployment/crc-dev-deployment
        echo "welcome1" | sudo -S kubectl rollout status deployment/crc-app-deployment
      `;
      await runCommand(conn, importCmd);

      // Verify inside the new pod
      const res = await runCommand(conn, 'echo "welcome1" | sudo -S kubectl get pods -l app=crc-dev-app -o jsonpath="{.items[0].metadata.name}"');
      const podName = res.stdout.replace('[sudo] password for terax:', '').trim();
      console.log('\nNew Pod Name:', podName);
      await runCommand(conn, `echo "welcome1" | sudo -S kubectl exec ${podName} -- grep -n "Không giới hạn theo công ty" server/routes/actions.js`);
    } catch (e) {
      console.error(e);
    } finally {
      conn.end();
    }
  });
  conn.connect(CONFIG);
}

main();
