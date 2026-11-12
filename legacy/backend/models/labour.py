from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.core.database import Base

class LabourWorker(Base):
    __tablename__ = "labour_workers"

    id = Column(Integer, primary_key=True, index=True)
    worker_code = Column(String(50), unique=True, index=True, nullable=False) # e.g. LAB-001
    full_name = Column(String(255), nullable=False)
    trade = Column(String(100), nullable=False) # Mason, Helper, Carpenter, Electrician, Plumber, Painter, Steel Fixer, Bar Bender, Operator, Tile Mason
    wage_type = Column(String(50), default="Daily") # Daily, Hourly, Piece-rate
    standard_rate = Column(Float, default=700.0) # INR per day / hour / unit
    overtime_rate = Column(Float, default=100.0) # INR per overtime hour
    phone = Column(String(50), nullable=True)
    aadhaar_last4 = Column(String(10), nullable=True)
    emergency_contact = Column(String(100), nullable=True)
    is_active = Column(Integer, default=1)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class LabourAttendance(Base):
    __tablename__ = "labour_attendance"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    worker_id = Column(Integer, ForeignKey("labour_workers.id", ondelete="CASCADE"), nullable=False, index=True)
    date = Column(Date, nullable=False, index=True)
    shift = Column(String(50), default="General") # General, Morning, Night
    status = Column(String(50), default="Present") # Present, Half Day, Absent, Overtime Only
    hours_worked = Column(Float, default=8.0)
    overtime_hours = Column(Float, default=0.0)
    work_description = Column(Text, nullable=True) # e.g. First floor slab shuttering, 9-inch brickwork grid B-C
    advance_taken = Column(Float, default=0.0)
    recorded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Strict constraint to prevent duplicate attendance entry for same worker, date and shift
    __table_args__ = (
        UniqueConstraint('worker_id', 'date', 'shift', name='uq_worker_date_shift'),
    )

    project = relationship("Project")
    worker = relationship("LabourWorker")
    recorded_by = relationship("User")

class LabourWagePayment(Base):
    __tablename__ = "labour_wage_payments"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    worker_id = Column(Integer, ForeignKey("labour_workers.id", ondelete="CASCADE"), nullable=False, index=True)
    receipt_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. WAGE-REC-2026-001
    period_start = Column(Date, nullable=False)
    period_end = Column(Date, nullable=False)
    days_present = Column(Float, default=0.0)
    regular_amount = Column(Float, default=0.0)
    overtime_amount = Column(Float, default=0.0)
    allowances = Column(Float, default=0.0)
    deductions = Column(Float, default=0.0)
    advance_deducted = Column(Float, default=0.0)
    net_paid = Column(Float, default=0.0)
    payment_mode = Column(String(50), default="Cash") # Cash, UPI, Bank Transfer, Cheque
    reference_no = Column(String(100), nullable=True)
    paid_at = Column(Date, nullable=False)
    paid_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    worker = relationship("LabourWorker")
    paid_by = relationship("User")
