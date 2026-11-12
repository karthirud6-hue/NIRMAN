from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timezone
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.project import Project, ProjectMilestone
from backend.models.financial import Expense, ClientInvoice, ClientPayment
from backend.models.purchasing import SupplierPayment, PurchaseOrder
from backend.models.labour import LabourWagePayment
from backend.models.audit import AuditLog
from backend.schemas.project import ProjectCreate, ProjectUpdate, ProjectOut, MilestoneCreate, MilestoneOut

router = APIRouter(prefix="/projects", tags=["Multi-Project Management"])

DEFAULT_STAGES = [
    ("Planning & Site Survey", 1),
    ("Excavation & PCC", 2),
    ("Foundation & Plinth Casting", 3),
    ("RCC Columns & Slab Casting", 4),
    ("Brickwork & Masonry", 5),
    ("Electrical & Plumbing Concealing", 6),
    ("Internal & External Plastering", 7),
    ("Flooring & Tiling", 8),
    ("Doors, Windows & Painting", 9),
    ("Final Inspection & Handover", 10),
]

def calculate_project_metrics(db: Session, project: Project) -> dict:
    """Calculates strictly isolated financial and progress metrics for a single project."""
    # 1. Actual direct expenses
    expenses = db.query(Expense).filter(Expense.project_id == project.id).all()
    expense_total = sum(e.total_amount for e in expenses)

    # 2. Labour wages paid
    wages = db.query(LabourWagePayment).filter(LabourWagePayment.project_id == project.id).all()
    labour_total = sum(w.net_paid for w in wages)

    # 3. Supplier material payments
    supp_payments = db.query(SupplierPayment).filter(SupplierPayment.project_id == project.id).all()
    supplier_total = sum(sp.amount for sp in supp_payments)

    actual_exp = round(expense_total + labour_total + supplier_total, 2)
    rem_budget = round(project.approved_budget - actual_exp, 2)
    variance = round(actual_exp - project.approved_budget, 2)

    # 4. Progress percentage
    milestones = db.query(ProjectMilestone).filter(ProjectMilestone.project_id == project.id).all()
    if milestones:
        progress = round(sum(m.completion_percent for m in milestones) / len(milestones), 1)
    else:
        progress = 0.0

    return {
        "actual_expenditure": actual_exp,
        "remaining_budget": rem_budget,
        "budget_variance": variance,
        "progress_percent": progress
    }

@router.get("", response_model=List[ProjectOut])
def list_projects(
    status_filter: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Project)
    
    # If supervisor or engineer with assignment, owner sees all
    if current_user.role == UserRole.SUPERVISOR.value:
        query = query.filter((Project.supervisor_id == current_user.id) | (Project.project_manager_id == current_user.id))
    
    if status_filter and status_filter != "All":
        query = query.filter(Project.status == status_filter)
    
    if search:
        query = query.filter(
            (Project.name.ilike(f"%{search}%")) |
            (Project.project_code.ilike(f"%{search}%")) |
            (Project.client_name.ilike(f"%{search}%")) |
            (Project.city.ilike(f"%{search}%"))
        )

    projects = query.order_by(Project.created_at.desc()).all()
    
    results = []
    for p in projects:
        metrics = calculate_project_metrics(db, p)
        # Create output dict
        p_dict = {
            "id": p.id,
            "project_code": p.project_code,
            "name": p.name,
            "client_name": p.client_name,
            "client_phone": p.client_phone,
            "client_email": p.client_email,
            "site_address": p.site_address,
            "city": p.city,
            "state": p.state,
            "plot_area_sqft": p.plot_area_sqft,
            "builtup_area_sqft": p.builtup_area_sqft,
            "floors_count": p.floors_count,
            "project_type": p.project_type,
            "description": p.description,
            "start_date": p.start_date,
            "expected_completion_date": p.expected_completion_date,
            "estimated_budget": p.estimated_budget,
            "approved_budget": p.approved_budget,
            "status": p.status,
            "current_stage": p.current_stage,
            "project_manager_id": p.project_manager_id,
            "supervisor_id": p.supervisor_id,
            "created_at": p.created_at,
            "updated_at": p.updated_at,
            "milestones": p.milestones,
            **metrics
        }
        results.append(p_dict)
    
    return results

@router.post("", response_model=ProjectOut)
def create_project(
    project_in: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    # Auto-generate unique project code if not provided
    if not project_in.project_code:
        count = db.query(Project).count() + 1
        year = datetime.now().year
        project_code = f"NIR-{year}-{count:03d}"
    else:
        project_code = project_in.project_code

    # Check for duplicate code
    existing = db.query(Project).filter(Project.project_code == project_code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Project code already exists")

    new_project = Project(
        project_code=project_code,
        name=project_in.name,
        client_name=project_in.client_name,
        client_phone=project_in.client_phone,
        client_email=project_in.client_email,
        site_address=project_in.site_address,
        city=project_in.city,
        state=project_in.state,
        plot_area_sqft=project_in.plot_area_sqft,
        builtup_area_sqft=project_in.builtup_area_sqft,
        floors_count=project_in.floors_count,
        project_type=project_in.project_type,
        description=project_in.description,
        start_date=project_in.start_date,
        expected_completion_date=project_in.expected_completion_date,
        estimated_budget=project_in.estimated_budget,
        approved_budget=project_in.approved_budget,
        status=project_in.status,
        current_stage="Planning & Site Survey",
        project_manager_id=project_in.project_manager_id or current_user.id,
        supervisor_id=project_in.supervisor_id
    )
    db.add(new_project)
    db.commit()
    db.refresh(new_project)

    # Automatically initialize standard Indian construction stages
    for stage_name, seq in DEFAULT_STAGES:
        m = ProjectMilestone(
            project_id=new_project.id,
            stage_name=stage_name,
            sequence=seq,
            status="In Progress" if seq == 1 else "Pending",
            completion_percent=0.0
        )
        db.add(m)
    db.commit()
    db.refresh(new_project)

    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        project_id=new_project.id,
        action="CREATE_PROJECT",
        entity_type="Project",
        entity_id=str(new_project.id),
        details=f"Created new project {new_project.name} ({new_project.project_code}) with budget ₹{new_project.approved_budget:,.2f}"
    )
    db.add(audit)
    db.commit()

    metrics = calculate_project_metrics(db, new_project)
    p_dict = {
        "id": new_project.id,
        "project_code": new_project.project_code,
        "name": new_project.name,
        "client_name": new_project.client_name,
        "client_phone": new_project.client_phone,
        "client_email": new_project.client_email,
        "site_address": new_project.site_address,
        "city": new_project.city,
        "state": new_project.state,
        "plot_area_sqft": new_project.plot_area_sqft,
        "builtup_area_sqft": new_project.builtup_area_sqft,
        "floors_count": new_project.floors_count,
        "project_type": new_project.project_type,
        "description": new_project.description,
        "start_date": new_project.start_date,
        "expected_completion_date": new_project.expected_completion_date,
        "estimated_budget": new_project.estimated_budget,
        "approved_budget": new_project.approved_budget,
        "status": new_project.status,
        "current_stage": new_project.current_stage,
        "project_manager_id": new_project.project_manager_id,
        "supervisor_id": new_project.supervisor_id,
        "created_at": new_project.created_at,
        "updated_at": new_project.updated_at,
        "milestones": new_project.milestones,
        **metrics
    }
    return p_dict

@router.get("/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    metrics = calculate_project_metrics(db, project)
    p_dict = {
        "id": project.id,
        "project_code": project.project_code,
        "name": project.name,
        "client_name": project.client_name,
        "client_phone": project.client_phone,
        "client_email": project.client_email,
        "site_address": project.site_address,
        "city": project.city,
        "state": project.state,
        "plot_area_sqft": project.plot_area_sqft,
        "builtup_area_sqft": project.builtup_area_sqft,
        "floors_count": project.floors_count,
        "project_type": project.project_type,
        "description": project.description,
        "start_date": project.start_date,
        "expected_completion_date": project.expected_completion_date,
        "estimated_budget": project.estimated_budget,
        "approved_budget": project.approved_budget,
        "status": project.status,
        "current_stage": project.current_stage,
        "project_manager_id": project.project_manager_id,
        "supervisor_id": project.supervisor_id,
        "created_at": project.created_at,
        "updated_at": project.updated_at,
        "milestones": project.milestones,
        **metrics
    }
    return p_dict

@router.put("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: int,
    project_in: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    for field, value in project_in.dict(exclude_unset=True).items():
        setattr(project, field, value)

    project.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(project)

    metrics = calculate_project_metrics(db, project)
    p_dict = {
        "id": project.id,
        "project_code": project.project_code,
        "name": project.name,
        "client_name": project.client_name,
        "client_phone": project.client_phone,
        "client_email": project.client_email,
        "site_address": project.site_address,
        "city": project.city,
        "state": project.state,
        "plot_area_sqft": project.plot_area_sqft,
        "builtup_area_sqft": project.builtup_area_sqft,
        "floors_count": project.floors_count,
        "project_type": project.project_type,
        "description": project.description,
        "start_date": project.start_date,
        "expected_completion_date": project.expected_completion_date,
        "estimated_budget": project.estimated_budget,
        "approved_budget": project.approved_budget,
        "status": project.status,
        "current_stage": project.current_stage,
        "project_manager_id": project.project_manager_id,
        "supervisor_id": project.supervisor_id,
        "created_at": project.created_at,
        "updated_at": project.updated_at,
        "milestones": project.milestones,
        **metrics
    }
    return p_dict

@router.put("/{project_id}/milestones/{milestone_id}")
def update_milestone(
    project_id: int,
    milestone_id: int,
    completion_percent: float,
    status: str,
    notes: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    m = db.query(ProjectMilestone).filter(
        ProjectMilestone.id == milestone_id,
        ProjectMilestone.project_id == project_id
    ).first()
    if not m:
        raise HTTPException(status_code=404, detail="Milestone not found")
    
    m.completion_percent = completion_percent
    m.status = status
    if notes is not None:
        m.notes = notes
    if completion_percent >= 100.0:
        m.actual_end = datetime.now().date()
        m.status = "Completed"
    
    db.commit()
    return {"message": "Milestone updated successfully"}
