const { z } = require('zod');

// Schema for Employee validation
const employeeSchema = z.object({
  employee_id: z.string().optional().nullable(),
  username: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  full_name: z.string().min(1, 'Họ và tên là bắt buộc'),
  independent_id: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  gen: z.string().optional().nullable(),
  position: z.string().optional().nullable(),
  employee_level: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
  status: z.union([z.number(), z.string()]).optional().nullable(),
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
  avatar: z.string().optional().nullable(),
  app_user_enabled: z.any().optional()
}).passthrough();

// Schema for Request validation
const requestSchema = z.object({
  request_type: z.string().min(1, 'Process type là bắt buộc'),
  requester: z.string().min(1, 'Requester là bắt buộc'),
  company_id: z.string().min(1, 'My company là bắt buộc'),
  description: z.string().min(1, 'Description là bắt buộc'),
  tier_1_approval: z.string().optional().nullable(),
  tier_1_status: z.string().optional().nullable(),
  tier_2_approval: z.string().optional().nullable(),
  tier_2_status: z.string().optional().nullable(),
  tier_3_approval: z.string().optional().nullable(),
  tier_3_status: z.string().optional().nullable(),
  sr_status: z.union([z.number(), z.string()]).optional().nullable(),
  process_status: z.union([z.number(), z.string()]).optional().nullable(),
  policy_lead: z.string().optional().nullable(),
  sr_owner: z.string().optional().nullable(),
  approval_level: z.string().optional().nullable()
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
  contract_id: z.string().optional().nullable(),
  source: z.string().optional().nullable(),
  counter_party: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  employee: z.string().optional().nullable(),
  bank_info: z.string().optional().nullable(),
  payment_status: z.union([z.number(), z.string()]).optional().nullable(),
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
  status: z.union([z.number(), z.string()]).optional().nullable(),
  note: z.string().optional().nullable(),
  fy: z.string().optional().nullable(),
  my_company: z.string().optional().nullable()
}).passthrough();

// Schema for Asset validation
const assetSchema = z.object({
  asset_name: z.string().min(1, 'Asset name là bắt buộc'),
  type: z.string().min(1, 'Type me là bắt buộc'),
  status: z.union([z.number(), z.string()]).optional().nullable(),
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
  value_in_base_currency: z.union([z.number(), z.string()]).optional().nullable(),
  note: z.string().optional().nullable()
}).passthrough();

// Schema for Ticket validation
const ticketSchema = z.object({
  ticket_type: z.string().min(1, 'Support type là bắt buộc'),
  description: z.string().min(1, 'Description là bắt buộc'),
  subdomain: z.string().optional().nullable()
}).passthrough();

// Schema for My Company validation
const myCompanySchema = z.object({
  company_shortname: z.string().min(1, 'Company short name là bắt buộc'),
  company_fullname: z.string().min(1, 'Company full name là bắt buộc'),
  logo: z.any().optional().nullable(),
  tax_code: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  province: z.string().optional().nullable(),
  base_currency: z.string().optional().nullable(),
  currency_list: z.string().optional().nullable(),
  status: z.union([z.number(), z.string()]).optional().nullable()
}).passthrough();

// Schema for Target Table validation
const targetTableSchema = z.object({
  type: z.enum(['Edit', 'Delete']),
  table_name: z.string().min(1, 'Table name là bắt buộc'),
  record_ids: z.union([z.array(z.string()), z.string()]).optional().nullable(),
  request: z.string().optional().nullable()
}).passthrough();

// Schema for Assigned Task validation
const assignedTaskSchema = z.object({
  task_id: z.string().optional().nullable(),
  request_id: z.string().min(1, 'Request ID là bắt buộc'),
  employee_id: z.string().min(1, 'Employee ID là bắt buộc'),
  deadline: z.string().optional().nullable(),
  description: z.string().min(1, 'Description là bắt buộc'),
  task_info_link: z.string().optional().nullable(),
  task_info_guide_file: z.string().optional().nullable(),
  task_info_notes: z.string().optional().nullable(),
  task_info_report: z.string().optional().nullable(),
  status: z.union([z.number(), z.string()]).optional().nullable(),
  log: z.any().optional()
}).passthrough();

// Schema for Task Subtask validation
const taskSubtaskSchema = z.object({
  subtask_id: z.string().optional().nullable(),
  task_id: z.string().min(1, 'Task ID là bắt buộc'),
  description: z.string().min(1, 'Description là bắt buộc'),
  status: z.union([z.number(), z.string()]).optional().nullable(),
  log: z.any().optional()
}).passthrough();

// Table Schemas Mapping
const tableSchemas = {
  employee: employeeSchema,
  request: requestSchema,

  payment: paymentSchema,
  service: serviceSchema,
  asset: assetSchema,
  ticket: ticketSchema,
  support: ticketSchema,
  my_company: myCompanySchema,
  target_table: targetTableSchema,
  assigned_task: assignedTaskSchema,
  task_subtask: taskSubtaskSchema
};

function validateTableData(tableName, data, isUpdate = false) {
  const schema = tableSchemas[tableName];
  if (!schema) return null;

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

  paymentSchema,
  serviceSchema,
  assetSchema,
  myCompanySchema,
  targetTableSchema
};
