-- ============================================================================
-- CREATE TABLE AND SEED DATA FOR public.status_catalog
-- Matches values in server/helpers/statuses.js
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.status_catalog (
  id INTEGER PRIMARY KEY,
  table_name VARCHAR(100) NOT NULL,
  column_name VARCHAR(100) NOT NULL,
  status_key VARCHAR(100) NOT NULL,
  color_code VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Grant permissions if roles exist
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'teraxadmin') THEN
    GRANT ALL ON TABLE public.status_catalog TO teraxadmin;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'helpdesk_admin') THEN
    GRANT ALL ON TABLE public.status_catalog TO helpdesk_admin;
  END IF;
END $$;

-- Insert status catalog items
INSERT INTO public.status_catalog (id, table_name, column_name, status_key, color_code) VALUES
  -- request.sr_status
  (1, 'request', 'sr_status', 'draft', '#64748b'),
  (2, 'request', 'sr_status', 'pending_approval', '#3b82f6'),
  (3, 'request', 'sr_status', 'approved', '#10b981'),
  (4, 'request', 'sr_status', 'rejected', '#ef4444'),
  (5, 'request', 'sr_status', 'closed', '#64748b'),
  (6, 'request', 'sr_status', 'cancelled', '#ef4444'),

  -- request.process_status
  (7, 'request', 'process_status', 'not_started', '#64748b'),
  (8, 'request', 'process_status', 'processing', '#3b82f6'),
  (9, 'request', 'process_status', 'completed', '#10b981'),
  (117, 'request', 'process_status', 'canceled', '#ef4444'),

  -- ticket.sr_status
  (10, 'ticket', 'sr_status', 'draft', '#64748b'),
  (11, 'ticket', 'sr_status', 'pending', '#3b82f6'),
  (12, 'ticket', 'sr_status', 'in_progress', '#3b82f6'),
  (13, 'ticket', 'sr_status', 'completed', '#10b981'),
  (118, 'ticket', 'sr_status', 'cancelled', '#ef4444'),

  -- ticket.process_status
  (14, 'ticket', 'process_status', 'not_started', '#64748b'),
  (15, 'ticket', 'process_status', 'processing', '#3b82f6'),
  (16, 'ticket', 'process_status', 'completed', '#10b981'),
  (119, 'ticket', 'process_status', 'cancelled', '#ef4444'),
  (120, 'ticket', 'process_status', 'draft', '#64748b'),

  -- employee.status
  (17, 'employee', 'status', 'active', '#10b981'),
  (18, 'employee', 'status', 'inactive', '#ef4444'),

  -- account.account_status
  (19, 'account', 'account_status', 'active', '#10b981'),
  (20, 'account', 'account_status', 'inactive', '#ef4444'),

  -- asset.status
  (21, 'asset', 'status', 'draft', '#64748b'),
  (22, 'asset', 'status', 'pending', '#3b82f6'),
  (23, 'asset', 'status', 'in_progress', '#3b82f6'),
  (24, 'asset', 'status', 'approved', '#10b981'),
  (25, 'asset', 'status', 'completed', '#10b981'),

  -- service.status
  (26, 'service', 'status', 'draft', '#64748b'),
  (27, 'service', 'status', 'pending', '#3b82f6'),
  (28, 'service', 'status', 'in_progress', '#3b82f6'),
  (29, 'service', 'status', 'completed', '#10b981'),

  -- payment.payment_status
  (30, 'payment', 'payment_status', 'draft', '#64748b'),
  (31, 'payment', 'payment_status', 'ready_for_payment', '#3b82f6'),
  (32, 'payment', 'payment_status', 'paid', '#10b981'),
  (33, 'payment', 'payment_status', 'deleted', '#ef4444'),

  -- invoice.invoice_status
  (34, 'invoice', 'invoice_status', 'draft', '#64748b'),
  (35, 'invoice', 'invoice_status', 'ready_to_issue', '#3b82f6'),
  (36, 'invoice', 'invoice_status', 'issued', '#10b981'),
  (37, 'invoice', 'invoice_status', 'paid', '#10b981'),
  (38, 'invoice', 'invoice_status', 'void', '#ef4444'),
  (39, 'invoice', 'invoice_status', 'deleted', '#ef4444'),

  -- cms_tenant_info
  (40, 'cms_tenant_info', 'billing_status', 'active', '#10b981'),
  (41, 'cms_tenant_info', 'billing_status', 'grace', '#ffa500'),
  (42, 'cms_tenant_info', 'billing_status', 'expired', '#ef4444'),
  (43, 'cms_tenant_info', 'billing_status', 'canceled', '#ef4444'),
  (44, 'cms_tenant_info', 'billing_status', 'inactive', '#64748b'),
  (45, 'cms_tenant_info', 'subscription_status', 'active', '#10b981'),
  (46, 'cms_tenant_info', 'subscription_status', 'grace', '#ffa500'),
  (47, 'cms_tenant_info', 'subscription_status', 'expired', '#ef4444'),
  (48, 'cms_tenant_info', 'subscription_status', 'canceled', '#ef4444'),
  (49, 'cms_tenant_info', 'subscription_status', 'inactive', '#64748b'),

  -- my_location.status
  (50, 'my_location', 'status', 'active', '#10b981'),
  (51, 'my_location', 'status', 'inactive', '#ef4444'),

  -- oppotunity.status
  (52, 'oppotunity', 'status', 'open', '#3b82f6'),
  (53, 'oppotunity', 'status', 'closed_won', '#10b981'),
  (54, 'oppotunity', 'status', 'closed_lost', '#ef4444'),

  -- mtr.status
  (55, 'mtr', 'status', 'draft', '#64748b'),
  (56, 'mtr', 'status', 'approved', '#10b981'),

  -- finance.status
  (57, 'finance', 'status', 'active', '#10b981'),
  (58, 'finance', 'status', 'inactive', '#ef4444'),

  -- payment.payment_type
  (60, 'payment', 'payment_type', 'incoming', '#10b981'),
  (61, 'payment', 'payment_type', 'outgoing', '#f59e0b'),

  -- assigned_task.status
  (62, 'assigned_task', 'status', 'not_started', '#64748b'),
  (63, 'assigned_task', 'status', 'processing', '#3b82f6'),
  (64, 'assigned_task', 'status', 'completed', '#10b981'),

  -- task_subtask.status
  (65, 'task_subtask', 'status', 'pending', '#f59e0b'),
  (66, 'task_subtask', 'status', 'completed', '#10b981'),

  -- my_company.status
  (67, 'my_company', 'status', 'active', '#10b981'),
  (68, 'my_company', 'status', 'inactive', '#ef4444'),

  -- contract.type
  (69, 'contract', 'type', 'selling', '#10b981'),
  (70, 'contract', 'type', 'buying', '#ef4444'),
  (71, 'contract', 'type', 'internal', '#6366f1')
ON CONFLICT (id) DO UPDATE SET
  table_name = EXCLUDED.table_name,
  column_name = EXCLUDED.column_name,
  status_key = EXCLUDED.status_key,
  color_code = EXCLUDED.color_code;
