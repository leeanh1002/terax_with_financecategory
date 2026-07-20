const jwt = require('jsonwebtoken');
const pool = require('../server/db');

const JWT_SECRET = process.env.JWT_SECRET || 'crc-secret-key-12345';

async function run() {
  try {
    const resEmp = await pool.query("SELECT * FROM employee WHERE email = 'tuanh.ha@mps-asia.com'");
    const user = resEmp.rows[0];
    
    const token = jwt.sign(
      {
        email: user.email,
        role: user.role,
        employee_level: user.employee_level,
        position: user.position,
        company_id: user.company_id,
        department_id: user.department_id,
        full_name: user.full_name
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    console.log("Token generated:", token);
    
    const headers = { 'Authorization': `Bearer ${token}` };
    
    const urls = [
      'http://localhost:5221/api/table/mtr?account=703&slice=account&summary=false',
      'http://localhost:5221/api/table/mtr?slice=mtr',
      'http://localhost:5221/api/table/mtr?transaction_id=264229&slice=payment&summary=false',
      'http://localhost:5221/api/actions/payment/192530/mtrs'
    ];
    
    for (const url of urls) {
      console.log(`\nFetching ${url}...`);
      const response = await fetch(url, { headers });
      console.log(`Status: ${response.status}`);
      const body = await response.text();
      try {
        const json = JSON.parse(body);
        if (json.data && Array.isArray(json.data)) {
          console.log(`Data count: ${json.data.length}`);
          if (json.data.length > 0) {
            console.log("Sample Data:", JSON.stringify(json.data[0], null, 2));
          }
        } else {
          console.log("Body:", JSON.stringify(json, null, 2));
        }
      } catch (e) {
        console.log("Body:", body);
      }
    }
  } catch (e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
run();
