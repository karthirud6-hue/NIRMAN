from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.core.database import Base

class DailySiteReport(Base):
    __tablename__ = "daily_site_reports"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    report_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. DSR-2026-001
    report_date = Column(Date, nullable=False, index=True)
    weather_condition = Column(String(50), default="Clear / Sunny") # Clear, Sunny, Rainy, Heavy Rain, Cloudy, Extreme Heat
    
    supervisor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Quantitative summary
    total_workers_present = Column(Integer, default=0)
    workers_breakdown_json = Column(JSON, default=list) # [{trade, count, hours}]
    
    # Operational descriptions
    work_completed = Column(Text, nullable=False) # Concrete casting of 1st floor beam grid 3-5, blockwork 400 sq.ft
    materials_received = Column(Text, nullable=True) # 200 bags ACC cement delivered via MH-04-1234
    materials_consumed = Column(Text, nullable=True) # 140 bags cement, 4.5 brass sand, 8 brass 20mm metal
    equipment_used = Column(Text, nullable=True) # 1 concrete mixer (6 hrs), 1 vibrator (4 hrs)
    site_measurements = Column(Text, nullable=True) # Column C1 to C6 height verified at 3.15m
    delays_and_issues = Column(Text, nullable=True) # 1.5 hr delay due to power cut from MSEDCL
    safety_observations = Column(Text, nullable=True) # All workers equipped with helmets and safety boots
    next_day_plan = Column(Text, nullable=True) # Slab curing, shuttering removal for ground floor staircase
    photos_json = Column(JSON, default=list) # [{url, caption, timestamp}]
    
    status = Column(String(50), default="Draft") # Draft, Submitted, Approved, Needs Revision
    approved_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    supervisor = relationship("User", foreign_keys=[supervisor_id])
    approved_by = relationship("User", foreign_keys=[approved_by_id])
