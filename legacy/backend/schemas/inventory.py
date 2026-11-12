from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class InventoryItemOut(BaseModel):
    id: int
    project_id: int
    material_id: int
    material_name: str
    category: str
    unit: str
    opening_stock: float
    current_stock: float
    reorder_level: float
    storage_location: str
    last_updated: datetime

    class Config:
        from_attributes = True

class StockMovementCreate(BaseModel):
    project_id: int
    material_id: int
    movement_type: str # Purchase_GRN, Site_Issue, Site_Transfer_In, Site_Transfer_Out, Return_Supplier, Loss_Damage
    quantity: float
    unit: str
    unit_cost: float = 0.0
    reference_type: Optional[str] = None
    reference_id: Optional[str] = None
    from_location: Optional[str] = None
    to_location: Optional[str] = None
    notes: Optional[str] = None

class StockMovementOut(StockMovementCreate):
    id: int
    material_name: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
