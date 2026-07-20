const express = require('express');
const router = express.Router();
const pool = require('../db');
const crypto = require('crypto');

// Create table if not exists
async function ensureCmsTenantTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "cms_tenant_info" (
      "id" SERIAL PRIMARY KEY,
      "tenant_domain" TEXT UNIQUE NOT NULL,
      "tenant_api_key" TEXT NOT NULL,
      "customer_id" TEXT,
      "plan_id" TEXT,
      "plan_name" TEXT,
      "billing_status" TEXT,
      "next_payment_date" DATE,
      "super_admin_email" TEXT,
      "subscription_start_date" DATE,
      "subscription_status" TEXT,
      "last_billing_amount" NUMERIC(15,2),
      "last_sync_signature" TEXT,
      "last_sync_timestamp" BIGINT,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
}
ensureCmsTenantTable().catch(err => {
  console.error('Error creating cms_tenant_info table at startup:', err);
});

// Validate CMS_HMAC_SECRET at startup — no fallback allowed
const CMS_HMAC_SECRET = process.env.CMS_HMAC_SECRET;
if (!CMS_HMAC_SECRET) {
  throw new Error('FATAL ERROR: CMS_HMAC_SECRET is not defined in environment variables.');
}

// POST: Sync endpoint from CMS
router.post('/tenant-sync', async (req, res) => {
  const signature = req.headers['x-cms-signature'];
  const timestamp = req.headers['x-cms-timestamp'];

  if (!signature || !timestamp) {
    return res.status(401).json({ error: 'Missing sync headers' });
  }

  // Reject if timestamp is older than 5 minutes to prevent replay attacks
  const diff = Math.abs(Math.floor(Date.now() / 1000) - parseInt(timestamp));
  if (isNaN(diff) || diff > 300) {
    return res.status(401).json({ error: 'Timestamp expired or invalid' });
  }

  const bodyCopy = { ...req.body };
  const strPayload = JSON.stringify(bodyCopy);
  const expectedSignature = crypto.createHmac('sha256', CMS_HMAC_SECRET).update(strPayload).digest('hex');

  try {
    const isMatched = crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'hex'),
      Buffer.from(signature, 'hex')
    );
    if (!isMatched) {
      return res.status(401).json({ error: 'Invalid HMAC signature' });
    }
  } catch (err) {
    return res.status(401).json({ error: 'Signature verification failed' });
  }

  // Signature valid! Update or insert into cms_tenant_info
  const {
    tenant_domain,
    tenant_api_key,
    customer_id,
    plan_id,
    plan_name,
    billing_status,
    next_payment_date,
    super_admin_email,
    subscription_start_date,
    subscription_status,
    last_billing_amount
  } = req.body;

  try {
    await ensureCmsTenantTable();

    await pool.query(`
      INSERT INTO "cms_tenant_info" (
        tenant_domain, tenant_api_key, customer_id, plan_id, plan_name, 
        billing_status, next_payment_date, super_admin_email, 
        subscription_start_date, subscription_status, last_billing_amount,
        last_sync_signature, last_sync_timestamp, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)
      ON CONFLICT (tenant_domain) DO UPDATE SET
        tenant_api_key = EXCLUDED.tenant_api_key,
        customer_id = EXCLUDED.customer_id,
        plan_id = EXCLUDED.plan_id,
        plan_name = EXCLUDED.plan_name,
        billing_status = EXCLUDED.billing_status,
        next_payment_date = EXCLUDED.next_payment_date,
        super_admin_email = EXCLUDED.super_admin_email,
        subscription_start_date = EXCLUDED.subscription_start_date,
        subscription_status = EXCLUDED.subscription_status,
        last_billing_amount = EXCLUDED.last_billing_amount,
        last_sync_signature = EXCLUDED.last_sync_signature,
        last_sync_timestamp = EXCLUDED.last_sync_timestamp,
        updated_at = CURRENT_TIMESTAMP
    `, [
      tenant_domain,
      tenant_api_key,
      customer_id,
      plan_id,
      plan_name,
      billing_status,
      next_payment_date ? next_payment_date.substring(0, 10) : null,
      super_admin_email,
      subscription_start_date ? subscription_start_date.substring(0, 10) : null,
      subscription_status,
      last_billing_amount,
      signature,
      parseInt(timestamp)
    ]);

    res.json({ success: true, message: 'Tenant sync completed' });
  } catch (err) {
    console.error('Tenant sync database error:', err);
    res.status(500).json({ error: 'Database update failed' });
  }
});

// ─── POST /init-tenant ────────────────────────────────────────────────────────
// Called by CMS after deploying a new CRC instance.
// Whitelists the super_admin Google email into the EMPLOYEE table so they can log in.
// Protected by the same HMAC mechanism as tenant-sync.
router.post('/init-tenant', async (req, res) => {
  const signature = req.headers['x-cms-signature'];
  const timestamp = req.headers['x-cms-timestamp'];

  if (!signature || !timestamp) {
    return res.status(401).json({ error: 'Missing sync headers' });
  }

  const diff = Math.abs(Math.floor(Date.now() / 1000) - parseInt(timestamp));
  if (isNaN(diff) || diff > 300) {
    return res.status(401).json({ error: 'Timestamp expired or invalid' });
  }

  const strPayload = JSON.stringify(bodyCopy);
  const expectedSignature = crypto.createHmac('sha256', CMS_HMAC_SECRET).update(strPayload).digest('hex');

  try {
    const isMatched = crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'hex'),
      Buffer.from(signature, 'hex')
    );
    if (!isMatched) {
      return res.status(401).json({ error: 'Invalid HMAC signature' });
    }
  } catch (err) {
    return res.status(401).json({ error: 'Signature verification failed' });
  }

  const { super_admin_email } = req.body;
  if (!super_admin_email) {
    return res.status(400).json({ error: 'super_admin_email is required' });
  }

  try {
    // Ensure EMPLOYEE table exists (basic columns, app will manage the rest)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "employee" (
        "id" SERIAL PRIMARY KEY,
        "full_name" TEXT NOT NULL DEFAULT 'Super Admin',
        "email" TEXT UNIQUE NOT NULL,
        "role" TEXT NOT NULL DEFAULT 'Super Admin',
        "employee_level" TEXT DEFAULT 'L1',
        "position" TEXT DEFAULT 'Administrator',
        "department_id" INTEGER,
        "company_id" INTEGER DEFAULT 1,
        "independent_id" INTEGER,
        "status" TEXT NOT NULL DEFAULT 'Active',
        "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Upsert: nếu email đã tồn tại thì cập nhật role thành Super Admin + Active
    const { rows } = await pool.query(`
      INSERT INTO "employee" (full_name, email, role, status)
      VALUES ('Super Admin', $1, 'Super Admin', 'Active')
      ON CONFLICT (email) DO UPDATE SET
        role = 'Super Admin',
        status = 'Active',
        full_name = COALESCE(NULLIF("employee".full_name, ''), 'Super Admin')
      RETURNING email, role, status
    `, [super_admin_email]);

    console.log(`[CmsSync] ✅ init-tenant: Super admin created/updated for ${super_admin_email}`);
    res.json({
      success: true,
      message: `Super admin ${super_admin_email} initialized successfully`,
      employee: rows[0]
    });

  } catch (err) {
    console.error('init-tenant error:', err);
    res.status(500).json({ error: 'Failed to initialize tenant admin' });
  }
});

module.exports = router;
