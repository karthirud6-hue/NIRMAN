from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.core.database import Base

class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    project_code = Column(String(50), unique=True, index=True, nullable=False) # e.g. NIR-2026-001
    name = Column(String(255), nullable=False, index=True)
    client_name = Column(String(255), nullable=False)
    client_phone = Column(String(50), nullable=True)
    client_email = Column(String(255), nullable=True)
    site_address = Column(Text, nullable=False)
    city = Column(String(100), default="Navi Mumbai")
    state = Column(String(100), default="Maharashtra")
    
    # Technical parameters
    plot_area_sqft = Column(Float, default=0.0)
    builtup_area_sqft = Column(Float, default=0.0)
    floors_count = Column(Integer, default=1)
    project_type = Column(String(50), default="Residential")  # Residential, Commercial, Villa, Renovation
    description = Column(Text, nullable=True)
    
    # Dates & Budget
    start_date = Column(Date, nullable=True)
    expected_completion_date = Column(Date, nullable=True)
    estimated_budget = Column(Float, default=0.0)
    approved_budget = Column(Float, default=0.0)
    
    # Status
    status = Column(String(50), default="Active")  # Active, Planning, On Hold, Completed, Archived
    current_stage = Column(String(100), default="Planning")  # Planning, Foundation, Structural, Masonry, Roofing, Electrical, Plumbing, Finishing, Handover
    
    # Assigned Personnel
    project_manager_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    supervisor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    project_manager = relationship("User", foreign_keys=[project_manager_id])
    supervisor = relationship("User", foreign_keys=[supervisor_id])
    milestones = relationship("ProjectMilestone", back_populates="project", cascade="all, delete-orphan")

class ProjectMilestone(Base):
    __tablename__ = "project_milestones"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    stage_name = Column(String(100), nullable=False)
    sequence = Column(Integer, default=1)
    planned_start = Column(Date, nullable=True)
    planned_end = Column(Date, nullable=True)
    actual_end = Column(Date, nullable=True)
    completion_percent = Column(Float, default=0.0)
    status = Column(String(50), default="Pending") # Pending, In Progress, Completed, Delayed
    notes = Column(Text, nullable=True)

    project = relationship("Project", back_populates="milestones")
