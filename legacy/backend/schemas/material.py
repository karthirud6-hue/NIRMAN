from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime

class MaterialItemBase(BaseModel):
    name: str
    category: str
    unit: str
    default_unit_price: float = 0.0
    gst_rate: float = 18.0
    default_wastage_percent: float = 5.0
    hsn_code: Optional[str] = None
    min_stock_alert: float = 10.0
    notes: Optional[str] = None

class MaterialItemCreate(MaterialItemBase):
    pass

class MaterialItemOut(MaterialItemBase):
    id: int
    is_active: int

    class Config:
        from_attributes = True

class ConcreteCalcInput(BaseModel):
    length_m: float
    width_m: float
    depth_m: float
    mix_grade: str = "M20"
    include_steel: bool = True
    steel_percentage: float = 1.2
    custom_rates: Optional[Dict[str, float]] = None

class BrickworkCalcInput(BaseModel):
    wall_length_m: float
    wall_height_m: float
    wall_thickness_m: float = 0.23
    openings_deduction_sqm: float = 0.0
    mortar_ratio: str = "1:6"
    custom_rates: Optional[Dict[str, float]] = None

class PlasteringCalcInput(BaseModel):
    area_sqm: float
    thickness_mm: float = 12.0
    mortar_ratio: str = "1:4"
    custom_rates: Optional[Dict[str, float]] = None

class BBSCalcInput(BaseModel):
    diameter_mm: float
    length_meters: float

class MaterialEstimateCreate(BaseModel):
    project_id: int
    title: str
    work_item_type: str
    calculation_method: Optional[str] = None
    input_dimensions_json: Dict[str, Any]
    item_breakdown_json: List[Dict[str, Any]]
    base_cost: float
    wastage_cost: float = 0.0
    transport_cost: float = 0.0
    contingency_cost: float = 0.0
    tax_amount: float = 0.0
    grand_total: float
    revision_number: int = 1
    notes: Optional[str] = None

class MaterialEstimateOut(BaseModel):
    id: int
    project_id: int
    title: str
    work_item_type: str
    calculation_method: Optional[str] = None
    input_dimensions_json: Dict[str, Any]
    item_breakdown_json: List[Dict[str, Any]]
    base_cost: float
    wastage_cost: float
    transport_cost: float
    contingency_cost: float
    tax_amount: float
    grand_total: float
    revision_number: int
    status: str
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
