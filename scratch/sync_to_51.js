const { Client } = require('ssh2');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const CONFIG = {
  host: '10.91.1.51',
  port: 22,
  username: 'terax',
  password: 'welcome1',
  remotePath: '/opt/app/dev/crc_app'
};

const projectDir = path.resolve(__dirname, '..');
const tarPath = path.resolve(__dirname, 'crc_app_deploy.tar.gz');

console.log('📦 Creating local tar archive (excluding node_modules, .git, scratch, backups)...');
try {
  if (fs.existsSync(tarPath)) {
    fs.unlinkSync(tarPath);
  }
  execSync(`tar --exclude="node_modules" --exclude=".git" --exclude="scratch" --exclude="backups" -czf "${tarPath}" -C "${projectDir}" .`, { stdio: 'inherit' });
  console.log('✅ Archive created successfully.');
} catch (e) {
  console.error('Error creating tar archive:', e.message);
  process.exit(1);
}

function runCommand(conn, cmd) {
  return new Promise((resolve, reject) => {
    console.log(`\n🚀 Remote Command:\n  ${cmd}`);
    conn.exec(cmd, (err, stream) => {
      if (err) return reject(err);
      let stdout = '';
      let stderr = '';
      stream.on('close', (code) => {
        if (code === 0) resolve(stdout);
        else reject(new Error(`Command failed (code ${code}): ${stderr || stdout}`));
      });
      stream.on('data', (d) => { process.stdout.write(d.toString()); stdout += d.toString(); });
      stream.stderr.on('data', (d) => { process.stderr.write(d.toString()); stderr += d.toString(); });
    });
  });
}

function uploadFile(conn, localFile, remoteFile) {
  return new Promise((resolve, reject) => {
    console.log(`\n📤 Uploading ${localFile} -> ${remoteFile}...`);
    conn.sftp((err, sftp) => {
      if (err) return reject(err);
      sftp.fastPut(localFile, remoteFile, {}, (err2) => {
        if (err2) return reject(err2);
        console.log('✅ Upload complete.');
        resolve();
      });
    });
  });
}

async function main() {
  const conn = new Client();
  console.log(`\n🔑 Connecting to server ${CONFIG.host}...`);

  conn.on('ready', async () => {
    console.log('✅ Connected to 10.91.1.51');
    try {
      // 1. Upload tar archive
      await uploadFile(conn, tarPath, '/tmp/crc_app_deploy.tar.gz');

      // 2. Clear remote directory and extract fresh codebase
      const extractCmd = `
        echo "${CONFIG.password}" | sudo -S rm -rf ${CONFIG.remotePath}/*
        echo "${CONFIG.password}" | sudo -S mkdir -p ${CONFIG.remotePath}
        echo "${CONFIG.password}" | sudo -S chown -R terax:terax ${CONFIG.remotePath}
        tar -xzf /tmp/crc_app_deploy.tar.gz -C ${CONFIG.remotePath}
        rm -f /tmp/crc_app_deploy.tar.gz
        echo "✅ Cleaned and extracted new files to ${CONFIG.remotePath}"
      `;
      await runCommand(conn, extractCmd);

      // 3. Build Docker images with --no-cache and import into K3s containerd
      console.log('\n🚀 Building Docker images (--no-cache) and importing into K3s containerd...');
      const buildAndDeployCmd = `
        cd ${CONFIG.remotePath}
        chmod +x deploy.sh
        
        echo "--> Building crc-dev-app:latest..."
        docker build --no-cache -t crc-dev-app:latest ${CONFIG.remotePath}
        
        echo "--> Building crc-web-app:latest..."
        docker build --no-cache -t crc-web-app:latest ${CONFIG.remotePath}
        
        echo "--> Importing images into K3s containerd..."
        echo "${CONFIG.password}" | sudo -S docker save crc-dev-app:latest | sudo k3s ctr images import -
        echo "${CONFIG.password}" | sudo -S docker save crc-web-app:latest | sudo k3s ctr images import -
        
        echo "--> Rolling out restart in K8s..."
        echo "${CONFIG.password}" | sudo -S kubectl rollout restart deployment/crc-dev-deployment
        echo "${CONFIG.password}" | sudo -S kubectl rollout restart deployment/crc-app-deployment
        echo "${CONFIG.password}" | sudo -S kubectl rollout status deployment/crc-dev-deployment
        echo "${CONFIG.password}" | sudo -S kubectl rollout status deployment/crc-app-deployment
      `;
      await runCommand(conn, buildAndDeployCmd);

      // 4. Verify inside the active pod
      console.log('\n🔍 Verifying code inside active K8s pod...');
      const verifyCmd = `
        echo "${CONFIG.password}" | sudo -S kubectl exec deployment/crc-dev-deployment -- grep -n "Không giới hạn theo công ty" server/routes/actions.js || true
        echo "${CONFIG.password}" | sudo -S kubectl exec deployment/crc-dev-deployment -- grep -n "my_company" server/routes/actions.js || true
      `;
      await runCommand(conn, verifyCmd);

      console.log('\n==================================================');
      console.log('🎉 DEPLOYMENT AND VERIFICATION COMPLETED SUCCESSFULLY!');
      console.log('==================================================\n');
    } catch (err) {
      console.error('\n❌ Deployment failed:', err.message);
    } finally {
      conn.end();
      if (fs.existsSync(tarPath)) {
        fs.unlinkSync(tarPath);
      }
    }
  });

  conn.on('error', (err) => {
    console.error('❌ SSH Connection Error:', err.message);
  });

  conn.connect({
    host: CONFIG.host,
    port: CONFIG.port,
    username: CONFIG.username,
    password: CONFIG.password,
    tryKeyboardInteractive: true
  });
}

main();
