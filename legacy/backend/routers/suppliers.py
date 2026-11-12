from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.purchasing import Supplier, SupplierInvoice, SupplierPayment
from backend.schemas.purchasing import SupplierCreate, SupplierOut

router = APIRouter(prefix="/suppliers", tags=["Suppliers & Vendors"])

@router.get("", response_model=List[SupplierOut])
def get_suppliers(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    suppliers = db.query(Supplier).filter(Supplier.is_active == 1).order_by(Supplier.name).all()
    results = []
    for s in suppliers:
        # Calculate ledger balances
        invoices = db.query(SupplierInvoice).filter(SupplierInvoice.supplier_id == s.id).all()
        total_purchases = sum(inv.total_amount for inv in invoices)
        payments = db.query(SupplierPayment).filter(SupplierPayment.supplier_id == s.id).all()
        total_paid = sum(p.amount for p in payments)
        balance = round(total_purchases - total_paid, 2)

        s_dict = {
            "id": s.id,
            "name": s.name,
            "contact_person": s.contact_person,
            "phone": s.phone,
            "email": s.email,
            "address": s.address,
            "city": s.city,
            "gstin": s.gstin,
            "pan": s.pan,
            "categories_supplied": s.categories_supplied,
            "bank_details": s.bank_details,
            "payment_terms_days": s.payment_terms_days,
            "is_active": s.is_active,
            "total_purchases": total_purchases,
            "total_paid": total_paid,
            "outstanding_balance": balance,
            "created_at": s.created_at
        }
        results.append(s_dict)
    return results

@router.post("", response_model=SupplierOut)
def create_supplier(
    sup_in: SupplierCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.ACCOUNTS]))
):
    supplier = Supplier(
        name=sup_in.name,
        contact_person=sup_in.contact_person,
        phone=sup_in.phone,
        email=sup_in.email,
        address=sup_in.address,
        city=sup_in.city,
        gstin=sup_in.gstin,
        pan=sup_in.pan,
        categories_supplied=sup_in.categories_supplied,
        bank_details=sup_in.bank_details,
        payment_terms_days=sup_in.payment_terms_days
    )
    db.add(supplier)
    db.commit()
    db.refresh(supplier)

    return {
        "id": supplier.id,
        "name": supplier.name,
        "contact_person": supplier.contact_person,
        "phone": supplier.phone,
        "email": supplier.email,
        "address": supplier.address,
        "city": supplier.city,
        "gstin": supplier.gstin,
        "pan": supplier.pan,
        "categories_supplied": supplier.categories_supplied,
        "bank_details": supplier.bank_details,
        "payment_terms_days": supplier.payment_terms_days,
        "is_active": supplier.is_active,
        "total_purchases": 0.0,
        "total_paid": 0.0,
        "outstanding_balance": 0.0,
        "created_at": supplier.created_at
    }
