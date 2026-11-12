from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime

class MilestoneBase(BaseModel):
    stage_name: str
    sequence: int = 1
    planned_start: Optional[date] = None
    planned_end: Optional[date] = None
    actual_end: Optional[date] = None
    completion_percent: float = 0.0
    status: str = "Pending"
    notes: Optional[str] = None

class MilestoneCreate(MilestoneBase):
    pass

class MilestoneOut(MilestoneBase):
    id: int
    project_id: int

    class Config:
        from_attributes = True

class ProjectBase(BaseModel):
    name: str
    client_name: str
    client_phone: Optional[str] = None
    client_email: Optional[str] = None
    site_address: str
    city: str = "Navi Mumbai"
    state: str = "Maharashtra"
    plot_area_sqft: float = 0.0
    builtup_area_sqft: float = 0.0
    floors_count: int = 1
    project_type: str = "Residential"
    description: Optional[str] = None
    start_date: Optional[date] = None
    expected_completion_date: Optional[date] = None
    estimated_budget: float = 0.0
    approved_budget: float = 0.0
    status: str = "Active"
    current_stage: str = "Planning"
    project_manager_id: Optional[int] = None
    supervisor_id: Optional[int] = None

class ProjectCreate(ProjectBase):
    project_code: Optional[str] = None # Auto-generated if not provided

class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    client_name: Optional[str] = None
    client_phone: Optional[str] = None
    client_email: Optional[str] = None
    site_address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    plot_area_sqft: Optional[float] = None
    builtup_area_sqft: Optional[float] = None
    floors_count: Optional[int] = None
    project_type: Optional[str] = None
    description: Optional[str] = None
    start_date: Optional[date] = None
    expected_completion_date: Optional[date] = None
    estimated_budget: Optional[float] = None
    approved_budget: Optional[float] = None
    status: Optional[str] = None
    current_stage: Optional[str] = None
    project_manager_id: Optional[int] = None
    supervisor_id: Optional[int] = None

class ProjectOut(ProjectBase):
    id: int
    project_code: str
    created_at: datetime
    updated_at: datetime
    milestones: List[MilestoneOut] = []

    # Calculated metrics
    actual_expenditure: Optional[float] = 0.0
    remaining_budget: Optional[float] = 0.0
    budget_variance: Optional[float] = 0.0
    progress_percent: Optional[float] = 0.0

    class Config:
        from_attributes = True
