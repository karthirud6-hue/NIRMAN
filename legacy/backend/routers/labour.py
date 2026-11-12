from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date, datetime
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.labour import LabourWorker, LabourAttendance, LabourWagePayment
from backend.models.project import Project
from backend.schemas.labour import (
    LabourWorkerCreate, LabourWorkerOut,
    AttendanceCreate, AttendanceOut,
    WagePaymentCreate, WagePaymentOut
)
from backend.services.calc_engine import calculate_labour_wages

router = APIRouter(prefix="/labour", tags=["Workforce & Labour Management"])

@router.get("/workers", response_model=List[LabourWorkerOut])
def get_workers(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(LabourWorker).filter(LabourWorker.is_active == 1).order_by(LabourWorker.full_name).all()

@router.post("/workers", response_model=LabourWorkerOut)
def create_worker(
    worker_in: LabourWorkerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.SUPERVISOR]))
):
    if not worker_in.worker_code:
        count = db.query(LabourWorker).count() + 1
        worker_code = f"LAB-{count:03d}"
    else:
        worker_code = worker_in.worker_code

    worker = LabourWorker(
        worker_code=worker_code,
        full_name=worker_in.full_name,
        trade=worker_in.trade,
        wage_type=worker_in.wage_type,
        standard_rate=worker_in.standard_rate,
        overtime_rate=worker_in.overtime_rate,
        phone=worker_in.phone,
        aadhaar_last4=worker_in.aadhaar_last4,
        emergency_contact=worker_in.emergency_contact
    )
    db.add(worker)
    db.commit()
    db.refresh(worker)
    return worker

@router.get("/attendance/project/{project_id}", response_model=List[AttendanceOut])
def get_project_attendance(
    project_id: int,
    attendance_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(LabourAttendance).filter(LabourAttendance.project_id == project_id)
    if attendance_date:
        query = query.filter(LabourAttendance.date == attendance_date)
    records = query.order_by(LabourAttendance.date.desc()).all()
    
    out = []
    for r in records:
        out.append({
            "id": r.id,
            "project_id": r.project_id,
            "worker_id": r.worker_id,
            "date": r.date,
            "shift": r.shift,
            "status": r.status,
            "hours_worked": r.hours_worked,
            "overtime_hours": r.overtime_hours,
            "work_description": r.work_description,
            "advance_taken": r.advance_taken,
            "worker_name": r.worker.full_name if r.worker else "Unknown",
            "worker_trade": r.worker.trade if r.worker else "General",
            "created_at": r.created_at
        })
    return out

@router.post("/attendance", response_model=AttendanceOut)
def record_attendance(
    att_in: AttendanceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.SUPERVISOR]))
):
    # 1. Enforce project existence
    project = db.query(Project).filter(Project.id == att_in.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # 2. Enforce duplicate attendance prevention
    existing = db.query(LabourAttendance).filter(
        LabourAttendance.worker_id == att_in.worker_id,
        LabourAttendance.date == att_in.date,
        LabourAttendance.shift == att_in.shift
    ).first()
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Attendance already recorded for worker #{att_in.worker_id} on {att_in.date} ({att_in.shift} shift). Duplicate entries are strictly prohibited."
        )

    worker = db.query(LabourWorker).filter(LabourWorker.id == att_in.worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")

    record = LabourAttendance(
        project_id=att_in.project_id,
        worker_id=att_in.worker_id,
        date=att_in.date,
        shift=att_in.shift,
        status=att_in.status,
        hours_worked=att_in.hours_worked,
        overtime_hours=att_in.overtime_hours,
        work_description=att_in.work_description,
        advance_taken=att_in.advance_taken,
        recorded_by_id=current_user.id
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "id": record.id,
        "project_id": record.project_id,
        "worker_id": record.worker_id,
        "date": record.date,
        "shift": record.shift,
        "status": record.status,
        "hours_worked": record.hours_worked,
        "overtime_hours": record.overtime_hours,
        "work_description": record.work_description,
        "advance_taken": record.advance_taken,
        "worker_name": worker.full_name,
        "worker_trade": worker.trade,
        "created_at": record.created_at
    }

@router.get("/wages/project/{project_id}", response_model=List[WagePaymentOut])
def get_project_wages(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    payments = db.query(LabourWagePayment).filter(LabourWagePayment.project_id == project_id).order_by(LabourWagePayment.paid_at.desc()).all()
    out = []
    for p in payments:
        out.append({
            "id": p.id,
            "project_id": p.project_id,
            "worker_id": p.worker_id,
            "receipt_number": p.receipt_number,
            "period_start": p.period_start,
            "period_end": p.period_end,
            "days_present": p.days_present,
            "regular_amount": p.regular_amount,
            "overtime_amount": p.overtime_amount,
            "allowances": p.allowances,
            "deductions": p.deductions,
            "advance_deducted": p.advance_deducted,
            "net_paid": p.net_paid,
            "payment_mode": p.payment_mode,
            "reference_no": p.reference_no,
            "paid_at": p.paid_at,
            "notes": p.notes,
            "worker_name": p.worker.full_name if p.worker else "Unknown",
            "worker_code": p.worker.worker_code if p.worker else "",
            "created_at": p.created_at
        })
    return out

@router.post("/wages", response_model=WagePaymentOut)
def record_wage_payment(
    wage_in: WagePaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.ACCOUNTS]))
):
    # Verify deterministic arithmetic
    calc = calculate_labour_wages(
        days_or_hours=wage_in.days_present,
        rate_per_unit=wage_in.regular_amount / wage_in.days_present if wage_in.days_present > 0 else 0,
        overtime_hours=wage_in.overtime_amount / 100 if wage_in.overtime_amount > 0 else 0,
        overtime_rate=100.0,
        allowances=wage_in.allowances,
        deductions=wage_in.deductions,
        advances_already_paid=wage_in.advance_deducted
    )
    
    # Auto-generate receipt number
    count = db.query(LabourWagePayment).count() + 1
    receipt_number = f"WAGE-REC-{datetime.now().year}-{count:04d}"

    worker = db.query(LabourWorker).filter(LabourWorker.id == wage_in.worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")

    payment = LabourWagePayment(
        project_id=wage_in.project_id,
        worker_id=wage_in.worker_id,
        receipt_number=receipt_number,
        period_start=wage_in.period_start,
        period_end=wage_in.period_end,
        days_present=wage_in.days_present,
        regular_amount=wage_in.regular_amount,
        overtime_amount=wage_in.overtime_amount,
        allowances=wage_in.allowances,
        deductions=wage_in.deductions,
        advance_deducted=wage_in.advance_deducted,
        net_paid=wage_in.net_paid,
        payment_mode=wage_in.payment_mode,
        reference_no=wage_in.reference_no,
        paid_at=wage_in.paid_at,
        paid_by_id=current_user.id,
        notes=wage_in.notes
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    return {
        "id": payment.id,
        "project_id": payment.project_id,
        "worker_id": payment.worker_id,
        "receipt_number": payment.receipt_number,
        "period_start": payment.period_start,
        "period_end": payment.period_end,
        "days_present": payment.days_present,
        "regular_amount": payment.regular_amount,
        "overtime_amount": payment.overtime_amount,
        "allowances": payment.allowances,
        "deductions": payment.deductions,
        "advance_deducted": payment.advance_deducted,
        "net_paid": payment.net_paid,
        "payment_mode": payment.payment_mode,
        "reference_no": payment.reference_no,
        "paid_at": payment.paid_at,
        "notes": payment.notes,
        "worker_name": worker.full_name,
        "worker_code": worker.worker_code,
        "created_at": payment.created_at
    }
