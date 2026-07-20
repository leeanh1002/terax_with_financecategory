require('dotenv').config({path: '../.env'});
const pool = require('./db');
const { v4: uuidv4 } = require('uuid');

async function generateFullRequests() {
  const TOTAL_ROWS = 10000;
  const BATCH_SIZE = 1000;
  const batches = TOTAL_ROWS / BATCH_SIZE;

  try {
    // Delete old test data
    console.log('Deleting old test data...');
    await pool.query("DELETE FROM request WHERE sr_creater = 'system_test@user.com'");
    
    for (let i = 0; i < batches; i++) {
      const values = [];
      const placeholders = [];
      
      for (let j = 0; j < BATCH_SIZE; j++) {
        const idx = i * BATCH_SIZE + j;
        // 27 columns (excluding log and updated_date as they are handled by DB/system typically)
        const cols = 27; 
        const offset = j * cols; 
        
        let placeholdersStr = [];
        for (let k = 1; k <= cols; k++) {
          placeholdersStr.push(`$${offset + k}`);
        }
        placeholders.push(`(${placeholdersStr.join(', ')})`);
        
        const testDate = new Date(Date.now() - Math.floor(Math.random() * 10000000000));
        
        values.push(
          uuidv4(), // 1: request_id
          'Test Policy ' + (idx % 10), // 2: request_type
          'system_test@user.com', // 3: sr_creater
          'system_test@user.com', // 4: requester
          'This is a fully populated description for request ' + idx + ' to test UI performance.', // 5: description
          'tier1_approver@company.com', // 6: tier_1_approval
          ['Pending Approval', 'Approved', 'Rejected', 'Not started yet'][idx % 4], // 7: tier_1_status
          testDate, // 8: tier_1_update_date
          'tier2_approver@company.com', // 9: tier_2_approval
          ['Pending Approval', 'Approved', 'Rejected', 'Not started yet'][(idx+1) % 4], // 10: tier_2_status
          testDate, // 11: tier_2_update_date
          'tier3_approver@company.com', // 12: tier_3_approval
          ['Pending Approval', 'Approved', 'Rejected', 'Not started yet'][(idx+2) % 4], // 13: tier_3_status
          testDate, // 14: tier_3_update_date
          testDate, // 15: sr_created_date
          'lead@company.com', // 16: policy_lead
          'owner@company.com', // 17: sr_owner
          ['Draft', 'Pending Approval', 'Closed'][idx % 3], // 18: sr_status
          testDate, // 19: sr_submitted_date
          testDate, // 20: sr_close_date
          ['Not started yet', 'Processing', 'Completed', 'Cancel'][idx % 4], // 21: process_status
          testDate, // 22: process_start_date
          testDate, // 23: process_end_date
          'Level ' + (idx % 3 + 1), // 24: approval_level
          'system', // 25: created_by
          testDate, // 26: created_date
          'system' // 27: updated_by
        );
      }

      const query = `
        INSERT INTO "request" (
          request_id, request_type, sr_creater, requester, description,
          tier_1_approval, tier_1_status, tier_1_update_date,
          tier_2_approval, tier_2_status, tier_2_update_date,
          tier_3_approval, tier_3_status, tier_3_update_date,
          sr_created_date, policy_lead, sr_owner, sr_status,
          sr_submitted_date, sr_close_date, process_status,
          process_start_date, process_end_date, approval_level,
          created_by, created_date, updated_by
        ) VALUES ${placeholders.join(', ')}
      `;

      await pool.query(query, values);
      console.log(`Inserted batch ${i + 1}/${batches}`);
    }
    console.log('Successfully inserted 10,000 fully populated requests.');
  } catch (err) {
    console.error('Error generating requests:', err);
  } finally {
    pool.end();
  }
}

generateFullRequests();
