const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'server', 'helpers', 'notificationHelper.js');
let content = fs.readFileSync(filePath, 'utf8');

const replacement1 = `            let owners = [];
            let link = '';
            let moduleName = 'Request';
            let parentDesc = '';
            let parentContext = { tableName: 'comment', id: newRecord.comment_id, pk: 'comment_id' };

            if (newRecord.request) {
                const reqRes = await pool.query(\`
                    SELECT r.requester, r.sr_creater, r.sr_owner, p.policy_name AS request_type, r.description 
                    FROM "request" r 
                    LEFT JOIN "policy_and_program" p ON r.request_type = p.policy_id::text
                    WHERE r.request_id = $1
                \`, [newRecord.request]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].requester, reqRes.rows[0].sr_creater, reqRes.rows[0].sr_owner);
                    parentDesc = \`(\${reqRes.rows[0].request_type || 'SR'} | \${reqRes.rows[0].description || 'No description'})\`;
                }
                link = \`request/\${newRecord.request}\`;
                moduleName = 'Request';
                parentContext = { tableName: 'request', id: newRecord.request, pk: 'request_id' };
            } else if (newRecord.expense) {
                const reqRes = await pool.query(\`SELECT created_by, type, description FROM "expense" WHERE expense_id = $1\`, [newRecord.expense]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = \`(\${reqRes.rows[0].type || 'Expense'} | \${reqRes.rows[0].description || 'No description'})\`;
                }
                link = \`expense/\${newRecord.expense}\`;
                moduleName = 'Expense';
                parentContext = { tableName: 'expense', id: newRecord.expense, pk: 'expense_id' };
            } else if (newRecord.contract) {
                const reqRes = await pool.query(\`SELECT created_by, contract_type, description FROM "contract" WHERE contract_id = $1\`, [newRecord.contract]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = \`(\${reqRes.rows[0].contract_type || 'Contract'} | \${reqRes.rows[0].description || 'No description'})\`;
                }
                link = \`contract/\${newRecord.contract}\`;
                moduleName = 'Contract';
                parentContext = { tableName: 'contract', id: newRecord.contract, pk: 'contract_id' };
            } else if (newRecord.payment) {
                const reqRes = await pool.query(\`SELECT created_by, payment_type, description FROM "payment" WHERE payment_id = $1\`, [newRecord.payment]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = \`(\${reqRes.rows[0].payment_type || 'Payment'} | \${reqRes.rows[0].description || 'No description'})\`;
                }
                link = \`payment/\${newRecord.payment}\`;
                moduleName = 'Payment';
                parentContext = { tableName: 'payment', id: newRecord.payment, pk: 'payment_id' };
            } else if (newRecord.invoice) {
                const reqRes = await pool.query(\`SELECT created_by, invoice_type, description FROM "invoice" WHERE invoice_id = $1\`, [newRecord.invoice]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = \`(\${reqRes.rows[0].invoice_type || 'Invoice'} | \${reqRes.rows[0].description || 'No description'})\`;
                }
                link = \`invoice/\${newRecord.invoice}\`;
                moduleName = 'Invoice';
                parentContext = { tableName: 'invoice', id: newRecord.invoice, pk: 'invoice_id' };
            } else if (newRecord.asset) {
                const reqRes = await pool.query(\`SELECT created_by, asset_type, description FROM "asset" WHERE asset_id = $1\`, [newRecord.asset]);
                if (reqRes.rows.length > 0) {
                    owners.push(reqRes.rows[0].created_by);
                    parentDesc = \`(\${reqRes.rows[0].asset_type || 'Asset'} | \${reqRes.rows[0].description || 'No description'})\`;
                }
                link = \`asset/\${newRecord.asset}\`;
                moduleName = 'Asset';
                parentContext = { tableName: 'asset', id: newRecord.asset, pk: 'asset_id' };
            }`;

content = content.replace(/let owners = \[\];[\s\S]*?moduleName = 'Asset';\n            }/, replacement1);

content = content.replace(/const context = \{ tableName: 'comment', id: newRecord.comment_id, pk: 'comment_id' \};/, 'const context = parentContext;');

fs.writeFileSync(filePath, content);
console.log('Fixed notificationHelper.js');
