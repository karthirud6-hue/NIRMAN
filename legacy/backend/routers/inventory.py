from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timezone
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.inventory import InventoryItem, StockMovement
from backend.models.material import MaterialItem
from backend.schemas.inventory import InventoryItemOut, StockMovementCreate, StockMovementOut

router = APIRouter(prefix="/inventory", tags=["Project Inventory & Material Usage"])

@router.get("/project/{project_id}", response_model=List[InventoryItemOut])
def get_project_inventory(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    items = db.query(InventoryItem).filter(InventoryItem.project_id == project_id).all()
    results = []
    for it in items:
        results.append({
            "id": it.id,
            "project_id": it.project_id,
            "material_id": it.material_id,
            "material_name": it.material.name if it.material else f"Material #{it.material_id}",
            "category": it.material.category if it.material else "General",
            "unit": it.unit,
            "opening_stock": it.opening_stock,
            "current_stock": it.current_stock,
            "reorder_level": it.reorder_level,
            "storage_location": it.storage_location,
            "last_updated": it.last_updated
        })
    return results

@router.get("/movements/project/{project_id}", response_model=List[StockMovementOut])
def get_stock_movements(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    movements = db.query(StockMovement).filter(StockMovement.project_id == project_id).order_by(StockMovement.created_at.desc()).all()
    results = []
    for m in movements:
        results.append({
            "id": m.id,
            "project_id": m.project_id,
            "material_id": m.material_id,
            "material_name": m.material.name if m.material else f"Mat #{m.material_id}",
            "movement_type": m.movement_type,
            "quantity": m.quantity,
            "unit": m.unit,
            "unit_cost": m.unit_cost,
            "reference_type": m.reference_type,
            "reference_id": m.reference_id,
            "from_location": m.from_location,
            "to_location": m.to_location,
            "notes": m.notes,
            "created_at": m.created_at
        })
    return results

@router.post("/movements", response_model=StockMovementOut)
def record_stock_movement(
    mov_in: StockMovementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER, UserRole.SUPERVISOR]))
):
    inv = db.query(InventoryItem).filter(
        InventoryItem.project_id == mov_in.project_id,
        InventoryItem.material_id == mov_in.material_id
    ).first()

    if not inv:
        inv = InventoryItem(
            project_id=mov_in.project_id,
            material_id=mov_in.material_id,
            opening_stock=0.0,
            current_stock=0.0,
            unit=mov_in.unit
        )
        db.add(inv)
        db.commit()
        db.refresh(inv)

    # Calculate closing stock based on movement type
    # Closing stock = Opening + Receipts + Transfers In - Issues - Transfers Out - Losses + Returns
    qty = mov_in.quantity
    m_type = mov_in.movement_type

    if m_type in ["Purchase_GRN", "Site_Transfer_In", "Return_From_Site"]:
        inv.current_stock += qty
    elif m_type in ["Site_Issue", "Site_Transfer_Out", "Loss_Damage", "Return_Supplier"]:
        if inv.current_stock < qty and m_type == "Site_Issue":
            # Allow issue with warning or require sufficient stock
            pass
        inv.current_stock = max(0.0, inv.current_stock - qty)

    inv.last_updated = datetime.now(timezone.utc)

    movement = StockMovement(
        project_id=mov_in.project_id,
        material_id=mov_in.material_id,
        movement_type=mov_in.movement_type,
        quantity=mov_in.quantity,
        unit=mov_in.unit,
        unit_cost=mov_in.unit_cost,
        reference_type=mov_in.reference_type,
        reference_id=mov_in.reference_id,
        from_location=mov_in.from_location,
        to_location=mov_in.to_location,
        recorded_by_id=current_user.id,
        notes=mov_in.notes
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)

    mat = db.query(MaterialItem).filter(MaterialItem.id == mov_in.material_id).first()

    return {
        "id": movement.id,
        "project_id": movement.project_id,
        "material_id": movement.material_id,
        "material_name": mat.name if mat else "",
        "movement_type": movement.movement_type,
        "quantity": movement.quantity,
        "unit": movement.unit,
        "unit_cost": movement.unit_cost,
        "reference_type": movement.reference_type,
        "reference_id": movement.reference_id,
        "from_location": movement.from_location,
        "to_location": movement.to_location,
        "notes": movement.notes,
        "created_at": movement.created_at
    }
