from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.core.database import Base

class MaterialItem(Base):
    __tablename__ = "material_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)  # e.g. OPC 53 Cement, Fe 500D TMT Rebar 12mm
    category = Column(String(100), nullable=False, index=True) # Cement, Sand & Aggregate, Steel, Bricks & Blocks, Tiles, Paint, Electrical, Plumbing, Timber, Waterproofing, Other
    unit = Column(String(50), nullable=False) # Bags, Tonnes, Brass, Cft, Cum, Sq.Ft, Rft, Nos, Litres, Bundles
    default_unit_price = Column(Float, default=0.0) # Base price excluding tax in INR
    gst_rate = Column(Float, default=18.0) # 5%, 12%, 18%, 28%
    default_wastage_percent = Column(Float, default=5.0)
    hsn_code = Column(String(20), nullable=True)
    min_stock_alert = Column(Float, default=10.0)
    is_active = Column(Integer, default=1)
    notes = Column(Text, nullable=True)

class MaterialEstimate(Base):
    __tablename__ = "material_estimates"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False) # e.g. RCC Foundation M25 Concrete & Steel Estimation
    work_item_type = Column(String(100), nullable=False) # Concrete, Masonry, Plastering, Flooring, Painting, Steel_BBS, Custom
    calculation_method = Column(String(100), nullable=True) # e.g. M20_Mix (1:1.5:3), 9inch_Brick_1:6, BBS_Standard
    
    # Dimensions and engineering inputs stored as structured JSON
    input_dimensions_json = Column(JSON, default=dict) # e.g. {"length": 15, "width": 12, "depth": 0.5, "unit": "m", "volume_cum": 90}
    # Itemized material breakdown
    item_breakdown_json = Column(JSON, default=list) # [{material_name, category, required_qty, wastage_pct, adjusted_qty, unit, unit_rate, tax_pct, total_amount}]
    
    base_cost = Column(Float, default=0.0)
    wastage_cost = Column(Float, default=0.0)
    transport_cost = Column(Float, default=0.0)
    contingency_cost = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    grand_total = Column(Float, default=0.0)
    
    revision_number = Column(Integer, default=1)
    status = Column(String(50), default="Draft") # Draft, Reviewed, Approved, Superseded
    notes = Column(Text, nullable=True)
    
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    created_by = relationship("User")
