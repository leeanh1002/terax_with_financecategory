const express = require('express');
const router = express.Router();
const pool = require('../db');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL ERROR: JWT_SECRET is not defined in environment variables.');
}

const CLIENT_ID = '57927835497-1sv59lihil921e8cg3vpp1fr7oeef7pc.apps.googleusercontent.com';
const client = new OAuth2Client(CLIENT_ID);

// POST: Login endpoint
router.post('/login', async (req, res) => {
  const { credential } = req.body;

  if (!credential) {
    return res.status(400).json({ error: 'Missing Google credential' });
  }

  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const email = payload['email'];

    // Check against the employee table
    const result = await pool.query(
      `SELECT full_name, email, role, employee_level, position, department_id, company_id, independent_id
       FROM EMPLOYEE 
       WHERE email = $1 AND status = 'Active'`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Tài khoản không tồn tại trong hệ thống hoặc không hoạt động.' });
    }

    const user = result.rows[0];

    // Generate JWT token
    // TODO [H-4]: Migrate to HttpOnly Cookie to prevent XSS token theft.
    // Adjusted expiry to 365d to keep users logged in for push notifications as requested.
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
      { expiresIn: '365d' }
    );

    res.json({
      message: 'Đăng nhập thành công',
      token,
      user: {
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        employee_level: user.employee_level,
        position: user.position,
        company_id: user.company_id,
        department_id: user.department_id
      }
    });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: `Lỗi server khi đăng nhập: ${err.message}` });
  }
});
// DEV ONLY: Login endpoint by email (bypasses Google Auth)
const isProduction = process.env.NODE_ENV === 'production' ||
  (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost') && !process.env.DATABASE_URL.includes('127.0.0.1') && !process.env.DATABASE_URL.includes('192.168') && !process.env.DATABASE_URL.includes('host.docker.internal') && !process.env.DATABASE_URL.includes('@db:'));

router.post('/dev-login', async (req, res) => {
  // Demo mode: dev-login is allowed in all environments (production included).
  // The email must still exist as an Active employee in the database.

  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Missing email' });
  }

  try {
    const result = await pool.query(
      `SELECT full_name, email, role, employee_level, position, department_id, company_id, independent_id
       FROM EMPLOYEE 
       WHERE email = $1 AND status = 'Active'`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Tài khoản không tồn tại trong hệ thống hoặc không hoạt động.' });
    }

    const user = result.rows[0];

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
      { expiresIn: '365d' }
    );

    res.json({
      message: 'Dev Đăng nhập thành công',
      token,
      user: {
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        employee_level: user.employee_level,
        position: user.position,
        company_id: user.company_id,
        department_id: user.department_id
      }
    });

  } catch (err) {
    console.error('Dev Login error:', err);
    res.status(500).json({ error: `Lỗi server khi đăng nhập: ${err.message}` });
  }
});

module.exports = router;
