require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');

// Trigger server reload to apply view_name updates in DB action rules
const app = express();
app.set('trust proxy', true);

// Transparent proxy for Helpdesk standalone app (wildcard DNS support)
const http = require('http');
app.use((req, res, next) => {
  const host = req.headers.host || '';
  if (host.startsWith('helpdesk.') && process.env.IS_HELPDESK !== 'true') {
    const targetHost = process.env.HELPDESK_PROXY_TARGET || 'crc-helpdesk-service';
    const targetPort = process.env.HELPDESK_PROXY_PORT || 5223;

    const proxyReq = http.request({
      host: targetHost,
      port: targetPort,
      path: req.url,
      method: req.method,
      headers: req.headers
    }, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    });

    proxyReq.on('error', (err) => {
      console.error('[Proxy Error]:', err);
      res.status(502).send('Helpdesk service is temporarily unavailable.');
    });

    req.pipe(proxyReq, { end: true });
    return;
  }
  next();
});

const PORT = process.env.PORT || 5221;

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false },
  message: { error: 'Quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau 15 phút.' }
});


// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL ERROR: JWT_SECRET is not defined in environment variables.');
  process.exit(1);
}

// Serve static frontend files with no-cache header to prevent client side cache issues
app.use(express.static(path.join(__dirname, '../public'), {
  setHeaders: (res, filepath) => {
    if (filepath.endsWith('.html') || filepath.endsWith('.js') || filepath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));

// Public API Routes — apply rate limiters to prevent brute-force
app.use('/api/auth/login', authLimiter);

app.use('/api/auth', require('./routes/auth'));

// SSE Endpoint (Must be after auth if we want it protected, or before if public. Let's make it protected)
// Wait, actually let's keep it protected by placing it after authenticate middleware, OR before if we pass token in URL.
// Since EventSource doesn't support headers easily natively, we pass token in query.
app.get('/api/stream', (req, res) => {
  const token = req.query.token;
  if (!token) return res.status(401).end();
  try {
    jwt.verify(token, JWT_SECRET);
    require('./helpers/sseHelper').addClient(req, res);
  } catch(e) {
    res.status(401).end();
  }
});

// Public CMS Sync Route (bypasses standard JWT token auth)
app.use('/api/cms', require('./routes/cmsSync'));
app.use('/api/support', require('./routes/support').router);

// Authentication Middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Auth token missing' });
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// Protect all subsequent API Routes
app.use('/api', authenticate);

// API Routes
app.use('/api/system-setup', require('./routes/systemSetup'));
app.use('/api/my-company', require('./routes/myCompany'));
app.use('/api/departments', require('./routes/department'));
app.use('/api/employees', require('./routes/employee'));
app.use('/api/companies', require('./routes/company'));
app.use('/api/contacts', require('./routes/contact'));
app.use('/api/policies', require('./routes/policy'));
app.use('/api/permissions', require('./routes/permissions'));
app.use('/api/schema', require('./routes/schema'));
app.use('/api/table', require('./routes/dynamic_crud')); // Dynamic Router for 15+ Tables
app.use('/api/actions', require('./routes/actions'));
app.use('/api/my-views', require('./routes/myViews'));
app.use('/api/notifications', require('./routes/notifications').router);
app.use('/api/backup', require('./routes/backup'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Fallback: serve index.html for all non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Initialize scheduled background jobs
require('./cron');

const pool = require('./db');
pool.query(`
  INSERT INTO action_rules (action_id, view_name, roles, description, display_name, display)
  VALUES ('payment_change_mtr', 'payment', '[request.sr_owner],[request.policy_lead]', 'Thay đổi MTR transaction cho payment đã thanh toán.', 'Change MTR', true)
  ON CONFLICT (action_id) DO NOTHING
`).catch(err => console.error('Failed to seed action rule for payment_change_mtr:', err.message));

app.listen(PORT, () => {
  console.log(`✅ CRC App Server running on http://localhost:${PORT}`);
});
