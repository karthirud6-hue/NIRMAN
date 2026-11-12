from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timezone
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.project import Project
from backend.models.purchasing import (
    Supplier, PurchaseRequest, PurchaseOrder, GoodsReceiptNote,
    SupplierInvoice, SupplierPayment
)
from backend.models.inventory import InventoryItem, StockMovement
from backend.models.audit import AuditLog
from backend.schemas.purchasing import (
    PurchaseRequestCreate, PurchaseRequestOut,
    PurchaseOrderCreate, PurchaseOrderOut,
    GRNCreate, GRNOut,
    SupplierInvoiceCreate, SupplierInvoiceOut,
    SupplierPaymentCreate, SupplierPaymentOut
)

router = APIRouter(prefix="/purchases", tags=["Purchasing & Procurement Workflow"])

# 1. Purchase Requests
@router.get("/requests/project/{project_id}", response_model=List[PurchaseRequestOut])
def get_purchase_requests(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(PurchaseRequest).filter(PurchaseRequest.project_id == project_id).order_by(PurchaseRequest.created_at.desc()).all()

@router.post("/requests", response_model=PurchaseRequestOut)
def create_purchase_request(
    pr_in: PurchaseRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.SUPERVISOR]))
):
    count = db.query(PurchaseRequest).count() + 1
    req_no = f"PR-{datetime.now().year}-{count:04d}"

    req = PurchaseRequest(
        project_id=pr_in.project_id,
        request_number=req_no,
        requested_by_id=current_user.id,
        required_by_date=pr_in.required_by_date,
        urgency=pr_in.urgency,
        items_json=pr_in.items_json,
        estimated_total=pr_in.estimated_total,
        remarks=pr_in.remarks,
        status="Submitted"
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return req

# 2. Purchase Orders
@router.get("/orders/project/{project_id}", response_model=List[PurchaseOrderOut])
def get_purchase_orders(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    orders = db.query(PurchaseOrder).filter(PurchaseOrder.project_id == project_id).order_by(PurchaseOrder.created_at.desc()).all()
    results = []
    for o in orders:
        results.append({
            "id": o.id,
            "project_id": o.project_id,
            "supplier_id": o.supplier_id,
            "po_number": o.po_number,
            "items_json": o.items_json,
            "subtotal": o.subtotal,
            "tax_amount": o.tax_amount,
            "transport_charges": o.transport_charges,
            "grand_total": o.grand_total,
            "status": o.status,
            "delivery_address": o.delivery_address,
            "expected_delivery": o.expected_delivery,
            "supplier_name": o.supplier.name if o.supplier else "Unknown",
            "created_at": o.created_at
        })
    return results

@router.post("/orders", response_model=PurchaseOrderOut)
def create_purchase_order(
    po_in: PurchaseOrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    count = db.query(PurchaseOrder).count() + 1
    po_num = f"PO-{datetime.now().year}-{count:04d}"

    po = PurchaseOrder(
        project_id=po_in.project_id,
        supplier_id=po_in.supplier_id,
        request_id=po_in.request_id,
        po_number=po_num,
        items_json=po_in.items_json,
        subtotal=po_in.subtotal,
        tax_amount=po_in.tax_amount,
        transport_charges=po_in.transport_charges,
        grand_total=po_in.grand_total,
        delivery_address=po_in.delivery_address,
        expected_delivery=po_in.expected_delivery,
        payment_terms=po_in.payment_terms,
        terms_and_conditions=po_in.terms_and_conditions,
        created_by_id=current_user.id,
        status="Draft"
    )
    db.add(po)
    db.commit()
    db.refresh(po)

    return {
        "id": po.id,
        "project_id": po.project_id,
        "supplier_id": po.supplier_id,
        "po_number": po.po_number,
        "items_json": po.items_json,
        "subtotal": po.subtotal,
        "tax_amount": po.tax_amount,
        "transport_charges": po.transport_charges,
        "grand_total": po.grand_total,
        "status": po.status,
        "delivery_address": po.delivery_address,
        "expected_delivery": po.expected_delivery,
        "supplier_name": po.supplier.name if po.supplier else "",
        "created_at": po.created_at
    }

@router.put("/orders/{po_id}/approve")
def approve_purchase_order(
    po_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER]))
):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    
    # Enforce separation of duties: owner approves
    po.status = "Approved"
    po.approved_by_id = current_user.id
    db.commit()

    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        project_id=po.project_id,
        action="APPROVE_PO",
        entity_type="PurchaseOrder",
        entity_id=str(po.id),
        details=f"Approved Purchase Order {po.po_number} for ₹{po.grand_total:,.2f}"
    )
    db.add(audit)
    db.commit()

    return {"message": f"PO {po.po_number} approved successfully"}

# 3. Goods Receipt Notes (GRN) - Adjusts real inventory stock!
@router.get("/grn/project/{project_id}", response_model=List[GRNOut])
def get_grns(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(GoodsReceiptNote).filter(GoodsReceiptNote.project_id == project_id).order_by(GoodsReceiptNote.received_date.desc()).all()

@router.post("/grn", response_model=GRNOut)
def record_grn(
    grn_in: GRNCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.SUPERVISOR]))
):
    count = db.query(GoodsReceiptNote).count() + 1
    grn_num = f"GRN-{datetime.now().year}-{count:04d}"

    grn = GoodsReceiptNote(
        project_id=grn_in.project_id,
        po_id=grn_in.po_id,
        supplier_id=grn_in.supplier_id,
        grn_number=grn_num,
        received_date=grn_in.received_date,
        vehicle_no=grn_in.vehicle_no,
        delivery_challan_no=grn_in.delivery_challan_no,
        received_items_json=grn_in.received_items_json,
        inspected_by_id=current_user.id,
        remarks=grn_in.remarks,
        status="Verified"
    )
    db.add(grn)
    db.commit()
    db.refresh(grn)

    # Automatically update inventory and write stock movements for accepted items
    for item in grn_in.received_items_json:
        mat_id = item.get("material_id")
        accepted_qty = float(item.get("accepted_qty", item.get("received_qty", 0)))
        unit = item.get("unit", "Nos")

        if mat_id and accepted_qty > 0:
            inv = db.query(InventoryItem).filter(
                InventoryItem.project_id == grn_in.project_id,
                InventoryItem.material_id == mat_id
            ).first()

            if not inv:
                inv = InventoryItem(
                    project_id=grn_in.project_id,
                    material_id=mat_id,
                    opening_stock=0.0,
                    current_stock=accepted_qty,
                    unit=unit
                )
                db.add(inv)
            else:
                inv.current_stock += accepted_qty
                inv.last_updated = datetime.now(timezone.utc)

            # Record stock movement
            movement = StockMovement(
                project_id=grn_in.project_id,
                material_id=mat_id,
                movement_type="Purchase_GRN",
                quantity=accepted_qty,
                unit=unit,
                reference_type="GRN",
                reference_id=grn_num,
                recorded_by_id=current_user.id,
                notes=f"Received via GRN {grn_num} (Challan: {grn_in.delivery_challan_no})"
            )
            db.add(movement)

    db.commit()
    return grn

# 4. Supplier Invoices & Payments
@router.get("/invoices/project/{project_id}", response_model=List[SupplierInvoiceOut])
def get_supplier_invoices(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    invoices = db.query(SupplierInvoice).filter(SupplierInvoice.project_id == project_id).order_by(SupplierInvoice.invoice_date.desc()).all()
    results = []
    for inv in invoices:
        results.append({
            "id": inv.id,
            "project_id": inv.project_id,
            "supplier_id": inv.supplier_id,
            "invoice_number": inv.invoice_number,
            "invoice_date": inv.invoice_date,
            "due_date": inv.due_date,
            "subtotal": inv.subtotal,
            "tax_amount": inv.tax_amount,
            "total_amount": inv.total_amount,
            "paid_amount": inv.paid_amount,
            "balance_amount": inv.balance_amount,
            "status": inv.status,
            "supplier_name": inv.supplier.name if inv.supplier else "",
            "created_at": inv.created_at
        })
    return results

@router.post("/invoices", response_model=SupplierInvoiceOut)
def record_supplier_invoice(
    inv_in: SupplierInvoiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.ACCOUNTS]))
):
    inv = SupplierInvoice(
        project_id=inv_in.project_id,
        supplier_id=inv_in.supplier_id,
        po_id=inv_in.po_id,
        grn_id=inv_in.grn_id,
        invoice_number=inv_in.invoice_number,
        invoice_date=inv_in.invoice_date,
        due_date=inv_in.due_date,
        subtotal=inv_in.subtotal,
        tax_amount=inv_in.tax_amount,
        total_amount=inv_in.total_amount,
        paid_amount=0.0,
        balance_amount=inv_in.total_amount,
        status="Unpaid",
        notes=inv_in.notes,
        recorded_by_id=current_user.id
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)

    return {
        "id": inv.id,
        "project_id": inv.project_id,
        "supplier_id": inv.supplier_id,
        "invoice_number": inv.invoice_number,
        "invoice_date": inv.invoice_date,
        "due_date": inv.due_date,
        "subtotal": inv.subtotal,
        "tax_amount": inv.tax_amount,
        "total_amount": inv.total_amount,
        "paid_amount": inv.paid_amount,
        "balance_amount": inv.balance_amount,
        "status": inv.status,
        "supplier_name": inv.supplier.name if inv.supplier else "",
        "created_at": inv.created_at
    }

@router.post("/payments", response_model=SupplierPaymentOut)
def record_supplier_payment(
    pay_in: SupplierPaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ACCOUNTS]))
):
    count = db.query(SupplierPayment).count() + 1
    pay_no = f"SPAY-{datetime.now().year}-{count:04d}"

    payment = SupplierPayment(
        project_id=pay_in.project_id,
        supplier_id=pay_in.supplier_id,
        invoice_id=pay_in.invoice_id,
        payment_number=pay_no,
        amount=pay_in.amount,
        payment_date=pay_in.payment_date,
        payment_method=pay_in.payment_method,
        reference_no=pay_in.reference_no,
        notes=pay_in.notes,
        recorded_by_id=current_user.id
    )
    db.add(payment)

    # If linked to an invoice, update invoice paid amount and balance
    if pay_in.invoice_id:
        inv = db.query(SupplierInvoice).filter(SupplierInvoice.id == pay_in.invoice_id).first()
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
