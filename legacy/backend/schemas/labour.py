from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime

class LabourWorkerBase(BaseModel):
    worker_code: Optional[str] = None
    full_name: str
    trade: str
    wage_type: str = "Daily"
    standard_rate: float = 700.0
    overtime_rate: float = 100.0
    phone: Optional[str] = None
    aadhaar_last4: Optional[str] = None
    emergency_contact: Optional[str] = None

class LabourWorkerCreate(LabourWorkerBase):
    pass

class LabourWorkerOut(LabourWorkerBase):
    id: int
    worker_code: str
    is_active: int
    created_at: datetime

    class Config:
        from_attributes = True

class AttendanceCreate(BaseModel):
    project_id: int
    worker_id: int
    date: date
    shift: str = "General"
    status: str = "Present"
    hours_worked: float = 8.0
    overtime_hours: float = 0.0
    work_description: Optional[str] = None
    advance_taken: float = 0.0

class AttendanceOut(AttendanceCreate):
    id: int
    worker_name: Optional[str] = None
    worker_trade: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class WagePaymentCreate(BaseModel):
    project_id: int
    worker_id: int
    period_start: date
    period_end: date
    days_present: float
    regular_amount: float
    overtime_amount: float = 0.0
    allowances: float = 0.0
    deductions: float = 0.0
    advance_deducted: float = 0.0
    net_paid: float
    payment_mode: str = "Cash"
    reference_no: Optional[str] = None
    paid_at: date
    notes: Optional[str] = None

class WagePaymentOut(WagePaymentCreate):
    id: int
    receipt_number: str
    worker_name: Optional[str] = None
    worker_code: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
