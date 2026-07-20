const { validateTableData } = require('../server/helpers/validation');

const tests = {
  request: {
    valid: {
      request_type: 'CAPEX-IT',
      requester: 'test@mps-asia.com',
      company_id: 'MPS-VN',
      description: 'Test request description'
    },
    invalid: {
      request_type: '',
      requester: 'not-an-email',
      company_id: '',
      description: ''
    }
  },
  expense: {
    valid: {
      expense: 'Office Supplies',
      expense_type: 'OPEX',
      my_company: 'MPS-VN',
      cost_type: 'Admin',
      description: 'Monthly office pens and papers',
      value_before_vat: 150000,
      vat_value: 15000
    },
    invalid: {
      expense: '',
      expense_type: '',
      my_company: '',
      cost_type: '',
      description: '',
      value_before_vat: '',
      vat_value: ''
    }
  },
  payment: {
    valid: {
      my_company: 'MPS-VN',
      due_date: '2026-08-15',
      currency: 'VND',
      exchange_rate: 1.0,
      value: 165000,
      payment_method: 'Bank TT',
      payment_type: 'Outgoing',
      payment_description: 'Payment for office supplies invoice',
      payment_period: 'Q3/2026'
    },
    invalid: {
      my_company: '',
      due_date: '',
      currency: '',
      exchange_rate: '',
      value: '',
      payment_method: '',
      payment_type: '',
      payment_description: '',
      payment_period: ''
    }
  },
  service: {
    valid: {
      service_name: 'Microsoft 365 Subscription',
      service_type: 'Subscription',
      start_date: '2026-01-01',
      end_date: '2026-12-31'
    },
    invalid: {
      service_name: '',
      service_type: '',
      start_date: '',
      end_date: ''
    }
  },
  asset: {
    valid: {
      asset_name: 'MacBook Pro 16"',
      type: 'Electronics',
      status: 'Active',
      qty: 1,
      current_owner: 'leeanh1002@gmail.com',
      location: 'Hanoi Office',
      purchase_cost: 45000000,
      currency: 'VND',
      exchange_rate: 1.0,
      purchase_date: '2026-07-01'
    },
    invalid: {
      asset_name: '',
      type: '',
      status: '',
      qty: '',
      current_owner: '',
      location: '',
      purchase_cost: '',
      currency: '',
      exchange_rate: '',
      purchase_date: ''
    }
  }
};

let allPassed = true;

for (const [table, cases] of Object.entries(tests)) {
  console.log(`\n=== Testing ${table.toUpperCase()} Schema ===`);

  // Test valid payload
  const validErrors = validateTableData(table, cases.valid, false);
  if (validErrors) {
    console.error(`❌ Valid payload failed validation! Errors:`, validErrors);
    allPassed = false;
  } else {
    console.log(`✅ Valid payload passed validation.`);
  }

  // Test invalid payload
  const invalidErrors = validateTableData(table, cases.invalid, false);
  if (!invalidErrors) {
    console.error(`❌ Invalid payload passed validation! Expected errors but got none.`);
    allPassed = false;
  } else {
    console.log(`✅ Invalid payload correctly blocked. Error details:`, invalidErrors);
  }
}

if (allPassed) {
  console.log('\n🎉 ALL VALIDATION TESTS PASSED SUCCESSFULLY!');
} else {
  console.error('\n❌ SOME VALIDATION TESTS FAILED.');
  process.exit(1);
}
