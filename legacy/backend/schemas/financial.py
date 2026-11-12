from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime

class ExpenseCreate(BaseModel):
    project_id: int
    category: str
    amount: float
    tax_amount: float = 0.0
    total_amount: float
    date: date
    description: str
    paid_to: str
    payment_method: str = "UPI"
    reference_no: Optional[str] = None

class ExpenseOut(ExpenseCreate):
    id: int
    expense_number: str
    created_at: datetime

    class Config:
        from_attributes = True

class ClientInvoiceCreate(BaseModel):
    project_id: int
    issue_date: date
    due_date: Optional[date] = None
    milestone_id: Optional[int] = None
    description: str
    subtotal: float
    gst_rate: float = 18.0
    gst_amount: float
    total_amount: float

class ClientInvoiceOut(ClientInvoiceCreate):
    id: int
    invoice_number: str
    paid_amount: float
    balance_amount: float
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

class ClientPaymentCreate(BaseModel):
    project_id: int
    invoice_id: Optional[int] = None
    amount: float
    payment_date: date
    payment_method: str = "Bank Transfer"
    reference_no: Optional[str] = None
    notes: Optional[str] = None

class ClientPaymentOut(ClientPaymentCreate):
    id: int
    receipt_number: str
    created_at: datetime

    class Config:
        from_attributes = True

class FinancialSummaryOut(BaseModel):
    project_id: Optional[int] = None
    project_name: Optional[str] = None
    approved_budget: float
    actual_expenditure: float
    remaining_budget: float
    budget_variance: float
    material_spent: float
    labour_spent: float
    other_expenses: float
    total_invoiced_to_client: float
    client_payments_received: float
    client_receivables_pending: float
    supplier_purchases_total: float
    supplier_payments_made: float
    supplier_payables_pending: float
