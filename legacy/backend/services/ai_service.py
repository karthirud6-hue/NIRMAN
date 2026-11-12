"""
AI Construction Assistant Service.
Grounds all responses strictly in authorized database records.
Uses deterministic arithmetic and rules-based civil engineering intelligence,
with optional external LLM enhancement if GEMINI_API_KEY / OPENAI_API_KEY is configured.
"""

from typing import Dict, Any, Optional
from sqlalchemy.orm import Session
from backend.core.config import settings
from backend.models.project import Project
from backend.models.financial import Expense, ClientInvoice, ClientPayment
from backend.models.purchasing import PurchaseOrder, SupplierInvoice, SupplierPayment, Supplier
from backend.models.labour import LabourAttendance, LabourWagePayment
from backend.models.inventory import InventoryItem
from backend.models.site_report import DailySiteReport
from backend.models.material import MaterialEstimate
from backend.services.pdf_service import format_inr
import httpx

def get_project_ground_truth(db: Session, project_id: int) -> Dict[str, Any]:
    """Extract authoritative data for a specific project from the database."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        return {"error": "Project not found"}

    # 1. Financial totals
    expenses = db.query(Expense).filter(Expense.project_id == project_id).all()
    total_other_expenses = sum(e.total_amount for e in expenses)

    wage_payments = db.query(LabourWagePayment).filter(LabourWagePayment.project_id == project_id).all()
    total_labour_wages = sum(w.net_paid for w in wage_payments)

    supplier_payments = db.query(SupplierPayment).filter(SupplierPayment.project_id == project_id).all()
    total_supplier_paid = sum(p.amount for p in supplier_payments)

    total_actual_expenditure = total_other_expenses + total_labour_wages + total_supplier_paid
    remaining_budget = project.approved_budget - total_actual_expenditure
    budget_variance = total_actual_expenditure - project.approved_budget

    # 2. Receivables & Payables
    client_invoices = db.query(ClientInvoice).filter(ClientInvoice.project_id == project_id).all()
    total_invoiced = sum(ci.total_amount for ci in client_invoices)
    client_payments = db.query(ClientPayment).filter(ClientPayment.project_id == project_id).all()
    client_received = sum(cp.amount for cp in client_payments)
    client_receivable = total_invoiced - client_received

    supplier_invoices = db.query(SupplierInvoice).filter(SupplierInvoice.project_id == project_id).all()
    total_supplier_invoiced = sum(si.total_amount for si in supplier_invoices)
    supplier_payable = total_supplier_invoiced - total_supplier_paid

    # 3. Inventory low stock warnings
    inventory_items = db.query(InventoryItem).filter(InventoryItem.project_id == project_id).all()
    low_stock = [
        {"material": item.material.name if item.material else f"Mat #{item.material_id}", 
         "current": item.current_stock, "min": item.reorder_level, "unit": item.unit}
        for item in inventory_items if item.current_stock <= item.reorder_level
    ]

    # 4. Recent site reports
    site_reports = db.query(DailySiteReport).filter(DailySiteReport.project_id == project_id).order_by(DailySiteReport.report_date.desc()).limit(3).all()
    recent_reports = [
        {"date": r.report_date.strftime("%d/%m/%Y"), "workers": r.total_workers_present, 
         "work": r.work_completed, "delays": r.delays_and_issues, "status": r.status}
        for r in site_reports
    ]

    # 5. Pending approvals
    pending_pos = db.query(PurchaseOrder).filter(PurchaseOrder.project_id == project_id, PurchaseOrder.status == "Draft").count()
    pending_reports = db.query(DailySiteReport).filter(DailySiteReport.project_id == project_id, DailySiteReport.status == "Submitted").count()

    return {
        "project_code": project.project_code,
        "name": project.name,
        "client_name": project.client_name,
        "status": project.status,
        "current_stage": project.current_stage,
        "approved_budget": project.approved_budget,
        "actual_expenditure": total_actual_expenditure,
        "remaining_budget": remaining_budget,
        "budget_variance": budget_variance,
        "material_paid": total_supplier_paid,
        "labour_paid": total_labour_wages,
        "other_expenses": total_other_expenses,
        "client_invoiced": total_invoiced,
        "client_received": client_received,
        "client_receivable": client_receivable,
        "supplier_invoiced": total_supplier_invoiced,
        "supplier_payable": supplier_payable,
        "low_stock_items": low_stock,
        "recent_reports": recent_reports,
        "pending_pos": pending_pos,
        "pending_reports": pending_reports
    }

async def answer_construction_query(db: Session, project_id: Optional[int], prompt: str) -> Dict[str, Any]:
    """
    Answers construction project management questions grounded in verified database facts.
    """
    query_lower = prompt.lower()
    
    # 1. If project specified, get project ground truth
    context = {}
    if project_id:
        context = get_project_ground_truth(db, project_id)
    else:
        # Aggregate across all projects
        projects = db.query(Project).filter(Project.status == "Active").all()
        total_budget = sum(p.approved_budget for p in projects)
        context = {
            "all_projects_count": len(projects),
            "active_projects": [p.name for p in projects],
            "total_budget": total_budget
        }

    # 2. Check if external AI configured
    if settings.GEMINI_API_KEY:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={settings.GEMINI_API_KEY}"
            sys_prompt = (
                "You are an expert Indian Construction Business Assistant. "
                "Base all your statements strictly on the verified project database context provided. "
                "Never fabricate financial figures or legal seals. All numbers must be in INR (₹). "
                f"Context: {context}"
            )
            payload = {
                "contents": [
                    {"parts": [{"text": f"{sys_prompt}\n\nUser Question: {prompt}"}]}
                ]
            }
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(url, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    answer = data["candidates"][0]["content"]["parts"][0]["text"]
                    return {"response": answer, "source": "gemini_live", "context": context}
        except Exception:
            pass # Fallback to local deterministic civil intelligence

    # 3. Deterministic Civil Engineering & Financial Reasoning Engine
    # Budget / Overrun query
    if any(k in query_lower for k in ["budget", "overrun", "variance", "cost", "spent", "financial", "money"]):
        if project_id and "approved_budget" in context:
            b_app = format_inr(context['approved_budget'])
            spent = format_inr(context['actual_expenditure'])
            rem = format_inr(context['remaining_budget'])
            mat = format_inr(context['material_paid'])
            lab = format_inr(context['labour_paid'])
            oth = format_inr(context['other_expenses'])
            
            variance_state = "Within Approved Budget" if context['budget_variance'] <= 0 else "EXCEEDING APPROVED BUDGET"
            analysis = (
                f"📊 **Financial & Cost Health Analysis for {context['name']} ({context['project_code']})**\n\n"
                f"- **Approved Project Budget**: {b_app}\n"
                f"- **Actual Recorded Expenditure**: {spent} ({round((context['actual_expenditure']/context['approved_budget'])*100 if context['approved_budget']>0 else 0, 1)}% of budget)\n"
                f"- **Remaining Unspent Budget**: {rem}\n"
                f"- **Status**: **{variance_state}** (Variance: {format_inr(context['budget_variance'])})\n\n"
                f"**Breakdown by Cost Category:**\n"
                f"1. **Materials (Supplier payments)**: {mat}\n"
                f"2. **Labour (Wages & Overtime)**: {lab}\n"
                f"3. **Direct Site Expenses & Utilities**: {oth}\n\n"
                f"**Cashflow & Balances:**\n"
                f"- Client Receivables Outstanding: **{format_inr(context['client_receivable'])}** (Invoiced: {format_inr(context['client_invoiced'])}, Received: {format_inr(context['client_received'])})\n"
                f"- Supplier Payables Outstanding: **{format_inr(context['supplier_payable'])}**\n"
            )
            return {"response": analysis, "source": "authoritative_db_calc", "context": context}

    # Site reports / progress query
    if any(k in query_lower for k in ["site", "report", "progress", "delay", "weather", "work done", "supervisor"]):
        if project_id and context.get("recent_reports"):
            rep_text = "\n".join([
                f"- **Date {r['date']}** (Status: {r['status']}): {r['workers']} workers present. Work: {r['work']}. " + (f"⚠️ Delay: {r['delays']}" if r['delays'] else "No delays.")
                for r in context['recent_reports']
            ])
            analysis = (
                f"📋 **Site Progress & Supervisor Log Summary for {context['name']}**\n\n"
                f"Current Construction Stage: **{context['current_stage']}**\n\n"
                f"**Recent Daily Site Logs:**\n{rep_text}\n\n"
                f"- **Pending Reports Awaiting Manager Approval**: {context['pending_reports']}\n"
            )
            return {"response": analysis, "source": "authoritative_db_calc", "context": context}

    # Inventory / Material query
    if any(k in query_lower for k in ["material", "stock", "cement", "sand", "steel", "inventory", "low stock"]):
        if project_id:
            low_text = ""
            if context.get("low_stock_items"):
                low_text = "\n".join([f"- ⚠️ **{it['material']}**: Current Stock = {it['current']} {it['unit']} (Below Reorder Level of {it['min']} {it['unit']})" for it in context['low_stock_items']])
            else:
                low_text = "All site materials are currently above minimum safety buffer levels."
            
            analysis = (
                f"🧱 **Material & Inventory Audit for {context['name']}**\n\n"
                f"**Low-Stock Alerts:**\n{low_text}\n\n"
                f"- **Pending Purchase Orders**: {context['pending_pos']} POs in Draft/Submitted status requiring manager sign-off.\n"
            )
            return {"response": analysis, "source": "authoritative_db_calc", "context": context}

    # Default overview
    if project_id and "name" in context:
        response = (
            f"ℹ️ **Project Executive Status: {context['name']} ({context['project_code']})**\n\n"
            f"- **Client**: {context['client_name']}\n"
            f"- **Stage**: {context['current_stage']} ({context['status']})\n"
            f"- **Budget Spent**: {format_inr(context['actual_expenditure'])} of {format_inr(context['approved_budget'])}\n"
            f"- **Pending Approvals**: {context['pending_pos']} Purchase Orders, {context['pending_reports']} Daily Site Reports\n"
            f"- **Outstanding Balances**: Receivables: {format_inr(context['client_receivable'])} | Payables: {format_inr(context['supplier_payable'])}\n\n"
            f"You can ask me to: explain cost estimates, audit labour wages, summarize daily site logs, compare supplier rates, or check material stocks."
        )
    else:
        response = (
            f"🏗️ **Portfolio Operations Summary ({context.get('all_projects_count', 0)} Active Projects)**\n\n"
            f"Active Sites: {', '.join(context.get('active_projects', []))}\n"
            f"Total Approved Portfolio Budget: {format_inr(context.get('total_budget', 0.0))}\n\n"
            f"Select a specific project from the workspace switcher or ask a question about multi-project cashflow and deadlines."
        )

    return {"response": response, "source": "authoritative_db_calc", "context": context}
