const { execSync } = require('child_process');

process.chdir(__dirname);
process.env.KUBECONFIG = '/home/terax/.kube/config';

console.log('==================================================================');
console.log('  🚀 DEPLOYED: BUILD CODE MOI VA RESTART UNG DUNG DEV TRONG K8S');
console.log('==================================================================');

console.log('\n📦 Step 1: Build lai Docker Image tu code moi (/opt/app/dev/crc_app)...');
try {
    execSync('docker build -t crc-dev-app:latest /opt/app/dev/crc_app', { stdio: 'inherit' });
    console.log('✅ Da build xong image crc-dev-app:latest.');
} catch (err) {
    console.error('❌ Loi khi build Docker Image:', err.message);
    process.exit(1);
}

console.log('\n🚀 Step 2: Khoi dong lai Pod trong K8s (crc-dev-deployment)...');
try {
    execSync('kubectl rollout restart deployment/crc-dev-deployment', { stdio: 'inherit' });
    execSync('kubectl rollout status deployment/crc-dev-deployment', { stdio: 'inherit' });
    console.log('🚀 Rollout restart deployment/crc-dev-deployment thanh cong!');
} catch (err) {
    console.error('❌ Loi khi restart pod trong K8s:', err.message);
    process.exit(1);
}

console.log('\n✅ DEPLOY HOAN TAT THANH CONG!');
