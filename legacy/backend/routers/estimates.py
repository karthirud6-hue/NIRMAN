from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.material import MaterialEstimate
from backend.schemas.material import (
    ConcreteCalcInput, BrickworkCalcInput, PlasteringCalcInput, BBSCalcInput,
    MaterialEstimateCreate, MaterialEstimateOut
)
from backend.services.calc_engine import (
    calculate_concrete_mix, calculate_brick_masonry, calculate_plastering, calculate_rebar_weight
)

router = APIRouter(prefix="/estimates", tags=["Material Quantity & Cost Estimator"])

@router.post("/calculate/concrete")
def run_concrete_calc(input_data: ConcreteCalcInput):
    """
    Computes exact cement bags, sand (cft & brass), coarse aggregates, and steel rebar for RCC concrete mix.
    """
    return calculate_concrete_mix(
        length_m=input_data.length_m,
        width_m=input_data.width_m,
        depth_m=input_data.depth_m,
        mix_grade=input_data.mix_grade,
        include_steel=input_data.include_steel,
        steel_percentage=input_data.steel_percentage,
        custom_rates=input_data.custom_rates
    )

@router.post("/calculate/brickwork")
def run_brickwork_calc(input_data: BrickworkCalcInput):
    """
    Computes bricks count, cement bags, and mortar sand for 9-inch or 4.5-inch walls.
    """
    return calculate_brick_masonry(
        wall_length_m=input_data.wall_length_m,
        wall_height_m=input_data.wall_height_m,
        wall_thickness_m=input_data.wall_thickness_m,
        openings_deduction_sqm=input_data.openings_deduction_sqm,
        mortar_ratio=input_data.mortar_ratio,
        custom_rates=input_data.custom_rates
    )

@router.post("/calculate/plastering")
def run_plastering_calc(input_data: PlasteringCalcInput):
    """
    Computes cement bags and fine sand for internal/external plastering.
    """
    return calculate_plastering(
        area_sqm=input_data.area_sqm,
        thickness_mm=input_data.thickness_mm,
        mortar_ratio=input_data.mortar_ratio,
        custom_rates=input_data.custom_rates
    )

@router.post("/calculate/bbs")
def run_bbs_calc(input_data: BBSCalcInput):
    """
    Computes rebar weight using standard IS formula W = (D^2 / 162.2) * L
    """
    weight_kg = calculate_rebar_weight(input_data.diameter_mm, input_data.length_meters)
    return {
        "diameter_mm": input_data.diameter_mm,
        "length_meters": input_data.length_meters,
        "weight_kg": weight_kg,
        "weight_tonnes": round(weight_kg / 1000.0, 3)
    }

@router.post("", response_model=MaterialEstimateOut)
def save_estimate(
    est_in: MaterialEstimateCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    est = MaterialEstimate(
        project_id=est_in.project_id,
        title=est_in.title,
        work_item_type=est_in.work_item_type,
        calculation_method=est_in.calculation_method,
        input_dimensions_json=est_in.input_dimensions_json,
        item_breakdown_json=est_in.item_breakdown_json,
        base_cost=est_in.base_cost,
        wastage_cost=est_in.wastage_cost,
        transport_cost=est_in.transport_cost,
        contingency_cost=est_in.contingency_cost,
        tax_amount=est_in.tax_amount,
        grand_total=est_in.grand_total,
        revision_number=est_in.revision_number,
        notes=est_in.notes,
        created_by_id=current_user.id,
        status="Draft"
    )
    db.add(est)
    db.commit()
    db.refresh(est)
    return est

@router.get("/project/{project_id}", response_model=List[MaterialEstimateOut])
def get_project_estimates(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(MaterialEstimate).filter(
        MaterialEstimate.project_id == project_id
    ).order_by(MaterialEstimate.created_at.desc()).all()

@router.put("/{estimate_id}/status")
def update_estimate_status(
    estimate_id: int,
    status: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    est = db.query(MaterialEstimate).filter(MaterialEstimate.id == estimate_id).first()
    if not est:
        raise HTTPException(status_code=404, detail="Estimate not found")
    est.status = status
    db.commit()
    return {"message": f"Estimate status updated to {status}"}
