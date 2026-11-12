from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.core.database import Base

class InventoryItem(Base):
    __tablename__ = "inventory_items"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    material_id = Column(Integer, ForeignKey("material_items.id"), nullable=False, index=True)
    opening_stock = Column(Float, default=0.0)
    current_stock = Column(Float, default=0.0)
    unit = Column(String(50), nullable=False)
    reorder_level = Column(Float, default=10.0)
    storage_location = Column(String(100), default="Main Site Yard")
    last_updated = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint('project_id', 'material_id', name='uq_project_material_inventory'),
    )

    project = relationship("Project")
    material = relationship("MaterialItem")

class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    material_id = Column(Integer, ForeignKey("material_items.id"), nullable=False, index=True)
    movement_type = Column(String(50), nullable=False) # Purchase_GRN, Site_Issue, Site_Transfer_In, Site_Transfer_Out, Return_Supplier, Loss_Damage
    quantity = Column(Float, nullable=False)
    unit = Column(String(50), nullable=False)
    unit_cost = Column(Float, default=0.0)
    reference_type = Column(String(50), nullable=True) # GRN, WorkOrder, SiteTransfer, DailyReport
    reference_id = Column(String(100), nullable=True)
    from_location = Column(String(100), nullable=True)
    to_location = Column(String(100), nullable=True) # e.g. Second Floor Slab Casting
    recorded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    material = relationship("MaterialItem")
    recorded_by = relationship("User")
