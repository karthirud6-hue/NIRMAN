from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.core.database import Base

class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    expense_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. EXP-2026-001
    category = Column(String(100), nullable=False, index=True) # Equipment Rental, Transportation & Diesel, Permits & Fees, Site Utilities, Safety & PPE, Contractor Charges, Tea & Site Snacks, Miscellaneous
    amount = Column(Float, nullable=False) # Net amount in INR
    tax_amount = Column(Float, default=0.0)
    total_amount = Column(Float, nullable=False)
    date = Column(Date, nullable=False, index=True)
    description = Column(Text, nullable=False)
    paid_to = Column(String(255), nullable=False)
    payment_method = Column(String(50), default="UPI") # UPI, Cash, Bank Transfer, Cheque
    reference_no = Column(String(100), nullable=True)
    voucher_url = Column(String(255), nullable=True)
    recorded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    recorded_by = relationship("User")

class ClientInvoice(Base):
    __tablename__ = "client_invoices"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    invoice_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. CINV-2026-001
    issue_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=True)
    milestone_id = Column(Integer, ForeignKey("project_milestones.id"), nullable=True)
    description = Column(Text, nullable=False) # e.g. Completion of Plinth Beam & Foundation Casting
    subtotal = Column(Float, default=0.0)
    gst_rate = Column(Float, default=18.0)
    gst_amount = Column(Float, default=0.0)
    total_amount = Column(Float, default=0.0)
    paid_amount = Column(Float, default=0.0)
    balance_amount = Column(Float, default=0.0)
    status = Column(String(50), default="Pending") # Pending, Partially Paid, Paid, Overdue
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    milestone = relationship("ProjectMilestone")
    created_by = relationship("User")

class ClientPayment(Base):
    __tablename__ = "client_payments"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    invoice_id = Column(Integer, ForeignKey("client_invoices.id"), nullable=True)
    receipt_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. CREC-2026-001
    amount = Column(Float, nullable=False)
    payment_date = Column(Date, nullable=False)
    payment_method = Column(String(50), default="Bank Transfer") # RTGS/NEFT, Cheque, UPI, Cash
    reference_no = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    recorded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    invoice = relationship("ClientInvoice")
    recorded_by = relationship("User")
