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
        // 18 columns (excluding obsolete tier columns)
        const cols = 18; 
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
          testDate, // 6: sr_created_date
          'lead@company.com', // 7: policy_lead
          'owner@company.com', // 8: sr_owner
          ['Draft', 'Pending Approval', 'Closed'][idx % 3], // 9: sr_status
          testDate, // 10: sr_submitted_date
          testDate, // 11: sr_close_date
          ['Not started yet', 'Processing', 'Completed', 'Cancel'][idx % 4], // 12: process_status
          testDate, // 13: process_start_date
          testDate, // 14: process_end_date
          'Level ' + (idx % 3 + 1), // 15: approval_level
          'system', // 16: created_by
          testDate, // 17: created_date
          'system' // 18: updated_by
        );
      }
 
      const query = `
        INSERT INTO "request" (
          request_id, request_type, sr_creater, requester, description,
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
