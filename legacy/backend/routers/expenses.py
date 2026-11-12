from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.project import Project
from backend.models.financial import Expense, ClientInvoice, ClientPayment
from backend.models.purchasing import SupplierInvoice, SupplierPayment
from backend.models.labour import LabourWagePayment
from backend.schemas.financial import (
    ExpenseCreate, ExpenseOut,
    ClientInvoiceCreate, ClientInvoiceOut,
    ClientPaymentCreate, ClientPaymentOut,
    FinancialSummaryOut
)

router = APIRouter(prefix="/financial", tags=["Expenses, Client Billing & Project Finances"])

# 1. Direct Site Expenses
@router.get("/expenses/project/{project_id}", response_model=List[ExpenseOut])
def get_expenses(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Expense).filter(Expense.project_id == project_id).order_by(Expense.date.desc()).all()

@router.post("/expenses", response_model=ExpenseOut)
def record_expense(
    exp_in: ExpenseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.ACCOUNTS]))
):
    count = db.query(Expense).count() + 1
    exp_no = f"EXP-{datetime.now().year}-{count:04d}"

    expense = Expense(
        project_id=exp_in.project_id,
        expense_number=exp_no,
        category=exp_in.category,
        amount=exp_in.amount,
        tax_amount=exp_in.tax_amount,
        total_amount=exp_in.total_amount,
        date=exp_in.date,
        description=exp_in.description,
        paid_to=exp_in.paid_to,
        payment_method=exp_in.payment_method,
        reference_no=exp_in.reference_no,
        recorded_by_id=current_user.id
    )
    db.add(expense)
    db.commit()
    db.refresh(expense)
    return expense

# 2. Client Invoicing & Payments
@router.get("/client-invoices/project/{project_id}", response_model=List[ClientInvoiceOut])
def get_client_invoices(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(ClientInvoice).filter(ClientInvoice.project_id == project_id).order_by(ClientInvoice.issue_date.desc()).all()

@router.post("/client-invoices", response_model=ClientInvoiceOut)
def create_client_invoice(
    inv_in: ClientInvoiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ACCOUNTS]))
):
    count = db.query(ClientInvoice).count() + 1
    inv_no = f"CINV-{datetime.now().year}-{count:04d}"

    inv = ClientInvoice(
        project_id=inv_in.project_id,
        invoice_number=inv_no,
        issue_date=inv_in.issue_date,
        due_date=inv_in.due_date,
        milestone_id=inv_in.milestone_id,
        description=inv_in.description,
        subtotal=inv_in.subtotal,
        gst_rate=inv_in.gst_rate,
        gst_amount=inv_in.gst_amount,
        total_amount=inv_in.total_amount,
        paid_amount=0.0,
        balance_amount=inv_in.total_amount,
        status="Pending",
        created_by_id=current_user.id
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)
    return inv

@router.get("/client-payments/project/{project_id}", response_model=List[ClientPaymentOut])
def get_client_payments(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(ClientPayment).filter(ClientPayment.project_id == project_id).order_by(ClientPayment.payment_date.desc()).all()

@router.post("/client-payments", response_model=ClientPaymentOut)
def record_client_payment(
    pay_in: ClientPaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ACCOUNTS]))
):
    count = db.query(ClientPayment).count() + 1
    rec_no = f"CREC-{datetime.now().year}-{count:04d}"

    payment = ClientPayment(
        project_id=pay_in.project_id,
        invoice_id=pay_in.invoice_id,
        receipt_number=rec_no,
        amount=pay_in.amount,
        payment_date=pay_in.payment_date,
        payment_method=pay_in.payment_method,
        reference_no=pay_in.reference_no,
        notes=pay_in.notes,
        recorded_by_id=current_user.id
    )
    db.add(payment)

    if pay_in.invoice_id:
        inv = db.query(ClientInvoice).filter(ClientInvoice.id == pay_in.invoice_id).first()
        if inv:
            inv.paid_amount += pay_in.amount
            inv.balance_amount = max(0.0, inv.total_amount - inv.paid_amount)
            if inv.balance_amount == 0.0:
                inv.status = "Paid"
            else:
                inv.status = "Partially Paid"

    db.commit()
    db.refresh(payment)
    return payment

# 3. Authoritative Financial Summary (Single Project or Portfolio)
@router.get("/summary/{project_id}", response_model=FinancialSummaryOut)
def get_project_financial_summary(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Expenses
    expenses = db.query(Expense).filter(Expense.project_id == project_id).all()
    other_expenses = sum(e.total_amount for e in expenses)

    # Labour
    wages = db.query(LabourWagePayment).filter(LabourWagePayment.project_id == project_id).all()
    labour_spent = sum(w.net_paid for w in wages)

    # Supplier payments
    supp_payments = db.query(SupplierPayment).filter(SupplierPayment.project_id == project_id).all()
    material_spent = sum(sp.amount for sp in supp_payments)

    actual_exp = round(other_expenses + labour_spent + material_spent, 2)
    rem_budget = round(project.approved_budget - actual_exp, 2)
    variance = round(actual_exp - project.approved_budget, 2)

    # Client Invoicing
    c_invoices = db.query(ClientInvoice).filter(ClientInvoice.project_id == project_id).all()
    invoiced_total = sum(ci.total_amount for ci in c_invoices)
    c_payments = db.query(ClientPayment).filter(ClientPayment.project_id == project_id).all()
    client_received = sum(cp.amount for cp in c_payments)
    client_receivables = round(invoiced_total - client_received, 2)

    # Supplier Bills & Payables
    s_invoices = db.query(SupplierInvoice).filter(SupplierInvoice.project_id == project_id).all()
    supplier_purchases = sum(si.total_amount for si in s_invoices)
    supplier_payables = round(supplier_purchases - material_spent, 2)

    return {
        "project_id": project.id,
        "project_name": project.name,
        "approved_budget": project.approved_budget,
        "actual_expenditure": actual_exp,
        "remaining_budget": rem_budget,
        "budget_variance": variance,
        "material_spent": material_spent,
        "labour_spent": labour_spent,
        "other_expenses": other_expenses,
        "total_invoiced_to_client": invoiced_total,
        "client_payments_received": client_received,
        "client_receivables_pending": client_receivables,
        "supplier_purchases_total": supplier_purchases,
        "supplier_payments_made": material_spent,
        "supplier_payables_pending": supplier_payables
    }
