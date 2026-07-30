require('dotenv').config({path: '../.env'});
const pool = require('./db');
const { v4: uuidv4 } = require('uuid');

async function generateRequests() {
  const TOTAL_ROWS = 10000;
  const BATCH_SIZE = 1000;
  const batches = TOTAL_ROWS / BATCH_SIZE;

  try {
    for (let i = 0; i < batches; i++) {
      const values = [];
      const placeholders = [];
      
      for (let j = 0; j < BATCH_SIZE; j++) {
        const idx = i * BATCH_SIZE + j;
        const offset = j * 12; // 12 columns
        
        placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10}, $${offset + 11}, $${offset + 12})`);
        
        values.push(
          uuidv4(), // request_id
          'Test Type ' + (idx % 10), // request_type
          'system_test@user.com', // sr_creater
          'system_test@user.com', // requester
          'Test Description ' + idx, // description
          'Not started yet', // tier_1_status
          'Not started yet', // tier_2_status
          'Not started yet', // tier_3_status
          'Open', // sr_status
          'system', // created_by
          'system', // updated_by
          new Date() // created_date
        );
      }

      const query = `
        INSERT INTO "request" (
          request_id, request_type, sr_creater, requester, description,
          tier_1_status, tier_2_status, tier_3_status, sr_status,
          created_by, updated_by, created_date
        ) VALUES ${placeholders.join(', ')}
      `;

      await pool.query(query, values);
      console.log(`Inserted batch ${i + 1}/${batches}`);
    }
    console.log('Successfully inserted 10,000 requests.');
  } catch (err) {
    console.error('Error generating requests:', err);
  } finally {
    pool.end();
  }
}

generateRequests();
