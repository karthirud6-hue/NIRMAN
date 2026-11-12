const BASE_URL = '/api/v1';

export function getAuthToken(): string | null {
  return localStorage.getItem('nirman_token');
}

export function setAuthToken(token: string): void {
  localStorage.setItem('nirman_token', token);
}

export function removeAuthToken(): void {
  localStorage.removeItem('nirman_token');
}

export function formatINR(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(amount)) return '₹ 0';
  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  const fixed = absAmount.toFixed(2);
  const [intPart, decPart] = fixed.split('.');

  if (intPart.length <= 3) {
    return `${isNegative ? '-' : ''}₹ ${intPart}.${decPart}`;
  }

  const last3 = intPart.substring(intPart.length - 3);
  const rest = intPart.substring(0, intPart.length - 3);
  const groups: string[] = [];
  let remaining = rest;

  while (remaining.length > 2) {
    groups.unshift(remaining.substring(remaining.length - 2));
    remaining = remaining.substring(0, remaining.length - 2);
  }
  if (remaining.length > 0) {
    groups.unshift(remaining);
  }

  return `${isNegative ? '-' : ''}₹ ${groups.join(',')},${last3}.${decPart}`;
}

export function formatDate(dateString?: string): string {
  if (!dateString) return '-';
  try {
    const parts = dateString.split('T')[0].split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`; // DD/MM/YYYY
    }
    return dateString;
  } catch {
    return dateString;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = 'Request failed';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errJson.message || JSON.stringify(errJson);
    } catch {
      errorDetail = response.statusText;
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export const api = {
  // Auth
  login: (data: any) => request<any>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  getMe: () => request<any>('/auth/me'),
  getUsers: () => request<any[]>('/auth/users'),
  createUser: (data: any) => request<any>('/auth/users', { method: 'POST', body: JSON.stringify(data) }),

  // Projects
  getProjects: (status?: string, search?: string) => {
    const params = new URLSearchParams();
    if (status) params.append('status_filter', status);
    if (search) params.append('search', search);
    return request<any[]>(`/projects?${params.toString()}`);
  },
  getProject: (id: number) => request<any>(`/projects/${id}`),
  createProject: (data: any) => request<any>('/projects', { method: 'POST', body: JSON.stringify(data) }),
  updateProject: (id: number, data: any) => request<any>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateMilestone: (projectId: number, milestoneId: number, data: any) =>
    request<any>(`/projects/${projectId}/milestones/${milestoneId}?completion_percent=${data.completion_percent}&status=${data.status}`, { method: 'PUT' }),

  // Estimates
  calcConcrete: (data: any) => request<any>('/estimates/calculate/concrete', { method: 'POST', body: JSON.stringify(data) }),
  calcBrickwork: (data: any) => request<any>('/estimates/calculate/brickwork', { method: 'POST', body: JSON.stringify(data) }),
  calcPlastering: (data: any) => request<any>('/estimates/calculate/plastering', { method: 'POST', body: JSON.stringify(data) }),
  calcBBS: (data: any) => request<any>('/estimates/calculate/bbs', { method: 'POST', body: JSON.stringify(data) }),
  saveEstimate: (data: any) => request<any>('/estimates', { method: 'POST', body: JSON.stringify(data) }),
  getProjectEstimates: (projectId: number) => request<any[]>(`/estimates/project/${projectId}`),

  // Materials
  getMaterials: () => request<any[]>('/materials'),
  createMaterial: (data: any) => request<any>('/materials', { method: 'POST', body: JSON.stringify(data) }),

  // Labour
  getWorkers: () => request<any[]>('/labour/workers'),
  createWorker: (data: any) => request<any>('/labour/workers', { method: 'POST', body: JSON.stringify(data) }),
  getAttendance: (projectId: number, date?: string) => {
    const q = date ? `?attendance_date=${date}` : '';
    return request<any[]>(`/labour/attendance/project/${projectId}${q}`);
  },
  recordAttendance: (data: any) => request<any>('/labour/attendance', { method: 'POST', body: JSON.stringify(data) }),
  getWages: (projectId: number) => request<any[]>(`/labour/wages/project/${projectId}`),
  recordWage: (data: any) => request<any>('/labour/wages', { method: 'POST', body: JSON.stringify(data) }),

  // Suppliers
  getSuppliers: () => request<any[]>('/suppliers'),
  createSupplier: (data: any) => request<any>('/suppliers', { method: 'POST', body: JSON.stringify(data) }),

  // Purchases
  getPRs: (projectId: number) => request<any[]>(`/purchases/requests/project/${projectId}`),
  createPR: (data: any) => request<any>('/purchases/requests', { method: 'POST', body: JSON.stringify(data) }),
  getPOs: (projectId: number) => request<any[]>(`/purchases/orders/project/${projectId}`),
  createPO: (data: any) => request<any>('/purchases/orders', { method: 'POST', body: JSON.stringify(data) }),
  approvePO: (id: number) => request<any>(`/purchases/orders/${id}/approve`, { method: 'PUT' }),
  getGRNs: (projectId: number) => request<any[]>(`/purchases/grn/project/${projectId}`),
  recordGRN: (data: any) => request<any>('/purchases/grn', { method: 'POST', body: JSON.stringify(data) }),
  getSupplierInvoices: (projectId: number) => request<any[]>(`/purchases/invoices/project/${projectId}`),
  recordSupplierInvoice: (data: any) => request<any>('/purchases/invoices', { method: 'POST', body: JSON.stringify(data) }),
  recordSupplierPayment: (data: any) => request<any>('/purchases/payments', { method: 'POST', body: JSON.stringify(data) }),

  // Inventory
  getInventory: (projectId: number) => request<any[]>(`/inventory/project/${projectId}`),
  getStockMovements: (projectId: number) => request<any[]>(`/inventory/movements/project/${projectId}`),
  recordStockMovement: (data: any) => request<any>('/inventory/movements', { method: 'POST', body: JSON.stringify(data) }),

  // Financial
  getExpenses: (projectId: number) => request<any[]>(`/financial/expenses/project/${projectId}`),
  recordExpense: (data: any) => request<any>('/financial/expenses', { method: 'POST', body: JSON.stringify(data) }),
  getClientInvoices: (projectId: number) => request<any[]>(`/financial/client-invoices/project/${projectId}`),
  createClientInvoice: (data: any) => request<any>('/financial/client-invoices', { method: 'POST', body: JSON.stringify(data) }),
  getClientPayments: (projectId: number) => request<any[]>(`/financial/client-payments/project/${projectId}`),
  recordClientPayment: (data: any) => request<any>('/financial/client-payments', { method: 'POST', body: JSON.stringify(data) }),
  getFinancialSummary: (projectId: number) => request<any>(`/financial/summary/${projectId}`),

  // Documents & Approvals
  getDocuments: (projectId: number) => request<any[]>(`/documents/project/${projectId}`),
  createDocument: (data: any) => request<any>('/documents', { method: 'POST', body: JSON.stringify(data) }),
  getApprovals: (projectId: number) => request<any[]>(`/documents/approvals/project/${projectId}`),
  recordApproval: (data: any) => request<any>('/documents/approvals', { method: 'POST', body: JSON.stringify(data) }),
  getPdfUrl: (docId: number) => `${BASE_URL}/documents/${docId}/pdf`,

  // Daily Site Reports
  getSiteReports: (projectId: number) => request<any[]>(`/site-reports/project/${projectId}`),
  submitSiteReport: (data: any) => request<any>('/site-reports', { method: 'POST', body: JSON.stringify(data) }),
  approveSiteReport: (id: number) => request<any>(`/site-reports/${id}/approve`, { method: 'PUT' }),

  // AI Assistant
  queryAI: (prompt: string, projectId?: number) =>
    request<any>('/ai/query', { method: 'POST', body: JSON.stringify({ prompt, project_id: projectId }) }),

  // Dashboard Overview
  getDashboardOverview: () => request<any>('/dashboard/overview'),
};
