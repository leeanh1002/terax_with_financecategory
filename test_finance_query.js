const pool = require('./server/db');

async function main() {
  try {
    const fromDateVal = '1970-01-01';
    const toDateVal = '9999-12-31';
    const q = `
      SELECT f.*,
        (SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Debit' AND fl.transaction_date < $1::date AND fl.deleted_at IS NULL) AS opening_debit,
        (SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Credit' AND fl.transaction_date < $1::date AND fl.deleted_at IS NULL) AS opening_credit,
        (SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Debit' AND fl.transaction_date >= $1::date AND fl.transaction_date <= $2::date AND fl.deleted_at IS NULL) AS in_period_debit,
        (SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Credit' AND fl.transaction_date >= $1::date AND fl.transaction_date <= $2::date AND fl.deleted_at IS NULL) AS in_period_credit,
        (SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Debit' AND fl.transaction_date <= $2::date AND fl.deleted_at IS NULL) AS closing_debit,
        (SELECT SUM(fl.value) FROM finance_logs fl WHERE fl.finance_id = f.fcid AND fl.nature = 'Credit' AND fl.transaction_date <= $2::date AND fl.deleted_at IS NULL) AS closing_credit
      FROM "finance" f
    `;
    const res = await pool.query(q, [fromDateVal, toDateVal]);
    const populatedRows = res.rows.filter(r => 
      r.opening_debit || r.opening_credit || 
      r.in_period_debit || r.in_period_credit || 
      r.closing_debit || r.closing_credit
    );
    console.log('Populated rows count:', populatedRows.length);
    if (populatedRows.length > 0) {
      console.log('Populated rows samples:', populatedRows.slice(0, 5));
    } else {
      console.log('All rows had null/zero for aggregates. Sample row:', res.rows[0]);
    }
  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
main();
