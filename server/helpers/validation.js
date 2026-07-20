const { z } = require('zod');

// Schema for Employee validation
const employeeSchema = z.object({
  email: z.string().email('Email không đúng định dạng').min(1, 'Email là bắt buộc'),
  full_name: z.string().min(1, 'Họ và tên là bắt buộc'),
  independent_id: z.string().min(1, 'Mật khẩu (independent_id) là bắt buộc').optional().nullable(),
  phone: z.string().optional().nullable(),
  gen: z.string().optional().nullable(),
  position: z.string().optional().nullable(),
  employee_level: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
  status: z.enum(['Active', 'Inactive']).default('Active'),
  location_base: z.string().optional().nullable(),
  company_id: z.string().optional().nullable(),
  department_id: z.string().optional().nullable(),
  direct_manager: z.string().optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  emergency_contact_name: z.string().optional().nullable(),
  emergency_contact_phone: z.string().optional().nullable(),
  social_insurance_code: z.string().optional().nullable(),
  pit_code: z.string().optional().nullable(),
  bank_account: z.string().optional().nullable(),
  bank_name: z.string().optional().nullable(),
  bank_city: z.string().optional().nullable(),
  sow: z.string().optional().nullable(),
  avatar: z.string().optional().nullable()
}).passthrough();

// Schema for Request validation
const requestSchema = z.object({
  request_type: z.string().min(1, 'Process type là bắt buộc'),
  requester: z.string().email('Email người yêu cầu không hợp lệ').min(1, 'Requester là bắt buộc'),
  company_id: z.string().min(1, 'My company là bắt buộc'),
  description: z.string().min(1, 'Description là bắt buộc'),
  tier_1_approval: z.string().optional().nullable(),
  tier_1_status: z.string().optional().nullable(),
  tier_2_approval: z.string().optional().nullable(),
  tier_2_status: z.string().optional().nullable(),
  tier_3_approval: z.string().optional().nullable(),
  tier_3_status: z.string().optional().nullable(),
  sr_status: z.string().optional().nullable(),
  process_status: z.string().optional().nullable(),
  policy_lead: z.string().optional().nullable(),
  sr_owner: z.string().optional().nullable(),
  approval_level: z.string().optional().nullable()
}).passthrough();

// Schema for Expense validation
const expenseSchema = z.object({
  expense: z.string().min(1, 'Expense name là bắt buộc'),
  expense_type: z.string().min(1, 'Expense type là bắt buộc'),
  my_company: z.string().min(1, 'My company là bắt buộc'),
  cost_type: z.string().min(1, 'Cost type là bắt buộc'),
  description: z.string().min(1, 'Description là bắt buộc'),
  value_before_vat: z.union([z.number(), z.string().min(1, 'Value before VAT là bắt buộc')]),
  vat_value: z.union([z.number(), z.string().min(1, 'VAT Value là bắt buộc')]),
  request: z.string().optional().nullable(),
  employee: z.string().optional().nullable(),
  currency: z.string().optional().nullable(),
  exchange_rate: z.union([z.number(), z.string()]).optional().nullable()
}).passthrough();

// Schema for Payment validation
const paymentSchema = z.object({
  my_company: z.string().min(1, 'My company là bắt buộc'),
  due_date: z.string().min(1, 'Due date là bắt buộc'),
  currency: z.string().min(1, 'Currency là bắt buộc'),
  exchange_rate: z.union([z.number(), z.string().min(1, 'Exchange rate là bắt buộc')]),
  value: z.union([z.number(), z.string().min(1, 'Value là bắt buộc')]),
  payment_method: z.string().min(1, 'Payment method là bắt buộc'),
  payment_type: z.string().min(1, 'Payment type là bắt buộc'),
  payment_description: z.string().min(1, 'Payment description là bắt buộc'),
  payment_period: z.union([z.number(), z.string().min(1, 'Payment period là bắt buộc')]),
  request: z.string().optional().nullable(),
  contractspood: z.string().optional().nullable(),
  counter_party: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  employee: z.string().optional().nullable(),
  bank_info: z.string().optional().nullable(),
  payment_status: z.string().optional().nullable(),
  payment_date: z.string().optional().nullable(),
  transaction_id: z.string().optional().nullable(),
  payment_request: z.string().optional().nullable()
}).passthrough();

// Schema for Service validation
const serviceSchema = z.object({
  service_name: z.string().min(1, 'Service name là bắt buộc'),
  service_type: z.string().min(1, 'Type là bắt buộc'),
  start_date: z.string().min(1, 'Start date là bắt buộc'),
  end_date: z.string().min(1, 'End date là bắt buộc'),
  service_id: z.string().optional().nullable(),
  request: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  note: z.string().optional().nullable(),
  fy: z.string().optional().nullable(),
  my_company: z.string().optional().nullable()
}).passthrough();

// Schema for Asset validation
const assetSchema = z.object({
  asset_name: z.string().min(1, 'Asset name là bắt buộc'),
  type: z.string().min(1, 'Type là bắt buộc'),
  status: z.string().min(1, 'Asset status là bắt buộc'),
  qty: z.union([z.number(), z.string().min(1, 'Qty là bắt buộc')]),
  current_owner: z.string().min(1, 'Current owner là bắt buộc'),
  location: z.string().min(1, 'Location là bắt buộc'),
  purchase_cost: z.union([z.number(), z.string().min(1, 'Purchase cost là bắt buộc')]),
  currency: z.string().min(1, 'Currency là bắt buộc'),
  exchange_rate: z.union([z.number(), z.string().min(1, 'Exchange rate là bắt buộc')]),
  purchase_date: z.string().min(1, 'Purchase date là bắt buộc'),
  office_asset_id: z.string().optional().nullable(),
  request: z.string().optional().nullable(),
  identity_number: z.string().optional().nullable(),
  value_in_base_currency: z.union([z.number(), z.string()]).optional().nullable()
}).passthrough();

// Table Schemas Mapping
const tableSchemas = {
  employee: employeeSchema,
  request: requestSchema,
  expense: expenseSchema,
  payment: paymentSchema,
  service: serviceSchema,
  asset: assetSchema
};

/**
 * Validates request data against the Zod schema for a specific table
 * @param {string} tableName - The target database table name
 * @param {Object} data - The request payload
 * @param {boolean} isUpdate - Whether the operation is an update (optional field logic)
 * @returns {Object|null} - Returns an object of errors, or null if validation passes
 */
function validateTableData(tableName, data, isUpdate = false) {
  const schema = tableSchemas[tableName];
  if (!schema) return null; // No schema defined for this table, bypass validation

  // For updates, we can make all fields optional so clients can send partial updates
  const activeSchema = isUpdate ? schema.partial() : schema;

  const result = activeSchema.safeParse(data);
  if (!result.success) {
    const errorMap = {};
    if (result.error && result.error.issues) {
      result.error.issues.forEach(err => {
        const field = err.path.join('.');
        errorMap[field] = err.message;
      });
    }
    return errorMap;
  }
  return null;
}

module.exports = {
  validateTableData,
  employeeSchema,
  requestSchema,
  expenseSchema,
  paymentSchema,
  serviceSchema,
  assetSchema
};
