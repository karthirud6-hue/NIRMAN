from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.material import MaterialItem
from backend.schemas.material import MaterialItemCreate, MaterialItemOut

router = APIRouter(prefix="/materials", tags=["Material Master Catalogue"])

@router.get("", response_model=List[MaterialItemOut])
def get_materials(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(MaterialItem).filter(MaterialItem.is_active == 1).order_by(MaterialItem.category, MaterialItem.name).all()

@router.post("", response_model=MaterialItemOut)
def create_material(
    item_in: MaterialItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    item = MaterialItem(
        name=item_in.name,
        category=item_in.category,
        unit=item_in.unit,
        default_unit_price=item_in.default_unit_price,
        gst_rate=item_in.gst_rate,
        default_wastage_percent=item_in.default_wastage_percent,
        hsn_code=item_in.hsn_code,
        min_stock_alert=item_in.min_stock_alert,
        notes=item_in.notes
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item

@router.put("/{material_id}", response_model=MaterialItemOut)
def update_material(
    material_id: int,
    item_in: MaterialItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    item = db.query(MaterialItem).filter(MaterialItem.id == material_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Material not found")
    
    item.name = item_in.name
    item.category = item_in.category
    item.unit = item_in.unit
    item.default_unit_price = item_in.default_unit_price
    item.gst_rate = item_in.gst_rate
    item.default_wastage_percent = item_in.default_wastage_percent
    item.hsn_code = item_in.hsn_code
    item.min_stock_alert = item_in.min_stock_alert
    item.notes = item_in.notes

    db.commit()
    db.refresh(item)
    return item
