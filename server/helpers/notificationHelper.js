const pool = require('../db');
const { broadcastSSE } = require('./sseHelper');
const { sendPushNotification } = require('../routes/notifications');

async function initNotificationTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS "notification" (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_employee_id VARCHAR(255) NOT NULL,
                title VARCHAR(255),
                body TEXT,
                link VARCHAR(512),
                is_read BOOLEAN DEFAULT FALSE,
                created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log('[Notification] Table initialized');
    } catch (e) {
        console.error('[Notification] Error initializing table', e);
    }
}

async function createNotification(users, title, body, link, context = null) {
    if (!users || users.length === 0) return;
    const flatUsers = users.flat(Infinity);
    const uniqueUsers = [...new Set(flatUsers.filter(u => u && typeof u === 'string' && u.trim() !== ''))];
    console.log('[DEBUG Notification] uniqueUsers (raw):', uniqueUsers, 'title:', title, 'link:', link);
    if (uniqueUsers.length === 0) return;

    // Resolve any email-format identifiers to employee_id
    const resolvedUsers = [];
    for (const u of uniqueUsers) {
        if (u.includes('@')) {
            // It's an email — look up the employee_id
            try {
                const empRes = await pool.query(`SELECT employee_id FROM employee WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL LIMIT 1`, [u]);
                if (empRes.rows.length > 0) {
                    resolvedUsers.push(empRes.rows[0].employee_id);
                } else {
                    console.warn(`[Notification] Could not resolve email to employee_id: ${u}`);
                }
            } catch (e) {
                console.error('[Notification] Error resolving email:', u, e.message);
            }
        } else {
            resolvedUsers.push(u);
        }
    }
    console.log('[DEBUG Notification] resolvedUsers (employee_id):', resolvedUsers);
    if (resolvedUsers.length === 0) return;

    try {
        const client = await pool.connect();
        // Collect inserted rows to broadcast AFTER commit (avoid broadcasting rolled-back rows)
        const insertedRows = [];
        try {
            await client.query('BEGIN');
            for (const user_employee_id of resolvedUsers) {
                const res = await client.query(
                    `INSERT INTO "notification" (user_employee_id, title, body, link) VALUES ($1, $2, $3, $4) RETURNING *`,
                    [user_employee_id, title, body, link]
                );
                console.log('[DEBUG Notification] Inserted row:', res.rows[0]);
                insertedRows.push({ row: res.rows[0], user_employee_id });
            }

            // Use SAVEPOINT for notification_logs so failure doesn't abort the whole transaction
            if (context && context.tableName && context.id && context.pk) {
                try {
                    await client.query('SAVEPOINT sp_noti_logs');
                    const logEntry = JSON.stringify([{
                        sent_at: new Date().toISOString(),
                        recipients: resolvedUsers,
                        title,
                        body
                    }]);
                    await client.query(
                        `UPDATE "${context.tableName}" 
                         SET notification_logs = COALESCE(notification_logs, '[]'::jsonb) || $1::jsonb
                         WHERE "${context.pk}" = $2`,
                        [logEntry, context.id]
                    );
                    await client.query('RELEASE SAVEPOINT sp_noti_logs');
                } catch(e) {
                    // Rollback only the savepoint — keep notification inserts alive
                    await client.query('ROLLBACK TO SAVEPOINT sp_noti_logs');
                    console.warn('[Notification] notification_logs update skipped (column may not exist):', e.message);
                }
            }

            await client.query('COMMIT');

            // Broadcast AFTER commit so only persisted notifications are shown
            for (const { row, user_employee_id } of insertedRows) {
                broadcastSSE('new_notification', row);
                const plainBody = (body || '').replace(/<[^>]*>?/gm, '');
                sendPushNotification(user_employee_id, title, plainBody, link).catch(err => console.error(err));
            }
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e) {
        console.error('[Notification] Error creating notification', e);
    }
}

async function triggerNotifications(tableName, oldRecord, newRecord) {
    try {
        if (tableName === 'payment') {
            const oldStatus = oldRecord ? oldRecord.payment_status : null;
            const newStatus = newRecord.payment_status;
            
            if (oldStatus !== newStatus && newStatus === 'Paid') {
                // Fetch related request
                const reqRes = await pool.query(`SELECT requester, sr_creater, sr_owner, policy_lead FROM "request" WHERE request_id = $1`, [newRecord.request]);
                if (reqRes.rows.length > 0) {
                    const req = reqRes.rows[0];
                    const users = [req.requester, req.sr_creater, req.sr_owner, req.policy_lead];
                    const title = `💵 Payment Paid`;
                    const body = `${newRecord.payment_type} ${newRecord.value} ${newRecord.currency} | ${newRecord.payment_description}`;
                    const link = `payment/${newRecord.payment_id}`;
                    await createNotification(users, title, body, link, { tableName: 'payment', id: newRecord.payment_id, pk: 'payment_id' });
                }
            }
        }
        
        if (tableName === 'request') {
            const usersBase = [newRecord.requester, newRecord.sr_creater, newRecord.sr_owner, newRecord.policy_lead];
            const baseLink = `my_request/${newRecord.request_id}`;
            const context = { tableName: 'request', id: newRecord.request_id, pk: 'request_id' };
            
            const notifyTier = async (oldStatus, newStatus, approverEmail, tierName) => {
                if (oldStatus !== newStatus && newRecord.sr_status !== 'Draft' && approverEmail) {
                    if (newStatus === 'Pending Approval') {
                        const title = `✍️ Action Required: Pending Approval`;
                        const body = `Please review: ${newRecord.request_type || 'Request'} | ${newRecord.description || ''}`;
                        await createNotification([approverEmail], title, body, baseLink, context);
                    }
                }
            };

            await notifyTier(oldRecord ? oldRecord.tier_1_status : null, newRecord.tier_1_status, newRecord.tier_1_approval, 'Tier 1');
            await notifyTier(oldRecord ? oldRecord.tier_2_status : null, newRecord.tier_2_status, newRecord.tier_2_approval, 'Tier 2');
            await notifyTier(oldRecord ? oldRecord.tier_3_status : null, newRecord.tier_3_status, newRecord.tier_3_approval, 'Tier 3');

            // Final Approval Status
            const getEnrichedApprovalStatus = (rec) => {
                if (!rec) return null;
                const status = rec.sr_status || '';
                if (status === 'Draft' || status === 'Cancelled' || status === 'Closed' || status === 'Approved' || status === 'Rejected') {
                    return status;
                } else if (status === 'Pending Approval' || status === 'Submitted' || status === 'Pending') {
                    return 'Pending Approval';
                }
                return status;
            };
            const oldAppStatus = getEnrichedApprovalStatus(oldRecord);
            const newAppStatus = getEnrichedApprovalStatus(newRecord);
            if (oldRecord && oldAppStatus !== newAppStatus && newRecord.sr_status !== 'Draft') {
                const title = `📄 Request ${newAppStatus}`;
                const body = `${newRecord.request_type || 'Request'} | ${newRecord.description || ''}`;
                await createNotification(usersBase, title, body, baseLink, context);
            }
            // Process Status Processing
            if (oldRecord && oldRecord.process_status !== newRecord.process_status && newRecord.request_type === '5' && newRecord.process_status === 'Processing') {
                const title = `💳 Action Required | Process Payment`;
                const body = `Dear Money Account Owner. Please make money transaction for : ${newRecord.description}. Request ID: ${newRecord.request_id}`;
                await createNotification(usersBase, title, body, baseLink, context);
            }

            // Process Status Completed (Rating trigger)
            if (oldRecord && oldRecord.process_status !== newRecord.process_status && newRecord.process_status === 'Completed' && newRecord.sr_owner) {
                const title = `⭐ Request Completed - Rating Required`;
                const body = `Please rate the completed request: ${newRecord.request_type || 'Request'} | ${newRecord.description || ''}`;
                await createNotification([newRecord.sr_owner], title, body, baseLink, context);
            }
        }
        
        if (tableName === 'comment') {
            let tags = [];
            if (newRecord.tag) {
                tags = newRecord.tag.split(',').map(t => t.trim()).filter(Boolean);
            }

            let owners = [];
            let link = '';
            let moduleName = 'Request';

            let parentDesc = '';
            
            if (newRecord.request) {
                const reqRes = await pool.query(`
                    SELECT r.requester, r.sr_creater, r.sr_owner, p.policy_name AS request_type, r.description 
                    FROM "request" r 
                    LEFT JOIN "policy_and_program" p ON r.request_type = p.policy_id::text
                    WHERE r.request_id = $1
                `, [newRecord.request]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].requester, reqRes.rows[0].sr_creater, reqRes.rows[0].sr_owner);
                    parentDesc = `(${reqRes.rows[0].request_type || 'SR'} | ${reqRes.rows[0].description || 'No description'})`;
                }
                link = `request/${newRecord.request}`;
                moduleName = 'Request';
            } else if (newRecord.expense) {
                const reqRes = await pool.query(`SELECT created_by, type, description FROM "expense" WHERE expense_id = $1`, [newRecord.expense]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = `(${reqRes.rows[0].type || 'Expense'} | ${reqRes.rows[0].description || 'No description'})`;
                }
                link = `expense/${newRecord.expense}`;
                moduleName = 'Expense';
            } else if (newRecord.contract) {
                const reqRes = await pool.query(`SELECT created_by, contract_type, description FROM "contract" WHERE contract_id = $1`, [newRecord.contract]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = `(${reqRes.rows[0].contract_type || 'Contract'} | ${reqRes.rows[0].description || 'No description'})`;
                }
                link = `contract/${newRecord.contract}`;
                moduleName = 'Contract';
            } else if (newRecord.payment) {
                const reqRes = await pool.query(`SELECT created_by, payment_type, description FROM "payment" WHERE payment_id = $1`, [newRecord.payment]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = `(${reqRes.rows[0].payment_type || 'Payment'} | ${reqRes.rows[0].description || 'No description'})`;
                }
                link = `payment/${newRecord.payment}`;
                moduleName = 'Payment';
            } else if (newRecord.invoice) {
                const reqRes = await pool.query(`SELECT created_by, invoice_type, description FROM "invoice" WHERE invoice_id = $1`, [newRecord.invoice]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = `(${reqRes.rows[0].invoice_type || 'Invoice'} | ${reqRes.rows[0].description || 'No description'})`;
                }
                link = `invoice/${newRecord.invoice}`;
                moduleName = 'Invoice';
            } else if (newRecord.asset) {
                const reqRes = await pool.query(`SELECT created_by, asset_type, description FROM "asset" WHERE asset_id = $1`, [newRecord.asset]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = `(${reqRes.rows[0].asset_type || 'Asset'} | ${reqRes.rows[0].description || 'No description'})`;
                }
                link = `asset/${newRecord.asset}`;
                moduleName = 'Asset';
            }

            // Get Full Name of comment author
            let authorName = newRecord.comment_by || 'User';
            if (newRecord.comment_by) {
                try {
                    const empRes = await pool.query(`SELECT full_name as fname FROM employee WHERE employee_id = $1`, [newRecord.comment_by]);
                    if (empRes.rows.length > 0 && empRes.rows[0].fname) authorName = empRes.rows[0].fname;
                } catch(e) {}
            }

            const flatOwners = owners.flat(Infinity).filter(Boolean);
            const flatTags = tags.flat(Infinity).filter(Boolean);
            const allUsers = [...new Set([...flatTags, ...flatOwners])].filter(u => u && typeof u === 'string' && u.toLowerCase() !== (newRecord.comment_by || '').toLowerCase());
            
            for (const u of allUsers) {
                let title = `🏷️ Mentioned you in a comment`;
                if (!tags.includes(u)) {
                    title = `💬 New comment on your ${moduleName}`;
                }
                
                let body = '';
                if (parentDesc) body += `<span style="color:rgba(255,255,255,0.85); font-weight:600; font-size:11px; text-transform:uppercase; letter-spacing:0.5px;">${parentDesc}</span><br>`;
                body += `<strong>${authorName}</strong> comment: ${newRecord.comment}`;
                
                const context = { tableName: 'comment', id: newRecord.comment_id, pk: 'comment_id' };
                await createNotification([u], title, body, link, context);
            }
        }
    } catch (e) {
        console.error('[Notification Trigger] Error:', e);
    }
}

module.exports = {
    initNotificationTable,
    createNotification,
    triggerNotifications
};
