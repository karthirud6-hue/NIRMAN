from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import date, datetime

class SupplierBase(BaseModel):
    name: str
    contact_person: Optional[str] = None
    phone: str
    email: Optional[str] = None
    address: Optional[str] = None
    city: str = "Navi Mumbai"
    gstin: Optional[str] = None
    pan: Optional[str] = None
    categories_supplied: str = "Cement, Steel"
    bank_details: Optional[str] = None
    payment_terms_days: int = 30

class SupplierCreate(SupplierBase):
    pass

class SupplierOut(SupplierBase):
    id: int
    is_active: int
    total_purchases: Optional[float] = 0.0
    total_paid: Optional[float] = 0.0
    outstanding_balance: Optional[float] = 0.0
    created_at: datetime

    class Config:
        from_attributes = True

class PurchaseRequestCreate(BaseModel):
    project_id: int
    required_by_date: Optional[date] = None
    urgency: str = "Normal"
    items_json: List[Dict[str, Any]]
    estimated_total: float = 0.0
    remarks: Optional[str] = None

class PurchaseRequestOut(BaseModel):
    id: int
    project_id: int
    request_number: str
    requested_by_id: int
    required_by_date: Optional[date] = None
    urgency: str
    status: str
    items_json: List[Dict[str, Any]]
    estimated_total: float
    remarks: Optional[str] = None
    approved_by_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True

class PurchaseOrderCreate(BaseModel):
    project_id: int
    supplier_id: int
    request_id: Optional[int] = None
    items_json: List[Dict[str, Any]]
    subtotal: float
    tax_amount: float
    transport_charges: float = 0.0
    grand_total: float
    delivery_address: Optional[str] = None
    expected_delivery: Optional[date] = None
    payment_terms: str = "30 Days Credit"
    terms_and_conditions: Optional[str] = None

class PurchaseOrderOut(BaseModel):
    id: int
    project_id: int
    supplier_id: int
    po_number: str
    items_json: List[Dict[str, Any]]
    subtotal: float
    tax_amount: float
    transport_charges: float
    grand_total: float
    status: str
    delivery_address: Optional[str] = None
    expected_delivery: Optional[date] = None
    supplier_name: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class GRNCreate(BaseModel):
    project_id: int
    po_id: Optional[int] = None
    supplier_id: int
    received_date: date
    vehicle_no: Optional[str] = None
    delivery_challan_no: Optional[str] = None
    received_items_json: List[Dict[str, Any]]
    remarks: Optional[str] = None

class GRNOut(BaseModel):
    id: int
    project_id: int
    po_id: Optional[int] = None
    supplier_id: int
    grn_number: str
    received_date: date
    vehicle_no: Optional[str] = None
    delivery_challan_no: Optional[str] = None
    received_items_json: List[Dict[str, Any]]
    status: str
    remarks: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class SupplierInvoiceCreate(BaseModel):
    project_id: int
    supplier_id: int
    po_id: Optional[int] = None
    grn_id: Optional[int] = None
    invoice_number: str
    invoice_date: date
    due_date: Optional[date] = None
    subtotal: float
    tax_amount: float
    total_amount: float
    notes: Optional[str] = None

class SupplierInvoiceOut(BaseModel):
    id: int
    project_id: int
    supplier_id: int
    invoice_number: str
    invoice_date: date
    due_date: Optional[date] = None
    subtotal: float
    tax_amount: float
    total_amount: float
    paid_amount: float
    balance_amount: float
    status: str
    supplier_name: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class SupplierPaymentCreate(BaseModel):
    project_id: int
    supplier_id: int
    invoice_id: Optional[int] = None
    amount: float
    payment_date: date
    payment_method: str = "Bank Transfer"
    reference_no: Optional[str] = None
    notes: Optional[str] = None

class SupplierPaymentOut(BaseModel):
    id: int
    project_id: int
    supplier_id: int
    invoice_id: Optional[int] = None
    payment_number: str
    amount: float
    payment_date: date
    payment_method: str
    reference_no: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
