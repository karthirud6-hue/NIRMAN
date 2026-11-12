from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import date, datetime

class DailySiteReportCreate(BaseModel):
    project_id: int
    report_date: date
    weather_condition: str = "Clear / Sunny"
    total_workers_present: int = 0
    workers_breakdown_json: List[Dict[str, Any]] = []
    work_completed: str
    materials_received: Optional[str] = None
    materials_consumed: Optional[str] = None
    equipment_used: Optional[str] = None
    site_measurements: Optional[str] = None
    delays_and_issues: Optional[str] = None
    safety_observations: Optional[str] = None
    next_day_plan: Optional[str] = None
    photos_json: List[Dict[str, Any]] = []
    status: str = "Submitted"

class DailySiteReportOut(DailySiteReportCreate):
    id: int
    report_number: str
    supervisor_id: int
    supervisor_name: Optional[str] = None
    project_name: Optional[str] = None
    approved_by_id: Optional[int] = None
    approved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
