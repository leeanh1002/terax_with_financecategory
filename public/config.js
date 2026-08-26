// ============================================================
// MODULE CONFIGURATION (Extracted for Modular Architecture)
// ============================================================
const MODULES = {
  my_company: {
    label: 'My Company',
    subtitle: 'Manage internal company data',
    endpoint: '/my-company',
    pk: 'my_company_id',
    icon: '🏢',
    columns: [
      { key: 'logo', label: ' ' },
      { key: 'my_company_id', label: 'ID', hidden: true },
      { key: 'company_shortname', label: 'Company Short Name' },
      { key: 'company_fullname', label: 'Company Full Name' },
      { key: 'status', label: 'Status', labelKey: 'col.status', badge: true },
      { key: 'department', label: 'Departments', type: 'child_count', icon: 'lan' },
      { key: 'employee', label: 'Employees', type: 'child_count', icon: 'groups' },
      { key: 'policy', label: 'Process', type: 'child_count', icon: 'account_tree', hidden: true },
      { key: 'my_location', label: 'Locations', type: 'child_count', icon: 'location_on' },
      { key: 'account', label: 'Accounts', type: 'child_count', icon: 'account_balance' },
    ],
    fields: [
      { key: 'tax_code', label: 'Tax Code', type: 'text', onchange: 'handleCompanyTaxCodeChange()' },
      { key: 'country', label: 'Country', type: 'select', optionsFrom: 'cms_country', optionValue: 'name', optionLabel: 'display_name', onchange: 'handleCompanyCountryChange()' },
      { key: 'province', label: 'Province/State', type: 'select', optionsFrom: 'cms_province', optionValue: 'name', optionLabel: 'name', filterByCountryField: 'country', onchange: 'handleCompanyProvinceChange()' },
      { key: 'city', label: 'City', type: 'select', optionsFrom: 'cms_city', optionValue: 'name', optionLabel: 'name', filterByProvinceField: 'province' },
      { key: 'company_fullname', label: 'COMPANY FULL NAME', type: 'text' },
      { key: 'company_shortname', label: 'COMPANY SHORT NAME', type: 'text', required: true, oninput: "this.dataset.vietqrShortName = ''" },
      { key: 'company_label', label: 'COMPANY LABEL', type: 'text', createReadonly: true, editReadonly: true, virtual: true, full: true },
      { key: 'website', label: 'Website', type: 'text' },
      { key: 'address', label: 'Address', type: 'textarea', full: true },
      { key: 'state', label: 'State', type: 'datalist', hidden: true },
      { key: 'base_currency', label: 'Base Currency', type: 'select', optionsFrom: 'cms_currency', optionValue: 'code', optionLabel: 'label', hidden: true },
      { key: 'currency_list', label: 'Currency List', type: 'multiselect', optionsFrom: 'cms_currency', optionValue: 'code', optionLabel: 'label', hidden: true },
      { key: 'status', label: 'STATUS', labelKey: 'col.status', type: 'segmented', options: [{ value: 67, label: 'Active' }, { value: 68, label: 'Inactive' }], defaultValue: 67 },
      { key: 'logo', label: 'Logo', type: 'file', accept: 'image/*', full: true },
    ],
    detailSubtitle: (r) => {
      const logo = r.logo ? `<img src="${r.logo}" style="width:40px;height:40px;border-radius:4px;margin-right:12px;object-fit:contain;" />` : '';
      return `${logo} <span style="font-size:18px;font-weight:700;color:var(--text);">${r.company_fullname || ''}</span>`;
    },
    displayName: (r) => {
      const short = r.company_shortname || '';
      const full = r.company_fullname || '';
      return [short, full].filter(Boolean).join(' | ') || r.my_company_id;
    },
    groupBy: ['country', 'province', 'city'],
    detailFields: [
      { section: 'company identity' },
      { key: 'company_fullname', label: 'Company Full Name' },
      { key: 'company_shortname', label: 'Company Short Name' },
      { key: 'tax_code', label: 'Tax Code' },
      { section: 'branding & website' },
      { key: 'logo', label: 'Logo', type: 'file' },
      { key: 'website', label: 'Website' },
      { section: 'location information' },
      { key: 'address', label: 'Address' },
      { key: 'country', label: 'Country' },
      { key: 'province', label: 'Province/State' },
      { key: 'city', label: 'City' },
      { key: 'state', label: 'State', hidden: true },
    ],
    children: ['department', 'employee', 'my_location', 'account']
  },

  department: {
    label: 'Departments',
    subtitle: 'Manage company departments',
    endpoint: '/departments',
    writeTable: 'department',
    pk: 'department_id',
    icon: '🏗️',
    columns: [
      { key: 'department_id', label: 'ID', hidden: true },
      { key: 'department_label', label: 'Department Label', hidden: true },
      { key: 'department_code', label: 'Department Code' },
      { key: 'department_name', label: 'Department Name' },
      { key: 'type', label: 'Department Type', labelKey: 'col.department_type', badge: true },
      { key: 'manager_email', label: 'DEPARTMENT MANAGER', labelKey: 'col.manager_email', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'company_id', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_fullname', required: true, hidden: true },
      { key: 'company_shortname', label: 'Comp Name', hidden: true },
    ],
    fields: [
      { key: 'department_code', label: 'DEPARTMENT CODE', type: 'text' },
      { key: 'company_id', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_fullname', required: true, hidden: true },
      { key: 'department_name', label: 'DEPARTMENT NAME', type: 'text', required: true },
      { key: 'type', label: 'DEPARTMENT TYPE', labelKey: 'col.department_type', type: 'select', options: ['Operation', 'Sale and MKT', 'Finance', 'Technical'], required: true },
      { key: 'manager_email', label: 'DEPARTMENT MANAGER', labelKey: 'col.manager_email', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'department_label', label: 'DEPARTMENT LABEL', type: 'text', createReadonly: true, editReadonly: true, virtual: true, full: true },
      { key: 'company_shortname', label: 'Comp Name', hidden: true },
    ],
    detailFields: [
      { section: 'department information' },
      { key: 'department_code', label: 'DEPARTMENT CODE' },
      { key: 'department_name', label: 'DEPARTMENT NAME' },
      { key: 'type', label: 'DEPARTMENT TYPE', labelKey: 'col.department_type', badge: true },
      { key: 'manager_email', label: 'DEPARTMENT MANAGER', labelKey: 'col.manager_email', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'company_id', label: 'MY COMPANY', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_fullname' },
    ],
    displayName: (r) => {
      const comp = r.company_shortname || '';
      const name = r.department_name || '';
      if (name || comp) {
        return [name, comp].filter(Boolean).join(' | ');
      }
      if (r.department_label) return r.department_label;
      return r.department_id || 'Department';
    },
    groupBy: 'company_shortname',
    children: ['employee']
  },

  employee: {
    label: 'Employees',
    subtitle: 'Manage employee records',
    endpoint: '/employees',
    pk: 'employee_id',
    icon: '💼',
    columns: [
      { key: 'employee_id', label: 'Employee ID', hidden: true },
      { key: 'full_name', label: 'Full Name' },
      { key: 'employee_code', label: 'Employee Code' },
      { key: 'nick_name', label: 'Nick Name' },
      { key: 'username', label: 'Username' },
      { key: 'app_user_enabled', label: 'App User Access' },
      { key: 'email', label: 'Email' },
      { key: 'gen', label: 'Gender' },
      { key: 'phone', label: 'Phone' },
      { key: 'position', label: 'Position' },
      { key: 'employee_level', label: 'Level', hidden: true },
      { key: 'role', label: 'Role' },
      { key: 'status', label: 'Status' },
      { key: 'location_base', label: 'Working location', optionsFrom: 'my_location', optionValue: 'my_location_id', optionLabel: 'location_label' },
      { key: 'direct_manager', label: 'Direct Manager', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'head_manager', label: 'HR Manager', labelKey: 'col.head_manager', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', hidden: true },
      { key: 'start_date', label: 'Start Date', hidden: true },
      { key: 'end_date', label: 'End Date', hidden: true },
      { key: 'contract_type', label: 'Contract Type', hidden: true },
      { key: 'emergency_contact_name', label: 'Emergency Contact Name', hidden: true },
      { key: 'emergency_contact_phone', label: 'Emergency Contact Phone', hidden: true },
      { key: 'social_insurance_code', label: 'Social Insurance Code', hidden: true },
      { key: 'pit_code', label: 'PIT Code', hidden: true },
      { key: 'bank_account', label: 'Bank Account', hidden: true },
      { key: 'bank_name', label: 'Bank Name', hidden: true },
      { key: 'bank_city', label: 'Bank City', hidden: true },
      { key: 'address', label: 'Address', hidden: true },
      { key: 'sow', label: 'SOW', hidden: true }
    ],
    fields: [
      { section: 'employee information' },
      { key: 'employee_id', label: 'EMPLOYEE ID', type: 'text', editReadonly: true, placeholder: 'Auto-generated', hidden: true },
      { key: 'employee_code', label: 'EMPLOYEE CODE', type: 'text' },
      { key: 'full_name', label: 'FULL NAME', type: 'text', required: true },
      { key: 'nick_name', label: 'NICK NAME', type: 'text' },
      { key: 'gen', label: 'GEN', type: 'radio', options: ['Male', 'Female', 'Other'] },
      { key: 'phone', label: 'PHONE', type: 'text' },
      { key: 'email', label: 'EMAIL', type: 'email', required: true },
      { key: 'address', label: 'ADDRESS', type: 'textarea', full: true },
      { key: 'avatar', label: 'Avatar', type: 'file', accept: '.png', full: true },

      { section: 'employment information' },
      { key: 'company_id', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', required: true, onchange: 'handleEmployeeCompanyChange()' },
      { key: 'position', label: 'POSITION', type: 'select_with_add', options: ['Developer', 'Designer', 'QA', 'Manager', 'Accountant', 'HR', 'Other'] },
      { key: 'employee_level', label: 'EMPLOYEE LEVEL', type: 'datalist', hidden: true },
      { key: 'department_id', label: 'DEPARTMENT', labelKey: 'col.department', type: 'select', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label' },
      { key: 'role', label: 'ROLE TYPE', type: 'select', options: ['Staff', 'Super Admin'] },
      { key: 'status', label: 'STATUS', type: 'segmented', options: [{ value: 17, label: 'Active' }, { value: 18, label: 'Inactive' }], defaultValue: 17 },
      { key: 'direct_manager', label: 'DIRECT MANAGER', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', required: true },
      { key: 'head_manager', label: 'HR MANAGER', labelKey: 'col.head_manager', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', required: true },
      { key: 'location_base', label: 'WORKING LOCATION', type: 'select', optionsFrom: 'my_location', optionValue: 'my_location_id', optionLabel: 'location_label' },
      { key: 'contract_type', label: 'CONTACT TYPE', type: 'datalist', hidden: true },
      { key: 'start_date', label: 'START DATE', type: 'date', required: true },
      { key: 'end_date', label: 'END DATE', type: 'date', createHidden: true },
      { key: 'sow', label: 'SOW', type: 'textarea', full: true },

      { section: 'emergency & compliance' },
      { key: 'emergency_contact_name', label: 'EMERGENCY CONTACT NAME', type: 'text', required: true },
      { key: 'emergency_contact_phone', label: 'EMERGENCY CONTACT PHONE', type: 'text', required: true },
      { key: 'social_insurance_code', label: 'SOCIAL INSURANCE CODE', type: 'text' },
      { key: 'pit_code', label: 'PIT CODE', type: 'text' },

      { section: 'bank information' },
      { key: 'bank_account', label: 'BANK ACCOUNT', type: 'datalist' },
      { key: 'bank_name', label: 'BANK NAME', type: 'datalist' },
      { key: 'bank_city', label: 'BANK CITY', type: 'datalist' },

      { section: 'account & login credentials' },
      { key: 'username', label: 'USERNAME', type: 'text', placeholder: 'username (e.g. john.doe)', required: true },
      { key: 'password', label: 'PASSWORD', type: 'password', placeholder: 'Set password for account' },
      { key: 'app_user_enabled', label: 'APP USER ACCESS', type: 'segmented', options: [{ value: 'true', label: 'Enabled' }, { value: 'false', label: 'Disabled' }], defaultValue: 'true' }
    ],
    detailFields: [
      { section: 'employee information' },
      { key: 'employee_id', label: 'EMPLOYEE ID' },
      { key: 'employee_code', label: 'EMPLOYEE CODE' },
      { key: 'nick_name', label: 'NICK NAME' },
      { key: 'full_name', label: 'FULL NAME' },
      { key: 'gen', label: 'GENDER' },
      { key: 'email', label: 'EMAIL' },
      { key: 'phone', label: 'PHONE' },
      { key: 'address', label: 'ADDRESS' },
      { key: 'avatar', label: 'AVATAR', type: 'file' },

      { section: 'employment information' },
      { key: 'company_id', label: 'MY COMPANY', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', full: true },
      { key: 'department_id', label: 'DEPARTMENT', labelKey: 'col.department', full: true },
      { key: 'position', label: 'POSITION' },
      { key: 'role', label: 'ROLE TYPE' },
      { key: 'direct_manager', label: 'DIRECT MANAGER' },
      { key: 'head_manager', label: 'HR MANAGER', labelKey: 'col.head_manager', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'location_base', label: 'WORKING LOCATION', optionsFrom: 'my_location', optionValue: 'my_location_id', optionLabel: 'location_label' },
      { key: 'contract_type', label: 'CONTRACT TYPE', hidden: true },
      { key: 'start_date', label: 'START DATE' },
      { key: 'end_date', label: 'END DATE' },
      { key: 'sow', label: 'SCOPE OF WORK / RESPONSIBILITIES' },

      { section: 'emergency & compliance' },
      { key: 'emergency_contact_name', label: 'EMERGENCY CONTACT NAME' },
      { key: 'emergency_contact_phone', label: 'EMERGENCY CONTACT PHONE' },
      { key: 'social_insurance_code', label: 'SOCIAL INSURANCE CODE' },
      { key: 'pit_code', label: 'PIT CODE' },

      { section: 'bank information' },
      { key: 'bank_name', label: 'BANK NAME' },
      { key: 'bank_account', label: 'BANK ACCOUNT' },
      { key: 'bank_city', label: 'BANK CITY' },

      { section: 'account & login' },
      { key: 'username', label: 'USERNAME' },
      { key: 'app_user_enabled', label: 'APP USER ACCESS' },
      { key: 'status', label: 'ACCOUNT STATUS', hidden: true }
    ],
    displayName: (r) => r.full_name || r.email || 'Employee',
    labelTemplate: '{{full_name}}',
    children: ['request', 'asset', 'service', 'payment']
  },

  employee_active: {
    label: 'Active Employees',
    subtitle: 'Currently active workforce',
    endpoint: '/employees?status=Active',
    pk: 'employee_id',
    icon: '👷',
    columns: [
      { key: 'full_name', label: 'Full Name' },
      { key: 'email', label: 'Email' },
      { key: 'gen', label: 'Gen' },
      { key: 'position', label: 'Position' },
      { key: 'direct_manager', label: 'Direct manager', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'head_manager', label: 'HR Manager', labelKey: 'col.head_manager', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', hidden: true },
      { key: 'location_base', label: 'Working location' },
      { key: 'phone', label: 'Phone' },
      { key: 'sow', label: 'SOW' },
    ],
    fields: [
      { section: 'Personal Info' },
      { key: 'full_name', label: 'Full Name', type: 'text' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Phone', type: 'text' },
      { key: 'gen', label: 'Gender', type: 'radio', options: ['Male', 'Female', 'Other'] },
      { key: 'address', label: 'Address', type: 'textarea', full: true },
      { section: 'Work Info' },
      { key: 'position', label: 'Position', type: 'datalist' },
      { key: 'employee_level', label: 'Level', type: 'datalist' },
      { key: 'role', label: 'Role', type: 'datalist' },
      { key: 'status', label: 'Status', type: 'segmented', options: [{ value: 17, label: 'Active' }, { value: 18, label: 'Inactive' }], defaultValue: 17 },
      { key: 'location_base', label: 'Working location', type: 'datalist' },
      { key: 'company_id', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'department_id', label: 'Department', type: 'select', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label' },
      { key: 'direct_manager', label: 'Direct Manager', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'head_manager', label: 'HR Manager', labelKey: 'col.head_manager', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'start_date', label: 'Start Date', type: 'date' },
      { key: 'end_date', label: 'End Date', type: 'date' },
      // Hidden from detail view
      { key: 'department_name', label: 'Dept Name', hidden: true },
      { key: 'company_shortname', label: 'Comp Name', hidden: true },
      { key: 'manager_name', label: 'Manager Name', hidden: true },
    ],
    displayName: (r) => r.full_name || r.email || 'Employee',
    labelTemplate: '{{full_name}}',
    children: ['request', 'asset', 'service', 'payment']
  },

  company: {
    label: 'Customer / Supplier',
    subtitle: 'Manage Customers and Suppliers',
    endpoint: '/companies',
    writeTable: 'company',
    pk: 'company_id',
    icon: '🏬',
    columns: [
      { key: 'company_shortname', label: 'Company shortname' },
      { key: 'company_fullname', label: 'Company fullname' }, // Logo merged here via buildSingleRowHTML
      { key: 'type', label: 'Type', badge: true },
      { key: 'website', label: 'Website' },
      { key: 'country', label: 'Country' },
      { key: 'city', label: 'City' },
      { key: 'logo', label: 'Logo', hidden: true },
    ],
    fields: [
      { section: 'company information' },
      { key: 'tax_code', label: 'TAX CODE', type: 'text', onchange: 'handleCompanyTaxCodeChange()' },
      { key: 'type', label: 'TYPE', type: 'multiselect', options: ['Partner', 'Customer', 'Supplier'] },
      { key: 'company_shortname', label: 'COMPANY SHORTNAME', type: 'text', oninput: 'updateCompanyLabel()' },
      { key: 'company_fullname', label: 'COMPANY FULLNAME', type: 'text', oninput: 'updateCompanyLabel()' },
      { key: 'counter_party_label', label: 'COMPANY LABEL', type: 'text', createReadonly: true, editReadonly: true, hidden: true },
      { section: 'location information' },
      { key: 'country', label: 'COUNTRY', type: 'select', optionsFrom: 'cms_country', optionValue: 'name', optionLabel: 'display_name', onchange: 'handleCompanyCountryChange()' },
      { key: 'province', label: 'PROVINCE/STATE', type: 'select', optionsFrom: 'cms_province', optionValue: 'name', optionLabel: 'name', onchange: 'handleCompanyProvinceChange()', filterByCountryField: 'country' },
      { key: 'city', label: 'CITY', type: 'select', optionsFrom: 'cms_city', optionValue: 'name', optionLabel: 'name', filterByProvinceField: 'province' },
      { key: 'address', label: 'ADDRESS', type: 'textarea', full: true },
      { section: 'branding & contact' },
      { key: 'logo', label: 'LOGO', type: 'file', accept: 'image/*', full: true },
      { key: 'website', label: 'WEBSITE', type: 'text' },
    ],
    detailFields: [
      { section: 'company information' },
      { key: 'tax_code', label: 'TAX CODE' },
      { key: 'type', label: 'TYPE' },
      { key: 'company_fullname', label: 'COMPANY FULLNAME' },
      { key: 'company_shortname', label: 'COMPANY SHORTNAME' },
      { key: 'counter_party_label', label: 'COMPANY LABEL', hidden: true },
      { section: 'location information' },
      { key: 'country', label: 'COUNTRY' },
      { key: 'province', label: 'PROVINCE/STATE' },
      { key: 'city', label: 'CITY' },
      { key: 'address', label: 'ADDRESS' },
      { section: 'branding & contact' },
      { key: 'website', label: 'WEBSITE' },
    ],
    detailSubtitle: (r) => {
      const logo = r.logo ? `<img src="${r.logo}" style="width:40px;height:40px;border-radius:4px;margin-right:12px;object-fit:contain;" />` : '';
      return `${logo} <span style="font-size:18px;font-weight:700;color:var(--text);">${r.company_fullname || ''}</span>`;
    },
    displayName: (r) => {
      const short = r.company_shortname || '';
      const full = r.company_fullname || '';
      return [short, full].filter(Boolean).join(' | ') || r.company_id;
    },
    groupBy: ['type', 'country', 'province', 'city'],
    children: ['contact', 'contract', 'payment', 'oppotunity']
  },

  cms_country: {
    label: 'CMS Countries',
    endpoint: '/cms-lookups/countries',
    pk: 'id',
    columns: [],
    fields: []
  },

  cms_province: {
    label: 'CMS Provinces',
    endpoint: '/cms-lookups/provinces',
    pk: 'id',
    columns: [],
    fields: []
  },

  cms_city: {
    label: 'CMS Cities',
    endpoint: '/cms-lookups/cities',
    pk: 'id',
    columns: [],
    fields: []
  },

  cms_currency: {
    label: 'CMS Currencies',
    endpoint: '/cms-lookups/currencies',
    pk: 'code',
    columns: [],
    fields: []
  },

  contact: {
    label: 'Contacts',
    subtitle: 'Manage partner contact persons',
    endpoint: '/contacts',
    writeTable: 'contact',
    pk: 'contact_id',
    icon: '📎',
    columns: [
      { key: 'contact_id', label: 'ID', hidden: true },
      { key: 'name', label: 'Name' },
      { key: 'title', label: 'Title' },
      { key: 'email', label: 'Email' },
      { key: 'mobile_no', label: 'Mobile' },
      { key: 'company_shortname', label: 'Customer / Supplier', labelKey: 'col.customer_supplier', hidden: true },
      { key: 'gen', label: 'Gender' },
    ],
    fields: [
      { key: 'name', label: 'Full Name', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'email', label: 'Email', type: 'email', required: true },
      { key: 'mobile_no', label: 'Mobile No', type: 'text' },
      { key: 'gen', label: 'Gender', type: 'radio', options: ['Male', 'Female', 'Other'] },
      { key: 'birthday', label: 'Birthday', type: 'date' },
      { key: 'company_id', label: 'CUSTOMER / SUPPLIER', labelKey: 'col.customer_supplier', type: 'select', optionsFrom: 'company', optionValue: 'company_id', optionLabel: 'company_shortname', hidden: true },
      { key: 'company_shortname', label: 'Comp Name', hidden: true },
    ],
    displayName: (r) => { const prefix = r.gen === 'Male' ? 'Mr' : (r.gen === 'Female' ? 'Ms' : ''); return (prefix ? prefix + ' ' : '') + (r.name || '') + ' | ' + (r.email || '') + ' | ' + (r.mobile_no || ''); },
    groupBy: 'company_shortname'
  },

  policy: {
    label: 'Process',
    subtitle: 'Manage company policies and programs',
    endpoint: '/policies',
    writeTable: 'policy_and_program',
    pk: 'policy_id',
    icon: '📑',
    columns: [
      { key: 'policy_name', label: 'Process Name' },
      { key: 'policy_type', label: 'Process Type' },
      { key: 'description', label: 'Description' },
      { key: 'sla', label: 'SLA (Days)', labelKey: 'col.sla' },
      { key: 'request_count', label: 'NO OF REQUEST', type: 'child_count', display: 'number' },
      { key: 'policy_lead', label: 'Policy Lead', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'sr_owner', label: 'SR Owner', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier1_approval', label: 'Tier 1', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier2_approval', label: 'Tier 2', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier3_approval', label: 'Tier 3', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'approval_level', label: 'Approval Level' },
      { key: 'company_id', label: 'My company shortname', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', hidden: true },
      { key: 'department_id', label: 'Department', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label' },
      { key: 'procedure_link', label: 'Procedure Link' },
      { key: 'procedure_file', label: 'Procedure File' },
      { key: 'elements', label: 'Elements' }
    ],
    fields: [
      { key: 'policy_name', label: 'Process Name', type: 'text', required: true },
      { key: 'policy_type', label: 'Process Type', type: 'select', optionsFrom: 'department', optionValue: 'department_label', optionLabel: 'department_label', required: true },
      { key: 'sla', label: 'SLA (DAYS)', labelKey: 'col.sla', type: 'number', step: '0.01', min: '0', placeholder: '0.00' },
      { key: 'approval_level', label: 'Approval Level', type: 'select', options: ['Tier 0', 'Tier 1', 'Tier 2', 'Tier 3'], defaultValue: 'Tier 3' },
      { key: 'tier1_approval', label: 'Tier 1 Approval', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', staticOptions: [{ value: 'Direct Manager', label: '👥 Direct Manager' }], required: true },
      { key: 'tier2_approval', label: 'Tier 2 Approval', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier3_approval', label: 'Tier 3 Approval', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'sr_owner', label: 'SR Owner', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', required: true },
      { key: 'policy_lead', label: 'Policy Lead', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', required: true },
      { key: 'company_id', label: 'Restrict to My company shortname', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', required: true, hidden: true },
      { key: 'department_id', label: 'Restrict to Department', type: 'select', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label', required: true },
      { key: 'procedure_link', label: 'Procedure Link', type: 'text', full: true },
      { key: 'procedure_file', label: 'Procedure File', type: 'file', full: true },
      { key: 'elements', label: 'Elements', type: 'multiselect', options: ['CONTRACT', 'PAYMENT', 'SERVICE', 'ASSET', 'INVOICE', 'TARGET TABLE', 'ASSIGN_TASK', 'OPPORTUNITY'], full: true, required: true },
      { key: 'description', label: 'Description', type: 'textarea', full: true, required: true },

      // Hidden logic fields
      { key: 'tier1_name', label: 'T1 Name', hidden: true },
      { key: 'tier2_name', label: 'T2 Name', hidden: true },
      { key: 'tier3_name', label: 'T3 Name', hidden: true },
      { key: 't1_name', label: 'T1 Name', hidden: true },
      { key: 't2_name', label: 'T2 Name', hidden: true },
      { key: 't3_name', label: 'T3 Name', hidden: true },
      { key: 'sr_owner_name', label: 'Owner Name', hidden: true },
      { key: 'owner_name', label: 'Owner Name', hidden: true },
    ],
    detailFields: [
      { section: 'process information' },
      { key: 'policy_name', label: 'PROCESS NAME' },
      { key: 'policy_type', label: 'PROCESS TYPE' },
      { key: 'company_id', label: 'MY COMPANY', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', full: true },
      { key: 'department_id', label: 'DEPARTMENT', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label', full: true },
      { key: 'description', label: 'DESCRIPTION', full: true },

      { section: 'ownership & approval' },
      { key: 'approval_level', label: 'APPROVAL LEVEL', full: true },
      { key: 'tier1_approval', label: 'TIER 1 APPROVAL', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier2_approval', label: 'TIER 2 APPROVAL', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier3_approval', label: 'TIER 3 APPROVAL', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'policy_lead', label: 'POLICY LEAD', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'sr_owner', label: 'SR OWNER', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'sla', label: 'SLA (DAYS)', labelKey: 'col.sla' },

      { section: 'process documentation' },
      { key: 'procedure_link', label: 'PROCEDURE LINK', full: true },
      { key: 'procedure_file', label: 'PROCEDURE FILE', full: true },

      { section: 'process elements' },
      { key: 'elements', label: 'ELEMENTS' }
    ],
    displayName: (r) => {
      const id = r.policy_id || '';
      let name = r.policy_name || '';
      if (name.toUpperCase().startsWith('OPPORTUNITY')) {
        name = 'Opportunity';
      }
      return [id, name].filter(Boolean).join(' | ');
    },
    groupBy: ['company_id', 'department_id', 'policy_type'],
    children: ['request']
  },

  opportunity_list: {
    label: 'Opportunities',
    subtitle: 'List of all opportunities',
    endpoint: '/policies',
    pk: 'policy_id',
    icon: '🎯',
    columns: [
      { key: 'policy_name', label: 'Opportunity Name' },
      { key: 'description', label: 'Description' },
      { key: 'policy_lead', label: 'Policy Lead', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'sr_owner', label: 'SR Owner', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier1_approval', label: 'Tier 1', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier2_approval', label: 'Tier 2', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'tier3_approval', label: 'Tier 3', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'policy_type', label: 'Type' }
    ],
    fields: [],
    displayName: (r) => r.policy_name || r.policy_id,
    children: ['request']
  },

  permissions: {
    label: 'Column Permissions',
    subtitle: 'Manage column-level access control',
    endpoint: '/permissions/column-permissions',
    writeTable: 'column_permissions',
    pk: 'id',
    icon: '🛡️',
    columns: [
      { key: 'id', label: 'ID', hidden: true },
      { key: 'table_name', label: 'Table Name' },
      { key: 'column_name', label: 'Column Name' },
      { key: 'levels', label: 'Levels' },
      { key: 'positions', label: 'Positions' },
      { key: 'roles', label: 'Roles' },
      { key: 'exceptions', label: 'Exceptions' },
    ],
    fields: [
      { key: 'table_name', label: 'Table Name', type: 'schema_table' },
      { key: 'column_name', label: 'Column Name', type: 'schema_column' },
      { key: 'levels', label: 'Levels', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_level', optionLabel: 'employee_level' },
      { key: 'positions', label: 'Positions', type: 'multiselect', optionsFrom: 'employee', optionValue: 'position', optionLabel: 'position' },
      { key: 'roles', label: 'Roles', type: 'multiselect', optionsFrom: 'employee', optionValue: 'role', optionLabel: 'role' },
      { key: 'exceptions', label: 'Exceptions (Emails)', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', full: true },
    ],
    displayName: (r) => `${r.table_name}.${r.column_name}`,
  },

  // ================= RQC Process =================
  request: {
    label: 'Requests',
    subtitle: 'Manage internal requests',
    endpoint: '/table/request',
    pk: 'request_id',
    icon: '🛠️',
    children: ['comment', 'payment', 'expense', 'invoice', 'mtr', 'service', 'asset', 'contract', 'target_table', 'assigned_task', 'request_rating', 'logs'],
    columns: [
      { key: 'request_id', label: 'ID', hidden: true },
      { key: 'description', label: 'Description' },
      { key: 'request_type', label: 'Process Type', labelKey: 'col.process_type', optionsFrom: 'policy', optionValue: 'policy_id', optionLabel: 'policy_name' },
      { key: 'requester', label: 'Requester', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'sr_creater', label: 'SR Creater', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'sr_status', label: 'SR Status', labelKey: 'col.sr_status', badge: true },
      { key: 'sr_submitted_date', label: 'Submit Date', labelKey: 'col.sr_submitted_date' },
      { key: 'sr_owner', label: 'SR Owner', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'policy_lead', label: 'Policy Lead', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'process_status', label: 'Process Status', badge: true },
      { key: 'process_duration', label: 'Processing Time', labelKey: 'col.process_duration' },
      { key: 'sla_status', label: 'SLA Qualification', labelKey: 'col.sla_status', badge: true },
    ],
    fields: [
      { section: 'requester' },
      { key: 'sr_status', type: 'text', hidden: true, defaultValue: 1 },
      { key: 'requester', label: 'REQUESTER', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', defaultValue: () => authUser.employee_id, onchange: 'handleRequestTypeChange(\'requester\')', full: true, required: true },
      {
        key: 'company_id',
        label: 'MY COMPANY',
        labelKey: 'col.my_company',
        type: 'select',
        optionsFrom: 'my_company',
        optionValue: 'my_company_id',
        optionLabel: 'company_shortname',
        onchange: 'handleRequestCompanyChange()',
        required: true
      },
      { key: 'request_type', label: 'PROCESS TYPE', labelKey: 'col.process_type', type: 'select', optionsFrom: 'policy', optionValue: 'policy_id', optionLabel: 'policy_name', onchange: 'handleRequestTypeChange(\'request_type\')', required: true },
      { key: 'approval_level', labelKey: 'col.non_standard', label: 'Non Standard', type: 'select', options: ['Standard', 'Non-Standard'], defaultValue: 'Standard' },
      { key: 'process_type_description', label: 'PROCESS TYPE DESCRIPTION', type: 'textarea', createReadonly: true, editReadonly: true, full: true },
      { key: 'description', label: 'DESCRIPTION', type: 'textarea', full: true, required: true },
      { section: 'request detail' },
      { key: 'elements', label: 'ELEMENTS', type: 'multiselect', options: ['Payment', 'Invoice', 'MTR', 'Service', 'Asset', 'Contract', 'Target table', 'Assign task', 'Opportunity'], createHidden: true, editReadonly: true, full: true },
      { key: 'comment', label: 'COMMENT', type: 'textarea', full: true },
      { key: 'file', label: 'FILE', type: 'file', full: true },
    ],
    detailFields: [
      { section: 'request information' },
      { key: 'non_standard', label: 'Non Standard' },
      { key: 'request_type', label: 'Process Type', labelKey: 'col.process_type' },
      { key: 'requester', label: 'Requester' },
      { key: 'request_id', label: 'Request id' },
      { key: 'sr_creater', label: 'SR Creater' },
      { key: 'sr_created_date', label: 'Created date', labelKey: 'col.sr_created_date' },
      { key: 'sr_submitted_date', label: 'SR Submitted Date' },
      { key: 'sr_close_date', label: 'Close date', labelKey: 'col.sr_close_date' },
      { section: 'approval status' },
      { key: 'approval_flow', label: 'Approval Status', full: true },
      { section: 'process information' },
      { key: 'policy_lead', label: 'Policy Lead' },
      { key: 'sr_owner', label: 'SR Owner' },
      { key: 'process_start_date', label: 'Process Start Date' },
      { key: 'process_end_date', label: 'Process End Date' },
      { key: 'policy_sla', label: 'Process SLA (Days)', labelKey: 'col.policy_sla' },
      { key: 'process_duration', label: 'Processing Time', labelKey: 'col.process_duration' },
      { key: 'sla_status', label: 'SLA Qualification', labelKey: 'col.sla_status', badge: true, full: true },
      { key: 'elements', label: 'Elements', full: true },
    ],
    displayName: (r) => {
      let pName = r.request_type || '';
      try {
        if (typeof selectCache !== 'undefined' && selectCache['policy']) {
          const p = selectCache['policy'].find(x => x.policy_id === r.request_type);
          if (p) pName = p.policy_name || r.request_type;
        }
      } catch (e) { }
      const reqId = (window.getFormattedRequestCode ? window.getFormattedRequestCode(r) : r.request_id) || '';
      const desc = r.description || '';
      const procStatus = r.process_status || '';
      return [pName, desc, procStatus, reqId].filter(x => x !== null && x !== undefined && x !== '').join(' | ');
    },
  },

  contract: {
    label: 'Contracts',
    subtitle: 'Manage contracts',
    endpoint: '/table/contract',
    pk: 'contract_id',
    icon: '📄',
    labelTemplate: '{{type}}-{{contractspood_no}}-{{contract_name_or_description}}',
    columns: [
      { key: 'contract_id', label: 'Contract ID', hidden: true },
      { key: 'contract_label', label: 'Contract Name' },
      { key: 'contractspood_no', label: 'Contracts/PO/OD No' },
      { key: 'my_company', label: 'My Company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'contract_owner', label: 'Contract Owner', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'contractor', label: 'Contractor', optionsFrom: 'company', optionValue: 'company_id', optionLabel: 'company_fullname' },
      { key: 'type', label: 'Type', labelKey: 'col.contract_type', badge: true, options: [{ value: 69, label: 'Selling' }, { value: 70, label: 'Buying' }, { value: 71, label: 'Internal' }] },
      { key: 'contract_name_or_description', label: 'Contract Name Or Description', hidden: true },
      { key: 'contract_signed_date', label: 'Contract Signed Date' },
      { key: 'value_before_vat', label: 'Value Before VAT' },
      { key: 'vat_value', label: 'VAT Value' },
      { key: 'total_value', label: 'Total Value' },
      { key: 'currency', label: 'Currency' },
      { key: 'exchance_rate', label: 'Exchange Rate' },
      { key: 'value_before_vat_in_base_currency', label: 'Value Before VAT In Base Currency' },
      { key: 'vat_value_in_base_currency', label: 'VAT Value In Base Currency' },
      { key: 'total_value_in_base_currency', label: 'Total Value In Base Currency' },
      { key: 'request', label: 'Contract Request', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description' }
    ],
    fields: [
      { key: 'request', label: 'REQUEST', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', hidden: true },
      { key: 'my_company', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'department_id', label: 'DEPARTMENT', type: 'select', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label' },
      { key: 'contract_name_or_description', label: 'CONTRACT NAME OR DESCRIPTION', type: 'textarea', full: true, required: true },
      { key: 'type', label: 'CONTRACT TYPE', labelKey: 'col.contract_type', type: 'select', options: [{ value: 69, label: 'Selling' }, { value: 70, label: 'Buying' }, { value: 71, label: 'Internal' }], required: true, onchange: 'handleContractTypeChange(this)' },
      { key: 'operation_program_id', label: 'ACCOUNTING RULE', type: 'select', optionsFrom: 'operation_program', optionValue: 'oper_id', optionLabel: 'payment_name' },
      { key: 'value_before_vat', label: 'VALUE BEFORE VAT', type: 'text', required: true },
      { key: 'vat_value', label: 'VAT VALUE', type: 'text', required: true },
      { key: 'currency', label: 'CURRENCY', type: 'select', options: ['VND', 'USD', 'EUR', 'MMK', 'SGD', 'THB'], required: true },
      { key: 'exchance_rate', label: 'EXCHANGE RATE', type: 'text', required: true },
      { key: 'contract_owner', label: 'CONTRACT OWNER', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'contractor', label: 'CONTRACTOR', type: 'select', optionsFrom: 'company', optionValue: 'company_id', optionLabel: 'company_fullname' },
      { key: 'project', label: 'PROJECT', type: 'text' },
      { key: 'contractspood_no', label: 'CONTRACT NO', type: 'text' },
      { key: 'contract_signed_date', label: 'SIGNED DATE', type: 'date' },
    ],
    detailFields: [
      { section: 'contract information' },
      { key: 'contract_id', label: 'CONTRACT ID', full: true },
      { key: 'my_company', label: 'MY COMPANY', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', full: true },
      { key: 'contractspood_no', label: 'CONTRACT NO', full: true },
      { key: 'department_id', label: 'DEPARTMENT', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label' },
      { key: 'type', label: 'CONTRACT TYPE', labelKey: 'col.contract_type', badge: true, options: [{ value: 69, label: 'Selling' }, { value: 70, label: 'Buying' }, { value: 71, label: 'Internal' }] },
      { key: 'operation_program_id', label: 'ACCOUNTING RULE', optionsFrom: 'operation_program', full: true },
      { key: 'contract_signed_date', label: 'SIGNED DATE' },
      { section: 'financial details' },
      { key: 'value_before_vat', label: 'VALUE (EX. VAT)' },
      { key: 'vat_value', label: 'VAT VALUE' },
      { key: 'currency', label: 'CURRENCY' },
      { key: 'exchance_rate', label: 'EXCHANGE RATE' },
      { section: 'parties & project' },
      { key: 'contract_owner', label: 'CONTRACT OWNER', optionsFrom: 'employee', full: true },
      { key: 'contractor', label: 'CONTRACTOR', optionsFrom: 'company', full: true },
      { key: 'project', label: 'PROJECT', full: true },
      { key: 'request', label: 'REQUEST', optionsFrom: 'request', full: true },
    ],
    displayName: (r) => {
      const tm = { 69: 'Selling', 70: 'Buying', 71: 'Internal', '69': 'Selling', '70': 'Buying', '71': 'Internal' };
      const t = tm[r.type] || (typeof r.type === 'string' && isNaN(r.type) ? r.type : '');
      return [t, r.contractspood_no, r.contract_name_or_description || r.contract_id].filter(Boolean).join(' | ');
    },
    children: ['invoice', 'payment', 'finance_splits']
  },

  support: {
    label: 'Support',
    subtitle: 'Submit support tickets',
    endpoint: '/table/ticket',
    pk: 'ticket_id',
    icon: 'support_agent',
    children: ['ticket_comment'],
    columns: [
      { key: 'ticket_id', label: 'ID', hidden: true },
      { key: 'subdomain', label: 'Subdomain' },
      { key: 'ticket_type', label: 'Support Type', optionsFrom: 'helpdesk_policy', optionValue: 'policy_id', optionLabel: 'policy_name' },
      { key: 'requester', label: 'Requester', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'description', label: 'Description' },
      { key: 'sr_coordinator', label: 'SR Coordinator', labelKey: 'col.sr_coordinator', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'process_status', label: 'Status', badge: true },
      { key: 'rating', label: 'Rating' }
    ],
    fields: [
      { key: 'subdomain', label: 'SUBDOMAIN', type: 'text', createReadonly: true, editReadonly: true, defaultValue: () => window.location.host },
      { key: 'ticket_type', label: 'SUPPORT TYPE', type: 'select', optionsFrom: 'helpdesk_policy', optionValue: 'policy_id', optionLabel: 'policy_name' },
      { key: 'description', label: 'DESCRIPTION', type: 'textarea', full: true, required: true },
      { key: 'comment', label: 'COMMENT', type: 'textarea', full: true },
      { key: 'file', label: 'FILE', type: 'file', full: true }
    ],
    detailFields: [
      { section: 'ticket information' },
      { key: 'ticket_id', label: 'Ticket ID' },
      { key: 'ticket_type', label: 'Support Type', optionsFrom: 'helpdesk_policy', optionValue: 'policy_id', optionLabel: 'policy_name' },
      { key: 'description', label: 'Description', full: true },
      { key: 'process_status', label: 'Status', badge: true },
      { key: 'rating', label: 'Rating' },
      { key: 'subdomain', label: 'Subdomain' },
      { section: 'assignment & requester' },
      { key: 'sr_coordinator', label: 'SR Coordinator', labelKey: 'col.sr_coordinator', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'requester', label: 'Requester', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'processing_flow', label: 'Processing Flow', hidden: true }
    ],
    displayName: (r) => {
      let pName = r.ticket_type;
      try {
        if (typeof selectCache !== 'undefined' && selectCache['helpdesk_policy']) {
          const p = selectCache['helpdesk_policy'].find(x => x.policy_id === r.ticket_type);
          if (p) pName = p.policy_name;
        }
      } catch (e) { }
      return `${pName || 'Support'} | ${r.description || ''} (${r.ticket_id})`;
    }
  },

  helpdesk_policy: {
    label: 'Ticket Type',
    icon: 'label',
    endpoint: '/support/ticket-types',
    pk: 'policy_id',
    columns: [],
    fields: []
  },

  ticket_comment: {
    label: 'Chat',
    subtitle: 'Comments and attachments for tickets',
    endpoint: '/table/ticket_comment',
    pk: 'comment_id',
    icon: 'chat',
    columns: [
      { key: 'comment_id', label: 'ID', hidden: true },
      { key: 'ticket', label: 'Ticket ID' },
      { key: 'comment', label: 'Comment' },
      { key: 'tag', label: 'Tag' },
      { key: 'link', label: 'Link' },
      { key: 'comment_date', label: 'Comment Date' }
    ],
    fields: [
      { key: 'ticket', label: 'Ticket ID', type: 'select', optionsFrom: 'support', optionValue: 'ticket_id', optionLabel: 'ticket_id', createReadonly: true, editReadonly: true },
      { key: 'comment', label: 'Comment', type: 'textarea', full: true },
      { key: 'file', label: 'File', type: 'file', full: true },
      { key: 'link', label: 'Link', type: 'text', full: true },
      { key: 'reply_to', label: 'Reply To', type: 'text', hidden: true },
      { key: 'tag', label: 'Tag', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', full: true }
    ],
    displayName: (r) => r.comment_id || r.comment || 'Comment'
  },

  comment: {
    label: 'Comment',
    subtitle: 'Comments and attachments for requests',
    endpoint: '/table/comment',
    pk: 'comment_id',
    icon: '💬',
    columns: [
      { key: 'comment_id', label: 'ID', hidden: true },
      { key: 'request', label: 'Request ID' },
      { key: 'comment', label: 'Comment' },
      { key: 'tag', label: 'Tag' },
      { key: 'link', label: 'Link' },
      { key: 'comment_date', label: 'Comment Date' }
    ],
    fields: [
      { key: 'request', label: 'Request ID', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'request_id', createReadonly: true, editReadonly: true },
      { key: 'comment', label: 'Comment', type: 'textarea', full: true },
      { key: 'file', label: 'File', type: 'file', full: true },
      { key: 'link', label: 'Link', type: 'text', full: true },
      { key: 'reply_to', label: 'Reply To', type: 'text', hidden: true },
      { key: 'tag', label: 'Tag', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', full: true }
    ],
    displayName: (r) => r.comment_id || r.comment || 'Comment'
  },



  expense: {
    label: 'Expenses',
    subtitle: 'Manage expense records',
    endpoint: '/table/expense',
    pk: 'id',
    icon: 'receipt_long',
    columns: [
      { key: 'description', label: 'Description' },
      { key: 'id__request', label: 'Request', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description' },
      { key: 'id__employee', label: 'Employee', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'id__my_company', label: 'My Company', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'value_before_vat', label: 'Value Before VAT' },
      { key: 'vat_value', label: 'VAT Value' },
      { key: 'id__currency', label: 'Currency' },
      { key: 'exchange_rate', label: 'Exchange Rate' },
      { key: 'id__expense_type', label: 'Expense Type' },
      { key: 'id__expense_cost', label: 'Expense Cost' },
      { key: 'id__finance_category', label: 'Finance Category', optionsFrom: 'finance', optionValue: 'finance_id', optionLabel: 'finance_account_name' },
      { key: 'fy', label: 'Fiscal Year' }
    ],
    fields: [
      { section: 'expense details' },
      { key: 'description', label: 'DESCRIPTION', type: 'textarea', full: true, required: true },
      { key: 'id__request', label: 'REQUEST', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', full: true },
      { key: 'id__employee', label: 'EMPLOYEE', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'id__my_company', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { section: 'financial values' },
      { key: 'value_before_vat', label: 'VALUE BEFORE VAT', type: 'text', required: true },
      { key: 'vat_value', label: 'VAT VALUE', type: 'text', defaultValue: '0' },
      { key: 'id__currency', label: 'CURRENCY', type: 'select', optionsFrom: 'account_currency', optionValue: 'code', optionLabel: 'label' },
      { key: 'exchange_rate', label: 'EXCHANGE RATE', type: 'text', defaultValue: '1' },
      { section: 'classification' },
      { key: 'id__expense_type', label: 'EXPENSE TYPE', type: 'text' },
      { key: 'id__expense_cost', label: 'EXPENSE COST', type: 'text' },
      { key: 'id__finance_category', label: 'FINANCE CATEGORY', type: 'select', optionsFrom: 'finance', optionValue: 'finance_id', optionLabel: 'finance_account_name' },
      { key: 'fy', label: 'FISCAL YEAR', type: 'text' }
    ],
    displayName: (r) => r.description || r.id__expense_type || `Expense #${r.id}`
  },

  payment: {
    label: 'Payments',
    subtitle: 'Manage scheduled payments',
    endpoint: '/table/payment',
    pk: 'payment_id',
    icon: '💳',
    columns: [
      { key: 'payment_description', label: 'Payment Description' },
      { key: 'operation_program_id', label: 'Accounting Rule', optionsFrom: 'operation_program', optionValue: 'oper_id', optionLabel: 'payment_name' },
      { key: 'payment_type', label: 'Payment Type' },
      { key: 'payment_status', label: 'Payment Status', badge: true },
      { key: 'due_date', label: 'Due Date' },
      { key: 'payment_date', label: 'Payment Date' },
      { key: 'value', label: 'Value' },
      { key: 'vat', label: 'VAT' },
      { key: 'total_value', label: 'Total Value' },
      { key: 'currency', label: 'Currency' },
      { key: 'exchange_rate', label: 'Exchange Rate' },
      { key: 'value_in_vnd', label: 'Value In Base Currency' },
      { key: 'payment_method', label: 'Payment Method' },
      { key: 'my_company', label: 'My Company', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'counter_party', label: 'Pay to / Pay from', labelKey: 'col.pay_to_from' },
      { key: 'transaction_id', label: 'Transaction ID' },
      { key: 'request', label: 'Request', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description' },
      { key: 'payment_period', label: 'Payment Period' },
      { key: 'payment_request', label: 'Payment Request', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description' }
    ],
    fields: [
      { section: 'payment summary' },
      {
        key: 'my_company',
        label: 'MY COMPANY',
        labelKey: 'col.my_company',
        type: 'select',
        optionsFrom: 'my_company',
        optionValue: 'my_company_id',
        optionLabel: 'company_shortname',
        onchange: 'handlePaymentCompanyChange()',
        required: true,
        defaultValue: () => {
          if (typeof authUser !== 'undefined' && authUser && authUser.company_id && typeof selectCache !== 'undefined' && selectCache['my_company']) {
            const comp = selectCache['my_company'].find(c => String(c.my_company_id) === String(authUser.company_id));
            if (comp) return comp.my_company_id;
          }
          return '';
        }
      },
      { key: 'currency', label: 'CURRENCY', type: 'select', optionsFrom: 'account_currency', optionValue: 'code', optionLabel: 'label', onchange: 'handlePaymentValueChange()', required: true },
      { key: 'value', label: 'VALUE', type: 'text', onchange: 'handlePaymentValueChange()', required: true },
      { key: 'vat', label: 'VAT', type: 'text', onchange: 'handlePaymentValueChange()', defaultValue: '0' },
      { key: 'total_value', label: 'TOTAL VALUE', type: 'text', createReadonly: true, editReadonly: true },
      { key: 'exchange_rate', label: 'EXCHANGE RATE', type: 'text', onchange: 'handlePaymentValueChange()', required: true },
      { key: 'value_in_vnd', label: 'VALUE IN BASE CURRENCY', type: 'text', createReadonly: true, editReadonly: true },
      { key: 'payment_method', label: 'PAYMENT METHOD', type: 'segmented', options: ['Bank TT', 'Cash', 'Other'], defaultValue: 'Bank TT', required: true },
      { key: 'due_date', label: 'DUE DATE', type: 'date', minDate: 'today', required: true },
      { section: 'payment information' },
      { key: 'payment_type', label: 'PAYMENT TYPE', type: 'segmented', options: [{ value: 61, label: 'Outgoing' }, { value: 60, label: 'Incoming' }], defaultValue: 61, onchange: 'handlePaymentTypeChange()', required: true },
      { key: 'operation_program_id', label: 'Accounting Rule', type: 'select', optionsFrom: 'operation_program', optionValue: 'oper_id', optionLabel: 'payment_name', full: true },
      { key: 'payment_description', label: 'PAYMENT DESCRIPTION', type: 'textarea', full: true, required: true },
      { key: 'payment_term', label: 'PAYMENT CONDITION', type: 'textarea', full: true },
      { key: 'payment_period', label: 'PAYMENT PERIOD', type: 'number', required: true },
      { section: 'parties' },
      { key: 'counter_party', label: 'COUNTER PARTY', type: 'counter_party', full: true, required: true },
      { key: 'bank_info', label: 'BANK INFO', type: 'textarea', full: true },
      { key: 'request', label: 'REQUEST', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', hidden: true },
      { key: 'contract_id', label: 'CONTRACT ID', type: 'select', optionsFrom: 'contract', optionValue: 'contract_id', optionLabel: 'contract_name_or_description', hidden: true },
      { key: 'source', label: 'SOURCE', type: 'select', options: ['Contract', 'Request'], defaultValue: 'Request', hidden: true },
      { key: 'payment_request', label: 'PAYMENT REQUEST', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', hidden: true },
      { key: 'transaction_id', label: 'TRANSACTION ID', labelKey: 'col.transaction_id', type: 'select', optionsFrom: 'mtr', optionValue: 'transaction_id', optionLabel: 'description', hidden: true },
      { key: 'finance_splits', label: 'Allocations', type: 'finance_splits', full: true, hidden: true }
    ],
    detailFields: [
      { section: 'payment summary' },
      { key: 'due_date', label: 'DUE DATE' },
      { key: 'payment_date', label: 'PAYMENT DATE' },
      { key: 'value', label: 'VALUE' },
      { key: 'vat', label: 'VAT' },
      { key: 'total_value', label: 'TOTAL VALUE' },
      { key: 'currency', label: 'CURRENCY' },
      { key: 'exchange_rate', label: 'EXCHANGE RATE' },
      { key: 'value_in_vnd', label: 'VALUE IN BASE CURRENCY' },
      { section: 'payment information' },
      { key: 'payment_id', label: 'PAYMENT ID' },
      { key: 'contract_id', label: 'CONTRACT ID', optionsFrom: 'contract', full: true },
      { key: 'operation_program_id', label: 'ACCOUNTING RULE', optionsFrom: 'operation_program' },
      { key: 'payment_description', label: 'PAYMENT DESCRIPTION' },
      { key: 'payment_term', label: 'PAYMENT CONDITION', full: true },
      { key: 'payment_period', label: 'PAYMENT PERIOD' },
      { key: 'payment_method', label: 'PAYMENT METHOD' },
      { section: 'parties' },
      { key: 'my_company', label: 'MY COMPANY', labelKey: 'col.my_company', full: true },
      { key: 'counter_party', label: 'PAY TO', full: true },
      { section: 'request information' },
      { key: 'request', label: 'REQUEST', optionsFrom: 'request', full: true },
      { key: 'payment_request', label: 'PAYMENT REQUEST', optionsFrom: 'request', full: true },
      { key: 'transaction_id', label: 'TRANSACTION ID', labelKey: 'col.transaction_id', optionsFrom: 'mtr', full: true }
    ],
    displayName: (r) => r.payment_description || r.payment_id,
    children: ['mtr', 'finance_splits'],
  },

  invoice: {
    label: 'Invoices',
    subtitle: 'Manage generated invoices',
    endpoint: '/table/invoice',
    pk: 'invoice_id',
    icon: '📁',
    groupBy: ['invoice_status', 'invoice_type', 'currency'],
    columns: [
      { key: 'invoice_id', label: 'ID', hidden: true },
      { key: 'contract_id', label: 'Contract', optionsFrom: 'contract', optionValue: 'contract_id', hidden: true },
      { key: 'invoice_no', label: 'Invoice No.' },
      { key: 'invoice_type', label: 'Type', badge: true },
      { key: 'operation_program_id', label: 'Accounting Rule', optionsFrom: 'operation_program', optionValue: 'oper_id', optionLabel: 'payment_name' },
      { key: 'payment_method', label: 'Payment Method' },
      { key: 'invoice_status', label: 'Invoice Status', labelKey: 'col.invoice_status', badge: true },
      { key: 'invoice_date', label: 'Sent or Received Date' },
      { key: 'value_before_vat', label: 'Value Before VAT' },
      { key: 'vat_value', label: 'VAT Value' },
      { key: 'total_value', label: 'Total Value' },
      { key: 'currency', label: 'Currency' },
      { key: 'description', label: 'Description' },
      { key: 'exchange_rate', label: 'Exchange Rate' },
      { key: 'value_in_vnd', label: 'Value Before VAT in Base Currency' },
      { key: 'vat_value_in_vnd', label: 'VAT Value in Base Currency' },
      { key: 'total_value_in_vnd', label: 'Total Value in Base Currency' },
      { key: 'request', label: 'Request', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', hidden: true },
      { key: 'attached_file', label: 'Attached File', hidden: true }
    ],
    fields: [
      { key: 'request', label: 'Request ID', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', required: true },
      { key: 'contract_id', label: 'CONTRACT ID', type: 'select', optionsFrom: 'contract', optionValue: 'contract_id', optionLabel: 'contract_name_or_description' },
      { key: 'source', label: 'SOURCE', type: 'select', options: ['Contract', 'Request'], defaultValue: 'Request', hidden: true },
      { key: 'invoice_no', label: 'Invoice No.', type: 'text', required: true },
      { key: 'operation_program_id', label: 'Accounting Rule', type: 'select', optionsFrom: 'operation_program', optionValue: 'oper_id', optionLabel: 'payment_name' },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
      { key: 'invoice_type', label: 'Type', type: 'segmented', options: ['Selling', 'Buying', 'Internal'], defaultValue: 'Selling' },
      { key: 'invoice_status', label: 'Invoice Status', labelKey: 'col.invoice_status', type: 'segmented', options: [{ value: 34, label: 'Draft' }, { value: 36, label: 'Issued' }, { value: 37, label: 'Paid' }, { value: 38, label: 'Void' }], defaultValue: 34 },
      { key: 'payment_method', label: 'Payment Method', type: 'text' },
      { key: 'invoice_date', label: 'Invoice Date', type: 'date', required: true },
      { key: 'my_company', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'counter_party', label: 'Company', type: 'select', optionsFrom: 'company', optionValue: 'company_id' },
      { key: 'request_date', label: 'Request Date', type: 'date' },
      { key: 'invoice_request', label: 'Invoice Request', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', hidden: true },
      { key: 'value_before_vat', label: 'Value (Ex. VAT)', type: 'text', required: true, onchange: 'handleInvoiceValueChange()' },
      { key: 'vat_value', label: 'VAT Value', type: 'text', onchange: 'handleInvoiceValueChange()' },
      { key: 'currency', label: 'Currency', type: 'select', optionsFrom: 'account_currency', optionValue: 'code', optionLabel: 'label', required: true, onchange: 'handleInvoiceValueChange()' },
      { key: 'exchange_rate', label: 'Exchange Rate', type: 'text', onchange: 'handleInvoiceValueChange()' },
      { key: 'total_value', label: 'Total Value', type: 'text', createReadonly: true, editReadonly: true },
      { key: 'value_in_vnd', label: 'Value in Base Currency', type: 'text', createReadonly: true, editReadonly: true, hidden: true },
      { key: 'vat_value_in_vnd', label: 'VAT Value in Base Currency', type: 'text', createReadonly: true, editReadonly: true, hidden: true },
      { key: 'total_value_in_vnd', label: 'Total Value in Base Currency', type: 'text', createReadonly: true, editReadonly: true, hidden: true },
      { key: 'attached_file', label: 'Attached File', type: 'file', full: true }
    ],
    detailFields: [
      { section: 'invoice summary' },
      { key: 'description', label: 'DESCRIPTION', full: true },
      { key: 'contract_id', label: 'CONTRACT', optionsFrom: 'contract', optionValue: 'contract_id' },
      { key: 'invoice_no', label: 'INVOICE NO' },
      { key: 'invoice_status', label: 'INVOICE STATUS', labelKey: 'col.invoice_status' },
      { key: 'payment_method', label: 'PAYMENT METHOD' },
      { key: 'invoice_type', label: 'INVOICE TYPE' },
      { key: 'invoice_date', label: 'INVOICE DATE' },
      { key: 'my_company', label: 'MY COMPANY', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', full: true },
      { key: 'counter_party', label: 'COMPANY', optionsFrom: 'company', optionValue: 'company_id', full: true },
      { section: 'financial information' },
      { key: 'currency', label: 'CURRENCY' },
      { key: 'exchange_rate', label: 'EXCHANGE RATE' },
      { key: 'value_before_vat', label: 'VALUE BEFORE VAT' },
      { key: 'value_in_vnd', label: 'VALUE BEFORE VAT IN BASE CURRENCY' },
      { key: 'vat_value', label: 'VAT VALUE' },
      { key: 'vat_value_in_vnd', label: 'VAT VALUE IN BASE CURRENCY' },
      { key: 'total_value', label: 'TOTAL VALUE' },
      { key: 'total_value_in_vnd', label: 'TOTAL VALUE IN BASE CURRENCY' },
      { section: 'request information' },
      { key: 'request', label: 'REQUEST', optionsFrom: 'request', optionValue: 'request_id', full: true },
      { key: 'invoice_request', label: 'INVOICE REQUEST', optionsFrom: 'request', optionValue: 'request_id', full: true },
      { key: 'request_date', label: 'REQUEST DATE', full: true },
      { key: 'attached_file', label: 'ATTACHED FILE', type: 'file', full: true }
    ],
    displayName: (r) => r.invoice_no || r.description || r.invoice_id,
    children: ['finance_splits']
  },

  mtr: {
    label: 'MTR Transactions',
    subtitle: 'Manage internal money transfers',
    endpoint: '/table/mtr',
    pk: 'transaction_id',
    icon: '💹',
    groupBy: ['company_id', 'account_status', 'transaction_type', 'currency'],
    columns: [
      { key: 'transaction_id', label: 'ID', hidden: true },
      { key: 'account', label: 'Account', optionsFrom: 'account', optionValue: 'account_id', optionLabel: 'account_name' },
      { key: 'company_id', label: 'My Company', labelKey: 'col.my_company' },
      { key: 'transaction_type', label: 'Type' },
      { key: 'currency', label: 'Currency' },
      { key: 'amount', label: 'Amount' },
      { key: 'status', label: 'Status', badge: true },
      { key: 'transaction_date', label: 'Date' },
    ],
    fields: [
      { key: 'request', label: 'Request ID', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', required: true },
      { key: 'account', label: 'Account ID', type: 'select', optionsFrom: 'account', optionValue: 'account_id', optionLabel: 'account_name', required: true },
      { key: 'transaction_type', label: 'Type', type: 'segmented', options: ['Inbound', 'Outbound', 'Internal'], required: true },
      { key: 'amount', label: 'Amount', type: 'text', required: true },
      { key: 'exchange_rate', label: 'Exchange Rate', type: 'text' },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
      { key: 'note', label: 'Note', type: 'textarea', full: true },
      { key: 'status', label: 'Status', type: 'segmented', options: [{ value: 55, label: 'Draft' }, { value: 56, label: 'Approved' }], defaultValue: 55 },
      { key: 'transaction_date', label: 'Transaction Date', type: 'date', required: true },
    ],
    displayName: (r) => r.description || r.transaction_id,
  },

  operation_program: {
    label: 'Accounting Rules',
    subtitle: 'Manage accounting rules (payment names)',
    endpoint: '/table/operation_program',
    pk: 'oper_id',
    icon: 'event',
    columns: [
      { key: 'oper_id', label: 'ID', hidden: true },
      { key: 'payment_code', label: 'Payment Code' },
      { key: 'payment_name', label: 'Payment Name' },
      { key: 'payment_type', label: 'Payment Type' },
      { key: 'finance_mappings', label: 'Finance Mappings' },
      { key: 'company_id', label: 'Company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'department_id', label: 'Department', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label' },
      { key: 'description', label: 'Description' }
    ],
    fields: [
      { key: 'payment_code', label: 'Payment Code', type: 'text' },
      { key: 'payment_name', label: 'Payment Name', type: 'text', required: true },
      { key: 'payment_type', label: 'Payment Type', type: 'multiselect', options: ['Contract - Selling', 'Contract - Buying', 'Invoice', 'Payment'], required: true },
      { key: 'company_id', label: 'Company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', required: true },
      { key: 'department_id', label: 'Department', type: 'select', optionsFrom: 'department', optionValue: 'department_id', optionLabel: 'department_label' },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
      { key: 'finance_mappings', label: 'Finance Mappings', type: 'finance_mappings', full: true }
    ],
    displayName: (r) => {
      const code = r.payment_code || '';
      const name = r.payment_name || '';
      let deptName = '';
      if (r.department_id) {
        deptName = r.department_id;
        if (typeof selectCache !== 'undefined' && selectCache['department']) {
          const dept = selectCache['department'].find(d => String(d.department_id) === String(r.department_id));
          if (dept) deptName = dept.department_label || dept.department_name;
        }
      }
      const deptPart = deptName ? deptName + (code ? ' ' : '') : '';
      const prefix = deptPart + code;
      return prefix ? `${prefix} | ${name}` : name || r.oper_id;
    }
  },

  finance: {
    label: 'Finance Category',
    subtitle: 'Manage finance categories',
    endpoint: '/table/finance',
    pk: 'fcid',
    icon: '📊',
    children: ['finance_logs'],
    columns: [
      { key: 'fcid', label: 'ID', hidden: true },
      { key: 'finance_account_number', label: 'Account Number' },
      { key: 'finance_account_name', label: 'Account Name' },
      { key: 'finance_account_standard', label: 'Standard', hidden: true },
      { key: 'operation_type', label: 'Operation Type', hidden: true },
      { key: 'finance_type', label: 'Finance Type', hidden: true },
      { key: 'opening_debit', label: 'Debit đầu kỳ' },
      { key: 'opening_credit', label: 'Credit đầu kỳ' },
      { key: 'in_period_debit', label: 'Debit trong kỳ' },
      { key: 'in_period_credit', label: 'Credit trong kỳ' },
      { key: 'closing_debit', label: 'Debit cuối kỳ' },
      { key: 'closing_credit', label: 'Credit cuối kỳ' },
      { key: 'closing_balance', label: 'Closing Balance' }
    ],
    fields: [
      { key: 'fcid', label: 'FCID', type: 'text', required: true },
      { key: 'finance_account_number', label: 'ACCOUNT NUMBER', type: 'text', required: true },
      { key: 'finance_account_name', label: 'ACCOUNT NAME', type: 'text', required: true },
      { key: 'finance_account_standard', label: 'STANDARD', type: 'text' },
      { key: 'operation_type', label: 'OPERATION TYPE', type: 'text' },
      { key: 'finance_type', label: 'FINANCE TYPE', type: 'text' },
      { key: 'english_name', label: 'ENGLISH NAME', type: 'text' },
      { key: 'description', label: 'DESCRIPTION', type: 'textarea' },
      { key: 'example', label: 'EXAMPLE', type: 'textarea' },
      { key: 'status', label: 'STATUS', type: 'segmented', options: [{ value: 57, label: 'Active' }, { value: 58, label: 'Inactive' }], defaultValue: 57 },
      { key: 'department', label: 'DEPARTMENT', type: 'text' }
    ],
    detailFields: [
      { section: 'general information' },
      { key: 'fcid', label: 'FCID' },
      { key: 'finance_account_number', label: 'ACCOUNT NUMBER' },
      { key: 'finance_account_name', label: 'ACCOUNT NAME' },
      { key: 'finance_account_standard', label: 'STANDARD' },
      { key: 'operation_type', label: 'OPERATION TYPE' },
      { key: 'finance_type', label: 'FINANCE TYPE' },
      { key: 'status', label: 'STATUS' },
      { section: 'details' },
      { key: 'english_name', label: 'ENGLISH NAME' },
      { key: 'description', label: 'DESCRIPTION' },
      { key: 'example', label: 'EXAMPLE' },
      { key: 'department', label: 'DEPARTMENT' },
      { section: 'balances' },
      { key: 'opening_debit', label: 'Debit đầu kỳ' },
      { key: 'opening_credit', label: 'Credit đầu kỳ' },
      { key: 'in_period_debit', label: 'Debit trong kỳ' },
      { key: 'in_period_credit', label: 'Credit trong kỳ' },
      { key: 'closing_debit', label: 'Debit cuối kỳ' },
      { key: 'closing_credit', label: 'Credit cuối kỳ' }
    ],
    displayName: (r) => (r.finance_account_number && r.finance_account_name) ? `${r.finance_account_number} - ${r.finance_account_name}` : r.fcid,
  },

  finance_logs: {
    label: 'Finance Logs',
    subtitle: 'Track financial transactions',
    endpoint: '/table/finance_logs',
    pk: 'finance_log_id',
    icon: 'history',
    groupBy: ['request', 'source', 'request_type', 'nature', 'finance_id'],
    columns: [
      { key: 'finance_log_id', label: 'Log ID' },
      { key: 'source', label: 'Source', badge: true },
      { key: 'reference_id', label: 'Reference ID' },
      { key: 'request', label: 'Request', labelKey: 'col.request', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description' },
      { key: 'request_type', label: 'Request Type', labelKey: 'col.request_type', optionsFrom: 'policy', optionValue: 'policy_id', optionLabel: 'policy_name' },
      { key: 'finance_id', label: 'Finance Account', optionsFrom: 'finance', optionValue: 'fcid', optionLabel: 'finance_account_name' },
      { key: 'nature', label: 'Nature', badge: true },
      { key: 'value', label: 'Value' },
      { key: 'transaction_date', label: 'Transaction Date' }
    ],
    fields: [
      { key: 'finance_log_id', label: 'LOG ID', type: 'text', required: true },
      { key: 'source', label: 'SOURCE', type: 'select', options: ['Contract', 'Payment', 'Invoice'], required: true },
      { key: 'reference_id', label: 'REFERENCE ID', type: 'text', required: true },
      { key: 'request', label: 'REQUEST', labelKey: 'col.request', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description' },
      { key: 'request_type', label: 'REQUEST TYPE', labelKey: 'col.request_type', type: 'select', optionsFrom: 'policy', optionValue: 'policy_id', optionLabel: 'policy_name' },
      { key: 'finance_id', label: 'FINANCE ACCOUNT', type: 'select', optionsFrom: 'finance', optionValue: 'fcid', optionLabel: 'finance_account_name', required: true },
      { key: 'nature', label: 'NATURE', type: 'segmented', options: ['Debit', 'Credit'], required: true },
      { key: 'value', label: 'VALUE', type: 'text', required: true },
      { key: 'transaction_date', label: 'TRANSACTION DATE', type: 'date', required: true }
    ],
    detailFields: [
      { section: 'log details' },
      { key: 'finance_log_id', label: 'LOG ID' },
      { key: 'source', label: 'SOURCE' },
      { key: 'reference_id', label: 'REFERENCE ID' },
      { key: 'request', label: 'REQUEST', labelKey: 'col.request', optionsFrom: 'request' },
      { key: 'request_type', label: 'REQUEST TYPE', labelKey: 'col.request_type', optionsFrom: 'policy' },
      { key: 'finance_id', label: 'FINANCE ACCOUNT', optionsFrom: 'finance' },
      { key: 'nature', label: 'NATURE' },
      { key: 'value', label: 'VALUE' },
      { key: 'transaction_date', label: 'TRANSACTION DATE' }
    ],
    displayName: (r) => `${r.finance_log_id} | ${r.source || 'Payment'}: ${r.reference_id} | ${r.nature} | ${r.value}`,
  },

  account: {
    label: 'Account',
    subtitle: 'Manage financial accounts',
    endpoint: '/table/account',
    pk: 'account_id',
    icon: '🏦',
    groupBy: ['company_entity', 'account_status', 'type', 'currency'],
    columns: [
      { key: 'account_id', label: 'ID', hidden: true },
      { key: 'account_name', label: 'Account Name' },
      { key: 'type', label: 'Type' },
      { key: 'balance', label: 'Balance' },
      { key: 'currency', label: 'Currency' },
      { key: 'exchange_rate', label: 'Exchange Rate' },
      { key: 'balance_in_vnd', label: 'Balance in Base Currency' },
      { key: 'account_infor', label: 'Account Info' },
      { key: 'account_status', label: 'Status', badge: true },
      { key: 'bank_name', label: 'Bank Name' },
      { key: 'account_number', label: 'Account No.' },
      { key: 'transaction_managed_by', label: 'Transaction Managed By', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'finance_control', label: 'Finance Control', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'id_request', label: 'Request ID' },
      { key: 'company_entity', label: 'My Company', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', hidden: true }
    ],
    fields: [
      { section: 'account summary' },
      { key: 'company_entity', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', createReadonly: true, editReadonly: true },
      { key: 'account_name', label: 'ACCOUNT NAME', type: 'text', required: true },
      { key: 'account_number', label: 'ACCOUNT NUMBER', type: 'text' },
      { key: 'bank_name', label: 'BANK NAME', type: 'text' },
      { key: 'account_label', label: 'ACCOUNT LABEL', type: 'text', createReadonly: true, editReadonly: true, virtual: true, full: true },
      { key: 'type', label: 'TYPE', type: 'segmented', options: ['Bank', 'Cash', 'Other'], required: true },
      { key: 'account_status', label: 'ACCOUNT STATUS', type: 'segmented', options: [{ value: 19, label: 'Open' }, { value: 20, label: 'Closed' }], defaultValue: 19 },
      { section: 'financial information' },
      { key: 'currency', label: 'CURRENCY', type: 'select', optionsFrom: 'cms_currency', optionValue: 'code', optionLabel: 'label', required: true },
      { key: 'exchange_rate', label: 'EXCHANGE RATE', type: 'text', required: true },
      { section: 'management & control' },
      { key: 'transaction_managed_by', label: 'TRANSACTION MANAGED BY', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', full: true, required: true },
      { key: 'finance_control', label: 'FINANCE CONTROL', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', full: true },
      { section: 'additional information' },
      { key: 'id_request', label: 'REQUEST ID', type: 'text', hidden: true },
      { key: 'account_infor', label: 'ACCOUNT INFOR', type: 'textarea', full: true }
    ],
    detailFields: [
      { section: 'account' },
      { key: 'company_entity', label: 'MY COMPANY', labelKey: 'col.my_company' },
      { key: 'account_name', label: 'ACCOUNT NAME' },
      { key: 'latest_transaction_date', label: 'LATEST TRANSACTION' },
      { key: 'type', label: 'TYPE' },
      { key: 'account_number', label: 'ACCOUNT NUMBER' },
      { key: 'bank_name', label: 'BANK NAME' },
      { section: 'financial information' },
      { key: 'currency', label: 'CURRENCY' },
      { key: 'exchange_rate', label: 'EXCHANGE RATE' },
      { key: 'balance', label: 'BALANCE' },
      { key: 'balance_in_vnd', label: 'BALANCE IN VN' },
      { section: 'management & control' },
      { key: 'transaction_managed_by', label: 'TRANSACTION MANAGED BY', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'finance_control', label: 'FINANCE CONTROL', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { section: 'additional information' },
      { key: 'id_request', label: 'REQUEST ID' },
      { key: 'request', label: 'REQUEST', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', full: true },
      { key: 'account_infor', label: 'ACCOUNT INFOR' }
    ],
    displayName: (r) => r.account_name || r.account_id,
    children: ['mtr']
  },

  target_table: {
    label: 'Target table',
    subtitle: 'Manage target records to Edit/Delete',
    endpoint: '/table/target_table',
    pk: 'target_table_id',
    icon: '🎯',
    columns: [
      { key: 'target_table_id', label: 'ID', hidden: true },
      { key: 'type', label: 'Type' },
      { key: 'table_name', label: 'Table' },
      { key: 'record_ids', label: 'Record IDs' }
    ],
    fields: [
      { key: 'type', label: 'TYPE', type: 'segmented', options: ['Edit', 'Delete'], defaultValue: 'Edit', required: true },
      {
        key: 'table_name',
        label: 'TABLE',
        type: 'select',
        options: [
          { value: 'employee', label: 'Employee' },
          { value: 'my_company', label: 'My Company' },
          { value: 'company', label: 'Customer' },
          { value: 'asset', label: 'Asset' },
          { value: 'service', label: 'Service' },
          { value: 'contact', label: 'Contact' },
          { value: 'policy', label: 'Process' }
        ],
        required: true,
        onchange: 'handleTargetTableChange()'
      },
      { key: 'record_ids', label: 'RECORD IDS', type: 'target_record_multiselect', full: true, required: true },
      { key: 'request', label: 'REQUEST', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', hidden: true }
    ],
    detailFields: [
      { key: 'type', label: 'Type' },
      { key: 'table_name', label: 'Table' },
      { key: 'record_ids', label: 'Record IDs' }
    ],
    displayName: (r) => `${r.type} ${r.table_name}: ${Array.isArray(r.record_ids) ? r.record_ids.join(', ') : r.record_ids || ''}`
  },

  service: {
    label: 'Services',
    subtitle: 'Manage company services',
    endpoint: '/table/service',
    pk: 'service_id',
    icon: '⚙️',
    groupBy: ['my_company', 'status', 'service_type'],
    columns: [
      { key: 'service_name', label: 'Service Name' },
      { key: 'service_id', label: 'Service Code' },
      { key: 'service_type', label: 'Type' },
      { key: 'status', label: 'Status', badge: true },
      { key: 'note', label: 'Note' },
      { key: 'start_date', label: 'Start Date' },
      { key: 'end_date', label: 'End Date' },
      { key: 'my_company', label: 'My Company', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'request', label: 'Request', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description' },
    ],
    fields: [
      { section: 'service information' },
      { key: 'my_company', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'service_name', label: 'SERVICE NAME', type: 'text', required: true },
      { key: 'service_type', label: 'SERVICE TYPE', type: 'select_with_add', onchange: 'handleServiceTypeChange()', required: true },
      { key: 'status', label: 'SERVICE STATUS', type: 'select', options: [{ value: 26, label: 'not_started_yet' }, { value: 27, label: 'on_going' }, { value: 28, label: 'going_to_expired' }, { value: 29, label: 'expired' }], defaultValue: 26 },
      { key: 'service_owner', label: 'SERVICE OWNER', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', required: true },
      { key: 'note', label: 'NOTE', type: 'textarea', full: true },
      { key: 'service_id', label: 'SERVICE CODE', type: 'text', hint: 'Auto-generated code, feel free to edit if needed', hidden: true },
      { section: 'service period' },
      { key: 'start_date', label: 'START DATE', type: 'date', required: true },
      { key: 'end_date', label: 'END DATE', type: 'date', required: true },
      { key: 'request', label: 'REQUEST', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', hidden: true }
    ],
    detailFields: [
      { section: 'service information' },
      { key: 'my_company', label: 'MY COMPANY', labelKey: 'col.my_company', full: true },
      { key: 'service_owner', label: 'SERVICE OWNER', full: true },
      { key: 'service_id', label: 'SERVICE CODE', hidden: true },
      { key: 'service_type', label: 'SERVICE TYPE', hidden: true },
      { key: 'note', label: 'NOTE' },
      { section: 'service period' },
      { key: 'start_date', label: 'START DATE' },
      { key: 'end_date', label: 'END DATE' },
      { key: 'request', label: 'REQUEST', hidden: true }
    ],
    displayName: (r) => r.service_id || r.service_name,
  },

  asset: {
    label: 'Assets',
    subtitle: 'Manage company assets',
    endpoint: '/table/asset',
    pk: 'office_asset_id',
    icon: '📦',
    columns: [
      { key: 'office_asset_id', label: 'Asset Code', hidden: true },
      { key: 'asset_name', label: 'Asset Name' },
      { key: 'type', label: 'Type' },
      { key: 'status', label: 'Status', badge: true },
      { key: 'qty', label: 'Qty' },
      { key: 'identity_number', label: 'Identity Number' },
      { key: 'purchase_date', label: 'Purchase Date' },
      { key: 'purchase_cost', label: 'Purchase Cost' },
      { key: 'currency', label: 'Currency' },
      { key: 'exchange_rate', label: 'Exchange Rate' },
      { key: 'current_owner', label: 'Current Owner', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'location', label: 'Location' },
      { key: 'request', label: 'Request', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description' },
      { key: 'id__my_company', label: 'My Company', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' }
    ],
    fields: [
      { section: 'asset information' },
      { key: 'asset_name', label: 'ASSET NAME', type: 'text', required: true },
      { key: 'type', label: 'TYPE', type: 'select_with_add', options: ['Accessories', 'Nội thất văn phòng', 'Electronics', 'Khác'], onchange: 'handleAssetTypeChange()', required: true },
      { key: 'status', label: 'STATUS', type: 'select', options: [{ value: 21, label: 'failured' }, { value: 22, label: 'in_used' }, { value: 23, label: 'no_used' }], defaultValue: 21, required: true },
      { key: 'qty', label: 'QTY', type: 'number', required: true },
      { key: 'note', label: 'NOTE', type: 'textarea', full: true },
      { key: 'office_asset_id', label: 'ASSET CODE', type: 'text', hint: 'Auto-generated code, feel free to edit if needed' },
      { section: 'ownership & location' },
      { key: 'current_owner', label: 'CURRENT OWNER', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', required: true },
      { key: 'location', label: 'LOCATION', type: 'select', optionsFrom: 'my_location', optionValue: 'my_location_id', required: true },
      { key: 'id__my_company', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { section: 'financial' },
      { key: 'purchase_date', label: 'PURCHASE DATE', type: 'date' },
      { key: 'purchase_cost', label: 'PURCHASE COST', type: 'text', oninput: 'handleAssetValueChange()', required: true },
      { key: 'currency', label: 'CURRENCY', type: 'select', optionsFrom: 'account_currency', optionValue: 'code', optionLabel: 'label', onchange: 'handleAssetValueChange()', required: true },
      { key: 'exchange_rate', label: 'EXCHANGE RATE', type: 'text', oninput: 'handleAssetValueChange()' },
      { key: 'value_in_base_currency', label: 'VALUE IN BASE CURRENCY', type: 'text', createReadonly: true, editReadonly: true },
      { section: 'identification' },
      { key: 'identity_number', label: 'IDENTITY NUMBER', type: 'text' },
      { key: 'request', label: 'REQUEST', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', onchange: 'handleAssetRequestChange()', hidden: true }
    ],
    detailFields: [
      { section: 'asset information' },
      { key: 'office_asset_id', label: 'ASSET CODE' },
      { key: 'qty', label: 'QTY' },
      { key: 'note', label: 'NOTE' },
      { section: 'ownership & location' },
      { key: 'current_owner', label: 'CURRENT OWNER' },
      { key: 'location', label: 'LOCATION' },
      { key: 'id__my_company', label: 'MY COMPANY', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', full: true },
      { section: 'financial' },
      { key: 'purchase_date', label: 'PURCHASE DATE' },
      { key: 'purchase_cost', label: 'PURCHASE COST' },
      { key: 'currency', label: 'CURRENCY' },
      { key: 'exchange_rate', label: 'EXCHANGE RATE' },
      { key: 'value_in_base_currency', label: 'VALUE IN BASE CURRENCY' },
      { section: 'identification' },
      { key: 'identity_number', label: 'IDENTITY NUMBER' },
      { key: 'request', label: 'REQUEST', hidden: true }
    ],
    displayName: (r) => r.office_asset_id || r.asset_name,
  },

  exception_rules: {
    label: 'Menu',
    subtitle: 'Manage slice and automation access',
    endpoint: '/table/exception_rules',
    pk: 'id',
    icon: '🔎',
    columns: [
      { key: 'id', label: 'ID', hidden: true },
      { key: 'name', label: 'Rule Name' },
      { key: 'table_name', label: 'Table' },
      { key: 'levels', label: 'Levels' },
      { key: 'positions', label: 'Positions' },
      { key: 'roles', label: 'Roles' },
      { key: 'exceptions', label: 'Exceptions' },
    ],
    fields: [
      { key: 'name', label: 'Name (Slice/Bot)', type: 'text' },
      { key: 'table_name', label: 'Table', type: 'schema_table' },
      { key: 'levels', label: 'Levels', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_level', optionLabel: 'employee_level' },
      { key: 'positions', label: 'Positions', type: 'multiselect', optionsFrom: 'employee', optionValue: 'position', optionLabel: 'position' },
      { key: 'roles', label: 'Roles', type: 'multiselect', optionsFrom: 'employee', optionValue: 'role', optionLabel: 'role' },
      { key: 'exceptions', label: 'Exceptions (Emails)', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', full: true },
    ],
    displayName: (r) => r.name || r.id,
  },

  action_rules: {
    label: 'Action Rules',
    subtitle: 'Manage button visibility and access',
    endpoint: '/table/action_rules',
    pk: 'id',
    icon: 'bolt',
    columns: [
      { key: 'id', label: 'ID', hidden: true },
      { key: 'action_id', label: 'Action ID' },
      { key: 'view_name', label: 'View Name' },
      { key: 'display_name', label: 'Display Name' },
      { key: 'display', label: 'Display', badge: true },
      { key: 'description', label: 'Description' },
      { key: 'levels', label: 'Levels' },
      { key: 'positions', label: 'Positions' },
      { key: 'roles', label: 'Roles' },
      { key: 'exceptions', label: 'Exceptions' },
    ],
    fields: [
      { key: 'action_id', label: 'Action ID', type: 'text' },
      {
        key: 'view_name', label: 'View Name', type: 'multiselect', options: [
          // My Views
          'my_request', 'my_approval', 'my_task', 'my_team',
          // Request process tables
          'request', 'comment', 'payment', 'invoice', 'mtr', 'service', 'asset', 'target_table',
          // Organization
          'my_company', 'department', 'employee', 'employee_active',
          // Process & configuration
          'policy', 'operation_program', 'account', 'my_location',
          // Partner
          'company', 'contact',
        ]
      },
      { key: 'display_name', label: 'Display Name', type: 'text' },
      { key: 'display', label: 'Display (Active)', type: 'segmented', options: ['true', 'false'], defaultValue: 'true' },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
      { key: 'levels', label: 'Levels', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_level', optionLabel: 'employee_level' },
      { key: 'positions', label: 'Positions', type: 'multiselect', optionsFrom: 'employee', optionValue: 'position', optionLabel: 'position' },
      { key: 'roles', label: 'Roles', type: 'multiselect', optionsFrom: 'employee', optionValue: 'role', optionLabel: 'role' },
      { key: 'exceptions', label: 'Exceptions (Emails)', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', full: true },
    ],
    displayName: (r) => r.action_id || r.id,
    groupBy: 'view_name',
  },

  my_location: {
    label: 'Locations',
    subtitle: 'Manage company locations',
    endpoint: '/table/my_location',
    pk: 'my_location_id',
    icon: 'location_on',
    columns: [
      { key: 'my_location_id', label: 'ID', hidden: true },
      { key: 'location_label', label: 'Location Label', hidden: true },
      { key: 'location_code', label: 'Location Code' },
      { key: 'type', label: 'Type' },
      { key: 'address', label: 'Address' },
      { key: 'my_company', label: 'My Company', labelKey: 'col.my_company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', hidden: true },
      { key: 'responsible_employee', label: 'Responsible Employee' },
      { key: 'status', label: 'Status', badge: true },
    ],
    fields: [
      { key: 'my_location_id', label: 'Location ID', type: 'text', hidden: true },
      { key: 'location_code', label: 'Location Code', type: 'text' },
      { key: 'type', label: 'Type', type: 'select_with_add', options: ['Office', 'Warehouse', 'Factory', 'Showroom', 'Other'] },
      { key: 'address', label: 'Address', type: 'textarea', full: true },
      { key: 'my_company', label: 'MY COMPANY', labelKey: 'col.my_company', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
      { key: 'responsible_employee', label: 'Responsible Employee', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
      { key: 'location_label', label: 'Location Label', type: 'textarea', full: true, createReadonly: true, editReadonly: true, placeholder: 'Auto-generated label' },
      { key: 'status', label: 'Status', type: 'segmented', options: [{ value: 50, label: 'Active' }, { value: 51, label: 'Inactive' }], defaultValue: 50 },
    ],
    detailFields: [
      { key: 'location_code', label: 'Location Code' },
      { key: 'type', label: 'Type' },
      { key: 'address', label: 'Address' },
      { key: 'my_company', label: 'My Company', labelKey: 'col.my_company' },
      { key: 'responsible_employee', label: 'Responsible Employee' },
      { key: 'location_label', label: 'Location Label' },
      { key: 'status', label: 'Status' }
    ],
    displayName: (r) => {
      const code = r.location_code || '';
      const type = r.type || '';
      const comp = r.company_shortname || '';
      return [code, type, comp].filter(Boolean).join(' | ');
    },
  },

  request_activity_log: {
    label: 'Audit and Backup',
    subtitle: 'Track database activity logs and manage backups',
    endpoint: '/my-views/request-activity-log',
    pk: 'id',
    icon: 'history',
    hasRowActions: false,
    columns: [
      { key: 'log_time', label: 'Time' },
      { key: 'table_name', label: 'Table' },
      { key: 'request_id', label: 'Record ID' },
      { key: 'description', label: 'Description' },
      { key: 'username', label: 'User', optionsFrom: 'employee', optionValue: 'email', optionLabel: 'full_name' },
      { key: 'changes', label: 'Changes' },
    ],
    fields: [
      { key: 'log_time', label: 'Time', type: 'text', readOnly: true },
      { key: 'table_name', label: 'Table', type: 'text', readOnly: true },
      { key: 'request_id', label: 'Record ID', type: 'text', readOnly: true },
      { key: 'description', label: 'Description', type: 'text', readOnly: true },
      { key: 'username', label: 'User', type: 'text', readOnly: true, optionsFrom: 'employee', optionValue: 'email', optionLabel: 'full_name' },
      { key: 'changes', label: 'Changes', type: 'textarea', readOnly: true, full: true },
    ],
    readOnly: true,
    displayName: (r) => `${r.table_name ? (r.table_name.charAt(0).toUpperCase() + r.table_name.slice(1).replace(/_/g, ' ')) : ''} #${r.request_id} - ${r.action}`,
  },

  cms_tenant_info: {
    label: 'Subscription',
    subtitle: 'View your service subscription details',
    endpoint: '/table/cms_tenant_info',
    pk: 'id',
    icon: 'card_membership',
    columns: [
      { key: 'tenant_domain', label: 'Domain' },
      { key: 'plan_name', label: 'Plan Name' },
      { key: 'subscription_status', label: 'Subscription Status', badge: true },
      { key: 'billing_status', label: 'Billing Status', badge: true },
      { key: 'next_payment_date', label: 'Next Payment Date' },
      { key: 'last_billing_amount', label: 'Last Billing Amount' },
    ],
    fields: [],
    detailFields: [
      { section: 'subscription info' },
      { key: 'plan_name', label: 'Plan Name' },
      { key: 'subscription_status', label: 'Subscription Status' },
      { key: 'subscription_start_date', label: 'Subscription Start Date' },
      { key: 'tenant_domain', label: 'Tenant Domain' },
      { key: 'super_admin_email', label: 'Super Admin Email' },
      { section: 'billing info' },
      { key: 'billing_status', label: 'Billing Status' },
      { key: 'next_payment_date', label: 'Next Payment Date' },
      { key: 'last_billing_amount', label: 'Last Billing Amount' },
      { key: 'updated_at', label: 'Last Synced' },
    ],
    readOnly: true,
    displayName: (r) => r.plan_name || 'My Subscription',
  },

  logs: {
    label: 'History & Logs',
    icon: 'history',
    pk: 'request_id',
    endpoint: '/table/request',
    columns: [],
    fields: []
  }
};

// Define "My" views that extend the core request module definition
MODULES.my_request = {
  ...MODULES.request,
  label: 'My Requests',
  subtitle: 'Track your requests',
  endpoint: '/my-views/my-request',
  writeTable: 'request',
  icon: 'check_box',
  fields: MODULES.request.fields
};

MODULES.my_approval = {
  ...MODULES.request,
  label: 'My Approvals',
  subtitle: 'Approve pending requests',
  endpoint: '/my-views/my-approval',
  writeTable: 'request',
  icon: 'person'
};

MODULES.my_task = {
  ...MODULES.request,
  label: 'My Process Owner',
  subtitle: 'Process owner requests',
  endpoint: '/my-views/my-task',
  writeTable: 'request',
  icon: 'assignment_ind'
};

MODULES.my_team = {
  ...MODULES.request,
  label: 'My Process',
  subtitle: 'Processes led by you',
  endpoint: '/my-views/my-team',
  writeTable: 'request',
  icon: 'account_tree'
};

MODULES.assigned_task = {
  label: 'My Tasks',
  subtitle: 'Tasks assigned to you',
  endpoint: '/table/assigned_task',
  pk: 'task_id',
  icon: 'task',
  children: ['task_subtask', 'logs'],
  columns: [
    { key: 'task_id', label: 'ID', hidden: true },
    { key: 'employee_id', label: 'Assignee', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
    { key: 'deadline', label: 'Deadline' },
    { key: 'status', label: 'Status', badge: true },
    { key: 'description', label: 'Description' }
  ],
  fields: [
    { key: 'task_id', label: 'Task ID', type: 'text', editReadonly: true, placeholder: 'Auto-generated' },
    { key: 'request_id', label: 'Request', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'description', editReadonly: true, required: true },
    { key: 'employee_id', label: 'Assignee', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', required: true },
    { key: 'deadline', label: 'Deadline', type: 'date', minDate: 'today' },
    { key: 'description', label: 'Description', type: 'textarea', full: true },
    { section: 'Task Information' },
    { key: 'task_info_link', label: 'Link', type: 'text' },
    { key: 'task_info_guide_file', label: 'Guide File', type: 'file', full: true },
    { key: 'task_info_notes', label: 'Notes', type: 'textarea', full: true },
    { key: 'task_info_report', label: 'Report / Feedback', type: 'textarea', full: true },
    { key: 'task_info_comment', label: 'Evaluation / Comment', type: 'textarea', full: true },
    { key: 'status', label: 'Status', type: 'segmented', options: [{ value: 62, label: 'Not started yet' }, { value: 63, label: 'Processing' }, { value: 64, label: 'Completed' }], defaultValue: 62 }
  ],
  detailFields: [
    { section: 'Task Details' },
    { key: 'task_id', label: 'Task ID' },
    { key: 'request_id', label: 'Request' },
    { key: 'employee_id', label: 'Assignee' },
    { key: 'deadline', label: 'Deadline' },
    { key: 'description', label: 'Description' },
    { key: 'status', label: 'Status' },
    { section: 'Task Information' },
    { key: 'task_info_link', label: 'Link', type: 'link' },
    { key: 'task_info_guide_file', label: 'Guide File', type: 'file' },
    { key: 'task_info_notes', label: 'Notes' },
    { key: 'task_info_report', label: 'Report / Feedback' },
    { key: 'task_info_comment', label: 'Evaluation / Comment' },
  ],
  displayName: (r) => r.task_id || 'Task'
};

MODULES.task_subtask = {
  label: 'Subtasks',
  subtitle: 'Manage subtasks',
  endpoint: '/table/task_subtask',
  pk: 'subtask_id',
  icon: 'subdirectory_arrow_right',
  children: ['logs'],
  columns: [
    { key: 'subtask_id', label: 'ID', hidden: true },
    { key: 'task_id', label: 'Task ID', hidden: true },
    { key: 'description', label: 'Description' },
    { key: 'status', label: 'Status', badge: true }
  ],
  fields: [
    { key: 'subtask_id', label: 'Subtask ID', type: 'text', editReadonly: true, placeholder: 'Auto-generated' },
    { key: 'task_id', label: 'Task ID', type: 'text', hidden: true },
    { key: 'description', label: 'Description', type: 'text', required: true },
    { key: 'status', label: 'Status', type: 'segmented', options: [{ value: 65, label: 'Pending' }, { value: 66, label: 'Completed' }], defaultValue: 65 }
  ],
  displayName: (r) => r.description || r.subtask_id || 'Subtask'
};

MODULES.request_rating = {
  label: 'Feedback',
  labelKey: 'nav.request_rating',
  subtitle: 'Manage request ratings',
  endpoint: '/table/request_rating',
  pk: 'id',
  icon: 'star',
  columns: [
    { key: 'to_user', label: 'Employee', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
    { key: 'point', label: 'Points' },
    { key: 'comment', label: 'Comment' },
    { key: 'created_at', label: 'Created At' }
  ],
  fields: [
    { key: 'to_user', label: 'Employee', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name', required: true },
    { key: 'point', label: 'Points', type: 'number', required: true },
    { key: 'comment', label: 'Comment', type: 'textarea', full: true }
  ],
  displayName: (r) => `Rating for ${r.to_user}`
};

MODULES.oppotunity = {
  label: 'Opportunities',
  labelKey: 'nav.oppotunity',
  subtitle: 'Manage sales opportunities',
  endpoint: '/table/oppotunity',
  pk: 'project_id',
  icon: '🎯',
  groupBy: ['fy_recognized', 'fy_target_closed_date', 'quarter_by_closed_date', 'id__my_company', 'status', 'sale_lead'],
  columns: [
    { key: 'project_id', label: 'Project ID', hidden: true },
    { key: 'project_name', label: 'Project Name', hidden: true },
    { key: 'project_label', label: 'PROJECT LABEL' },
    { key: 'fy_recognized', label: 'Fy Recognized', hidden: true },
    { key: 'fy_target_closed_date', label: 'Fy Target Closed Date', hidden: true },
    { key: 'quarter_by_closed_date', label: 'Quarter By Closed Date', hidden: true },
    { key: 'id__my_company', label: 'My Company', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
    { key: 'id__company', label: 'END USER', optionsFrom: 'company', optionValue: 'company_id', optionLabel: 'company_fullname' },
    { key: 'status', label: 'STATUS', badge: true },
    { key: 'estimated_revenue', label: 'Estimated Revenue' },
    { key: 'currency', label: 'Currency' },
    { key: 'stage', label: 'Stage' },
    { key: 'sources', label: 'Sources' },
    { key: 'sale_lead', label: 'Sale Lead', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
    { key: 'sale_team', label: 'Sale Team', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
    { key: 'close_date', label: 'Close Date' },
    { key: 'create_date', label: 'Create Date' }
  ],
  fields: [
    { key: 'project_name', label: 'PROJECT NAME', type: 'text', required: true, full: true },
    { key: 'id__my_company', label: 'MY COMPANY', type: 'select', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname' },
    { key: 'id__company', label: 'CUSTOMER / END USER', type: 'select', optionsFrom: 'company', optionValue: 'company_id', optionLabel: 'company_fullname', required: true },
    { key: 'id__request', label: 'REQUEST', type: 'select', optionsFrom: 'request', optionValue: 'request_id', optionLabel: 'request_title' },
    { key: 'estimated_revenue', label: 'ESTIMATED REVENUE', type: 'text' },
    { key: 'currency', label: 'CURRENCY', type: 'select', optionsFrom: 'cms_currency', optionValue: 'code', optionLabel: 'label', required: true },
    { key: 'exchange_rate', label: 'EXCHANGE RATE', type: 'text' },
    { key: 'status', label: 'STATUS', type: 'segmented', options: [{ value: 52, label: 'Open' }, { value: 53, label: 'Closed Won' }, { value: 54, label: 'Closed Lost' }], defaultValue: 52 },
    { key: 'stage', label: 'STAGE', type: 'text' },
    { key: 'sources', label: 'SOURCES', type: 'text' },
    { key: 'close_date', label: 'CLOSE DATE', type: 'date' },
    { key: 'create_date', label: 'CREATE DATE', type: 'date' },
    { key: 'sale_lead', label: 'SALE LEAD', type: 'select', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
    { key: 'sale_team', label: 'SALE TEAM', type: 'multiselect', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' }
  ],
  detailFields: [
    { section: 'opportunity information' },
    { key: 'project_name', label: 'PROJECT NAME', full: true },
    { key: 'project_id', label: 'PROJECT ID', full: true },
    { key: 'id__my_company', label: 'MY COMPANY', optionsFrom: 'my_company', optionValue: 'my_company_id', optionLabel: 'company_shortname', full: true },
    { key: 'id__company', label: 'CUSTOMER / END USER', optionsFrom: 'company', optionValue: 'company_id', optionLabel: 'company_fullname', full: true },
    { key: 'stage', label: 'STAGE' },
    { key: 'sources', label: 'SOURCES' },
    { key: 'create_date', label: 'CREATE DATE' },
    { key: 'close_date', label: 'CLOSE DATE' },
    { section: 'financial information' },
    { key: 'estimated_revenue', label: 'ESTIMATED REVENUE' },
    { key: 'currency', label: 'CURRENCY' },
    { key: 'exchange_rate', label: 'EXCHANGE RATE' },
    { section: 'opportunity person' },
    { key: 'sale_lead', label: 'SALE LEAD', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' },
    { key: 'sale_team', label: 'SALE TEAM', optionsFrom: 'employee', optionValue: 'employee_id', optionLabel: 'full_name' }
  ],
  displayName: (r) => r.project_name || r.project_id
};

MODULES.oppo = MODULES.oppotunity;
MODULES.opportunity = MODULES.oppotunity;

