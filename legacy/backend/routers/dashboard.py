from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from backend.core.database import get_db
from backend.core.rbac import get_current_user
from backend.models.user import User
from backend.models.project import Project, ProjectMilestone
from backend.models.financial import Expense, ClientInvoice, ClientPayment
from backend.models.purchasing import SupplierInvoice, SupplierPayment, PurchaseOrder
from backend.models.labour import LabourWagePayment
from backend.models.site_report import DailySiteReport

router = APIRouter(prefix="/dashboard", tags=["Main Business Dashboard"])

@router.get("/overview")
def get_dashboard_overview(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    projects = db.query(Project).all()
    
    total_projects = len(projects)
    active_projects = sum(1 for p in projects if p.status == "Active")
    completed_projects = sum(1 for p in projects if p.status == "Completed")
    on_hold_projects = sum(1 for p in projects if p.status == "On Hold")

    total_approved_budget = sum(p.approved_budget for p in projects)
    total_estimated_budget = sum(p.estimated_budget for p in projects)

    # 1. Financial totals
    expenses = db.query(Expense).all()
    other_expenses = sum(e.total_amount for e in expenses)

    wages = db.query(LabourWagePayment).all()
    labour_spent = sum(w.net_paid for w in wages)

    supp_payments = db.query(SupplierPayment).all()
    material_spent = sum(sp.amount for sp in supp_payments)

    total_actual_expenditure = round(other_expenses + labour_spent + material_spent, 2)
    remaining_budget = round(total_approved_budget - total_actual_expenditure, 2)

    # 2. Receivables & Payables
    c_invoices = db.query(ClientInvoice).all()
    total_invoiced = sum(ci.total_amount for ci in c_invoices)
    c_payments = db.query(ClientPayment).all()
    total_received = sum(cp.amount for cp in c_payments)
    pending_receivables = round(total_invoiced - total_received, 2)

    s_invoices = db.query(SupplierInvoice).all()
    total_supplier_invoiced = sum(si.total_amount for si in s_invoices)
    pending_payables = round(total_supplier_invoiced - material_spent, 2)

    # 3. Pending approvals
    pending_po_approvals = db.query(PurchaseOrder).filter(PurchaseOrder.status.in_(["Draft", "Submitted"])).count()
    pending_report_approvals = db.query(DailySiteReport).filter(DailySiteReport.status == "Submitted").count()

    # 4. Project-wise comparative cards
    project_cards = []
    for p in projects:
        p_exp = sum(e.total_amount for e in expenses if e.project_id == p.id)
        p_lab = sum(w.net_paid for w in wages if w.project_id == p.id)
        p_mat = sum(sp.amount for sp in supp_payments if sp.project_id == p.id)
        p_total = round(p_exp + p_lab + p_mat, 2)
        
        milestones = [m for m in p.milestones]
        progress = round(sum(m.completion_percent for m in milestones) / len(milestones), 1) if milestones else 0.0

        project_cards.append({
            "id": p.id,
            "project_code": p.project_code,
            "name": p.name,
            "client_name": p.client_name,
            "city": p.city,
            "status": p.status,
            "current_stage": p.current_stage,
            "approved_budget": p.approved_budget,
            "actual_expenditure": p_total,
            "remaining_budget": round(p.approved_budget - p_total, 2),
            "progress_percent": progress
        })

    # Recent site updates
    recent_reports = db.query(DailySiteReport).order_by(DailySiteReport.report_date.desc()).limit(5).all()
    recent_updates = [
        {
            "id": r.id,
            "project_name": r.project.name if r.project else "Project",
            "date": r.report_date.strftime("%d/%m/%Y"),
            "work": r.work_completed,
            "workers": r.total_workers_present,
            "status": r.status
        }
        for r in recent_reports
    ]

    return {
        "total_projects": total_projects,
        "active_projects": active_projects,
        "completed_projects": completed_projects,
        "on_hold_projects": on_hold_projects,
        "total_approved_budget": total_approved_budget,
        "total_estimated_budget": total_estimated_budget,
        "total_actual_expenditure": total_actual_expenditure,
        "remaining_budget": remaining_budget,
        "material_spent": material_spent,
        "labour_spent": labour_spent,
        "other_expenses": other_expenses,
        "pending_receivables": pending_receivables,
        "pending_payables": pending_payables,
        "pending_po_approvals": pending_po_approvals,
        "pending_report_approvals": pending_report_approvals,
        "projects": project_cards,
        "recent_updates": recent_updates
    }
