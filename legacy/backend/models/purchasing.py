from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.core.database import Base

class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True) # e.g. UltraTech Cement Agency, Jindal Steel Traders
    contact_person = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=False)
    email = Column(String(255), nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), default="Navi Mumbai")
    gstin = Column(String(50), nullable=True)
    pan = Column(String(20), nullable=True)
    categories_supplied = Column(String(255), default="Cement, Steel")
    bank_details = Column(Text, nullable=True)
    payment_terms_days = Column(Integer, default=30)
    is_active = Column(Integer, default=1)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class PurchaseRequest(Base):
    __tablename__ = "purchase_requests"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    request_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. PR-2026-001
    requested_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    required_by_date = Column(Date, nullable=True)
    urgency = Column(String(50), default="Normal") # Low, Normal, High, Emergency
    status = Column(String(50), default="Draft") # Draft, Submitted, Approved, Rejected, Fulfilled
    items_json = Column(JSON, default=list) # [{material_id, material_name, quantity, unit, estimated_rate, purpose}]
    estimated_total = Column(Float, default=0.0)
    remarks = Column(Text, nullable=True)
    approved_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    requested_by = relationship("User", foreign_keys=[requested_by_id])
    approved_by = relationship("User", foreign_keys=[approved_by_id])

class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False, index=True)
    request_id = Column(Integer, ForeignKey("purchase_requests.id"), nullable=True)
    po_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. PO-2026-001
    items_json = Column(JSON, default=list) # [{material_name, quantity, unit, unit_rate, subtotal, gst_rate, gst_amount, total}]
    subtotal = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    transport_charges = Column(Float, default=0.0)
    grand_total = Column(Float, default=0.0)
    status = Column(String(50), default="Draft") # Draft, Sent, Approved, Partially Received, Received, Cancelled
    delivery_address = Column(Text, nullable=True)
    expected_delivery = Column(Date, nullable=True)
    payment_terms = Column(String(255), default="30 Days Credit")
    terms_and_conditions = Column(Text, nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    supplier = relationship("Supplier")
    created_by = relationship("User", foreign_keys=[created_by_id])
    approved_by = relationship("User", foreign_keys=[approved_by_id])

class GoodsReceiptNote(Base):
    __tablename__ = "goods_receipt_notes"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    po_id = Column(Integer, ForeignKey("purchase_orders.id"), nullable=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    grn_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. GRN-2026-001
    received_date = Column(Date, nullable=False)
    vehicle_no = Column(String(50), nullable=True)
    delivery_challan_no = Column(String(100), nullable=True)
    received_items_json = Column(JSON, default=list) # [{material_id, material_name, ordered_qty, received_qty, accepted_qty, rejected_qty, unit, remarks}]
    inspected_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    status = Column(String(50), default="Verified") # Draft, Verified, Disputed
    remarks = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    po = relationship("PurchaseOrder")
    supplier = relationship("Supplier")
    inspected_by = relationship("User")

class SupplierInvoice(Base):
    __tablename__ = "supplier_invoices"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False, index=True)
    po_id = Column(Integer, ForeignKey("purchase_orders.id"), nullable=True)
    grn_id = Column(Integer, ForeignKey("goods_receipt_notes.id"), nullable=True)
    invoice_number = Column(String(100), nullable=False) # Supplier's tax invoice number
    invoice_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=True)
    subtotal = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    total_amount = Column(Float, default=0.0)
    paid_amount = Column(Float, default=0.0)
    balance_amount = Column(Float, default=0.0)
    status = Column(String(50), default="Unpaid") # Unpaid, Partially Paid, Paid, Overdue
    bill_copy_url = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    recorded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    supplier = relationship("Supplier")
    po = relationship("PurchaseOrder")
    grn = relationship("GoodsReceiptNote")
    recorded_by = relationship("User")

class SupplierPayment(Base):
    __tablename__ = "supplier_payments"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False, index=True)
    invoice_id = Column(Integer, ForeignKey("supplier_invoices.id"), nullable=True)
    payment_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. SPAY-2026-001
    amount = Column(Float, default=0.0)
    payment_date = Column(Date, nullable=False)
    payment_method = Column(String(50), default="Bank Transfer") # NEFT/RTGS, UPI, Cheque, Cash
    reference_no = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    recorded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    supplier = relationship("Supplier")
    invoice = relationship("SupplierInvoice")
    recorded_by = relationship("User")
