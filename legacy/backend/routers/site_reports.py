from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timezone
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.project import Project
from backend.models.site_report import DailySiteReport
from backend.schemas.site_report import DailySiteReportCreate, DailySiteReportOut

router = APIRouter(prefix="/site-reports", tags=["Daily Site Supervisor Reports"])

@router.get("/project/{project_id}", response_model=List[DailySiteReportOut])
def get_site_reports(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    reports = db.query(DailySiteReport).filter(DailySiteReport.project_id == project_id).order_by(DailySiteReport.report_date.desc()).all()
    out = []
    for r in reports:
        out.append({
            "id": r.id,
            "project_id": r.project_id,
            "report_number": r.report_number,
            "report_date": r.report_date,
            "weather_condition": r.weather_condition,
            "supervisor_id": r.supervisor_id,
            "supervisor_name": r.supervisor.full_name if r.supervisor else "Site Supervisor",
            "project_name": r.project.name if r.project else "",
            "total_workers_present": r.total_workers_present,
            "workers_breakdown_json": r.workers_breakdown_json or [],
            "work_completed": r.work_completed,
            "materials_received": r.materials_received,
            "materials_consumed": r.materials_consumed,
            "equipment_used": r.equipment_used,
            "site_measurements": r.site_measurements,
            "delays_and_issues": r.delays_and_issues,
            "safety_observations": r.safety_observations,
            "next_day_plan": r.next_day_plan,
            "photos_json": r.photos_json or [],
            "status": r.status,
            "approved_by_id": r.approved_by_id,
            "approved_at": r.approved_at,
            "created_at": r.created_at,
            "updated_at": r.updated_at
        })
    return out

@router.post("", response_model=DailySiteReportOut)
def submit_site_report(
    rep_in: DailySiteReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.SUPERVISOR]))
):
    count = db.query(DailySiteReport).count() + 1
    rep_no = f"DSR-{datetime.now().year}-{count:04d}"

    rep = DailySiteReport(
        project_id=rep_in.project_id,
        report_number=rep_no,
        report_date=rep_in.report_date,
        weather_condition=rep_in.weather_condition,
        supervisor_id=current_user.id,
        total_workers_present=rep_in.total_workers_present,
        workers_breakdown_json=rep_in.workers_breakdown_json,
        work_completed=rep_in.work_completed,
        materials_received=rep_in.materials_received,
        materials_consumed=rep_in.materials_consumed,
        equipment_used=rep_in.equipment_used,
        site_measurements=rep_in.site_measurements,
        delays_and_issues=rep_in.delays_and_issues,
        safety_observations=rep_in.safety_observations,
        next_day_plan=rep_in.next_day_plan,
        photos_json=rep_in.photos_json,
        status=rep_in.status
    )
    db.add(rep)
    db.commit()
    db.refresh(rep)

    proj = db.query(Project).filter(Project.id == rep.project_id).first()

    return {
        "id": rep.id,
        "project_id": rep.project_id,
        "report_number": rep.report_number,
        "report_date": rep.report_date,
        "weather_condition": rep.weather_condition,
        "supervisor_id": rep.supervisor_id,
        "supervisor_name": current_user.full_name,
        "project_name": proj.name if proj else "",
        "total_workers_present": rep.total_workers_present,
        "workers_breakdown_json": rep.workers_breakdown_json or [],
        "work_completed": rep.work_completed,
        "materials_received": rep.materials_received,
        "materials_consumed": rep.materials_consumed,
        "equipment_used": rep.equipment_used,
        "site_measurements": rep.site_measurements,
        "delays_and_issues": rep.delays_and_issues,
        "safety_observations": rep.safety_observations,
        "next_day_plan": rep.next_day_plan,
        "photos_json": rep.photos_json or [],
        "status": rep.status,
        "approved_by_id": rep.approved_by_id,
        "approved_at": rep.approved_at,
        "created_at": rep.created_at,
        "updated_at": rep.updated_at
    }

@router.put("/{report_id}/approve")
def approve_site_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    rep = db.query(DailySiteReport).filter(DailySiteReport.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Site report not found")
    
    rep.status = "Approved"
    rep.approved_by_id = current_user.id
    rep.approved_at = datetime.now(timezone.utc)
    db.commit()

    return {"message": f"Daily report {rep.report_number} approved successfully"}
