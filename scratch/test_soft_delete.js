require('dotenv').config({path: '../.env'});
const pool = require('../server/db');

async function testCascade() {
  console.log("Starting soft-delete verification test...");

  // Generate unique IDs for testing
  const requestId = "test-req-" + Date.now();
  const expenseId = "test-exp-" + Date.now();
  const paymentId = "test-pay-" + Date.now();

  try {
    // 1. Insert parent request record
    console.log("Inserting parent request...");
    await pool.query(
      `INSERT INTO "request" (request_id, requester, sr_creater, sr_status, sr_owner) 
       VALUES ($1, 'test@example.com', 'test@example.com', 'Draft', ARRAY['test@example.com'])`,
      [requestId]
    );

    // 2. Insert child expense record
    console.log("Inserting child expense...");
    await pool.query(
      `INSERT INTO "expense" (expense_id, request, expense, description, value_before_vat, vat_value, currency) 
       VALUES ($1, $2, 'Test Expense', 'Testing cascade', 100, 10, 'USD')`,
      [expenseId, requestId]
    );

    // 3. Insert child payment record
    console.log("Inserting child payment...");
    await pool.query(
      `INSERT INTO "payment" (payment_id, request, payment_type, value, currency, payment_status) 
       VALUES ($1, $2, 'Outgoing payment', 110, 'USD', 'Draft')`,
      [paymentId, requestId]
    );

    // Verify records exist and have deleted_at IS NULL
    const checkBefore = await pool.query(
      `SELECT r.deleted_at as r_del, e.deleted_at as e_del, p.deleted_at as p_del
       FROM "request" r
       LEFT JOIN "expense" e ON e.request = r.request_id
       LEFT JOIN "payment" p ON p.request = r.request_id
       WHERE r.request_id = $1`,
      [requestId]
    );

    if (checkBefore.rows.length === 0) {
      throw new Error("Failed to insert records properly");
    }

    const before = checkBefore.rows[0];
    console.log("Before delete check:", before);
    if (before.r_del !== null || before.e_del !== null || before.p_del !== null) {
      throw new Error("Initial deleted_at is not NULL");
    }

    // 4. Perform soft-delete on parent request record
    console.log("Soft-deleting parent request...");
    await pool.query(
      `UPDATE "request" SET deleted_at = NOW() WHERE request_id = $1`,
      [requestId]
    );

    // Wait a brief moment to allow trigger execution (triggers are synchronous in PG transaction, but good practice)
    const checkAfter = await pool.query(
      `SELECT r.deleted_at as r_del, e.deleted_at as e_del, p.deleted_at as p_del
       FROM "request" r
       LEFT JOIN "expense" e ON e.request = r.request_id
       LEFT JOIN "payment" p ON p.request = r.request_id
       WHERE r.request_id = $1`,
      [requestId]
    );

    const after = checkAfter.rows[0];
    console.log("After delete check:", after);

    if (!after.r_del) {
      throw new Error("Parent request was not soft-deleted!");
    }
    if (!after.e_del) {
      throw new Error("Child expense was not cascaded soft-deleted!");
    }
    if (!after.p_del) {
      throw new Error("Child payment was not cascaded soft-deleted!");
    }

    console.log("🎉 SUCCESS: Soft delete and ON DELETE CASCADE logic verified successfully!");

  } catch (err) {
    console.error("❌ TEST FAILED:", err);
  } finally {
    // Cleanup test records physically
    console.log("Cleaning up test records...");
    await pool.query(`DELETE FROM "payment" WHERE payment_id = $1`, [paymentId]);
    await pool.query(`DELETE FROM "expense" WHERE expense_id = $1`, [expenseId]);
    await pool.query(`DELETE FROM "request" WHERE request_id = $1`, [requestId]);
    console.log("Cleanup complete.");
    pool.end();
  }
}

testCascade();
