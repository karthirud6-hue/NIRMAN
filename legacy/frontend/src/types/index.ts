export type UserRole = 'owner' | 'engineer' | 'supervisor' | 'accounts';

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone?: string;
  role: UserRole;
  is_active: boolean;
}

export interface Milestone {
  id: number;
  project_id: number;
  stage_name: string;
  sequence: number;
  planned_start?: string;
  planned_end?: string;
  actual_end?: string;
  completion_percent: number;
  status: 'Pending' | 'In Progress' | 'Completed' | 'Delayed';
  notes?: string;
}

export interface Project {
  id: number;
  project_code: string;
  name: string;
  client_name: string;
  client_phone?: string;
  client_email?: string;
  site_address: string;
  city: string;
  state: string;
  plot_area_sqft: number;
  builtup_area_sqft: number;
  floors_count: number;
  project_type: string;
  description?: string;
  start_date?: string;
  expected_completion_date?: string;
  estimated_budget: number;
  approved_budget: number;
  status: 'Active' | 'Planning' | 'On Hold' | 'Completed' | 'Archived';
  current_stage: string;
  project_manager_id?: number;
  supervisor_id?: number;
  created_at: string;
  updated_at: string;
  milestones: Milestone[];
  actual_expenditure: number;
  remaining_budget: number;
  budget_variance: number;
  progress_percent: number;
}

export interface MaterialItem {
  id: number;
  name: string;
  category: string;
  unit: string;
  default_unit_price: number;
  gst_rate: number;
  default_wastage_percent: number;
  hsn_code?: string;
  min_stock_alert: number;
  notes?: string;
}

export interface MaterialEstimateItem {
  material_name: string;
  category: string;
  required_qty: number;
  wastage_pct: number;
  adjusted_qty: number;
  unit: string;
  unit_rate: number;
  gst_pct: number;
  subtotal: number;
  gst_amount: number;
  total: number;
}

export interface MaterialEstimate {
  id: number;
  project_id: number;
  title: string;
  work_item_type: string;
  calculation_method?: string;
  input_dimensions_json: Record<string, any>;
  item_breakdown_json: MaterialEstimateItem[];
  base_cost: number;
  wastage_cost: number;
  transport_cost: number;
  contingency_cost: number;
  tax_amount: number;
  grand_total: number;
  revision_number: number;
  status: string;
  notes?: string;
  created_at: string;
}

export interface LabourWorker {
  id: number;
  worker_code: string;
  full_name: string;
  trade: string;
  wage_type: string;
  standard_rate: number;
  overtime_rate: number;
  phone?: string;
  aadhaar_last4?: string;
  is_active: number;
}

export interface LabourAttendance {
  id: number;
  project_id: number;
  worker_id: number;
  date: string;
  shift: string;
  status: string;
  hours_worked: number;
  overtime_hours: number;
  work_description?: string;
  advance_taken: number;
  worker_name?: string;
  worker_trade?: string;
}

export interface LabourWagePayment {
  id: number;
  project_id: number;
  worker_id: number;
  receipt_number: string;
  period_start: string;
  period_end: string;
  days_present: number;
  regular_amount: number;
  overtime_amount: number;
  allowances: number;
  deductions: number;
  advance_deducted: number;
  net_paid: number;
  payment_mode: string;
  reference_no?: string;
  paid_at: string;
  notes?: string;
  worker_name?: string;
  worker_code?: string;
}

export interface Supplier {
  id: number;
  name: string;
  contact_person?: string;
  phone: string;
  email?: string;
  address?: string;
  city: string;
  gstin?: string;
  pan?: string;
  categories_supplied: string;
  payment_terms_days: number;
  total_purchases: number;
  total_paid: number;
  outstanding_balance: number;
}

export interface PurchaseOrder {
  id: number;
  project_id: number;
  supplier_id: number;
  po_number: string;
  items_json: any[];
  subtotal: number;
  tax_amount: number;
  transport_charges: number;
  grand_total: number;
  status: string;
  delivery_address?: string;
  expected_delivery?: string;
  supplier_name?: string;
  created_at: string;
}

export interface GoodsReceiptNote {
  id: number;
  project_id: number;
  po_id?: number;
  supplier_id: number;
  grn_number: string;
  received_date: string;
  vehicle_no?: string;
  delivery_challan_no?: string;
  received_items_json: any[];
  status: string;
  remarks?: string;
}

export interface SupplierInvoice {
  id: number;
  project_id: number;
  supplier_id: number;
  invoice_number: string;
  invoice_date: string;
  due_date?: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  status: string;
  supplier_name?: string;
}

export interface InventoryItem {
  id: number;
  project_id: number;
  material_id: number;
  material_name: string;
  category: string;
  unit: string;
  opening_stock: number;
  current_stock: number;
  reorder_level: number;
  storage_location: string;
  last_updated: string;
}

export interface StockMovement {
  id: number;
  project_id: number;
  material_id: number;
  material_name?: string;
  movement_type: string;
  quantity: number;
  unit: string;
  unit_cost: number;
  reference_type?: string;
  reference_id?: string;
  from_location?: string;
  to_location?: string;
  notes?: string;
  created_at: string;
}

export interface Expense {
  id: number;
  project_id: number;
  expense_number: string;
  category: string;
  amount: number;
  tax_amount: number;
  total_amount: number;
  date: string;
  description: string;
  paid_to: string;
  payment_method: string;
  reference_no?: string;
}

export interface ClientInvoice {
  id: number;
  project_id: number;
  invoice_number: string;
  issue_date: string;
  due_date?: string;
  description: string;
  subtotal: number;
  gst_rate: number;
  gst_amount: number;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  status: string;
}

export interface ClientPayment {
  id: number;
  project_id: number;
  invoice_id?: number;
  receipt_number: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  reference_no?: string;
  notes?: string;
}

export interface FinancialSummary {
  project_id?: number;
  project_name?: string;
  approved_budget: number;
  actual_expenditure: number;
  remaining_budget: number;
  budget_variance: number;
  material_spent: number;
  labour_spent: number;
  other_expenses: number;
  total_invoiced_to_client: number;
  client_payments_received: number;
  client_receivables_pending: number;
  supplier_purchases_total: number;
  supplier_payments_made: number;
  supplier_payables_pending: number;
}

export interface DocumentRecord {
  id: number;
  project_id: number;
  doc_type: string;
  doc_number: string;
  title: string;
  version: number;
  status: string;
  metadata_json: Record<string, any>;
  file_path?: string;
  created_at: string;
}

export interface LegalApprovalRegister {
  id: number;
  project_id: number;
  approval_name: string;
  issuing_authority: string;
  application_ref_no: string;
  submission_date: string;
  approval_date?: string;
  expiry_date?: string;
  status: string;
  remarks?: string;
}

export interface DailySiteReport {
  id: number;
  project_id: number;
  report_number: string;
  report_date: string;
  weather_condition: string;
  supervisor_id: number;
  supervisor_name?: string;
  project_name?: string;
  total_workers_present: number;
  work_completed: string;
  materials_received?: string;
  materials_consumed?: string;
  equipment_used?: string;
  site_measurements?: string;
  delays_and_issues?: string;
  safety_observations?: string;
  next_day_plan?: string;
  status: string;
  created_at: string;
}
