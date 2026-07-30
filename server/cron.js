const cron = require('node-cron');
const pool = require('./db');

// Run everyday at 00:00
cron.schedule('0 0 * * *', async () => {
    console.log('[CRON] Starting daily automation job at 00:00...');
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        // ─────────────────────────────────────────────────────────────
        // OUTGOING PAYMENT RULES
        // ─────────────────────────────────────────────────────────────

        // Rule O-1: Outgoing → Overdue
        // Khi due_date < TODAY mà status chưa phải Paid, Overdue hoặc Submitted for payment
        const resOverdue = await client.query(`
            UPDATE "payment"
            SET payment_status = 'Overdue',
                updated_by = 'system_cron'
            WHERE payment_type = 'Outgoing'
              AND due_date < CURRENT_DATE
              AND payment_status NOT IN ('Paid', 'Overdue', 'Submitted for payment')
        `);
        console.log(`[CRON] Outgoing: Updated ${resOverdue.rowCount} payment(s) to 'Overdue'.`);

        // Rule O-2: Outgoing Ready for payment → Pending payment (khi due_date <= today)
        // (giữ lại để đảm bảo Ready for payment cũng bị đánh dấu khi đến hạn)
        const resOutgoingPending = await client.query(`
            UPDATE "payment"
            SET payment_status = 'Pending payment',
                updated_by = 'system_cron'
            WHERE payment_type = 'Outgoing'
              AND payment_status = 'Ready for payment'
              AND due_date <= CURRENT_DATE
        `);
        console.log(`[CRON] Outgoing: Updated ${resOutgoingPending.rowCount} Ready for payment → 'Pending payment'.`);

        await client.query('COMMIT');
        console.log('[CRON] Daily automation job completed successfully.');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('[CRON] Error during daily automation job:', error);
    } finally {
        client.release();
    }
});

console.log('🕒 Cron jobs initialized.');
