"""
Deterministic, civil-engineering grade calculation engine for Indian construction projects.
Formulas adhere to Indian Standards (IS 456, IS 1200, CPWD Specifications).
"""

from typing import Dict, Any, List

# Standard Unit Rates in INR (Maharashtra / Indian Tier 1-2 standard 2026 benchmarks)
BENCHMARK_RATES = {
    "OPC 53 Cement": {"rate": 380.0, "unit": "Bags", "gst": 28.0, "wastage": 3.0},
    "PPC Cement": {"rate": 350.0, "unit": "Bags", "gst": 28.0, "wastage": 3.0},
    "River Sand / M-Sand": {"rate": 45.0, "unit": "Cft", "gst": 5.0, "wastage": 5.0},
    "Crushed Aggregate 20mm": {"rate": 38.0, "unit": "Cft", "gst": 5.0, "wastage": 5.0},
    "Crushed Aggregate 10mm": {"rate": 40.0, "unit": "Cft", "gst": 5.0, "wastage": 5.0},
    "Fe 500D TMT Steel 8mm": {"rate": 62.0, "unit": "Kg", "gst": 18.0, "wastage": 4.0},
    "Fe 500D TMT Steel 10mm": {"rate": 60.0, "unit": "Kg", "gst": 18.0, "wastage": 4.0},
    "Fe 500D TMT Steel 12mm": {"rate": 59.0, "unit": "Kg", "gst": 18.0, "wastage": 3.5},
    "Fe 500D TMT Steel 16mm": {"rate": 59.0, "unit": "Kg", "gst": 18.0, "wastage": 3.0},
    "Red Clay Bricks (9x4x3)": {"rate": 9.5, "unit": "Nos", "gst": 12.0, "wastage": 5.0},
    "AAC Lightweight Blocks (600x200x150)": {"rate": 65.0, "unit": "Nos", "gst": 18.0, "wastage": 3.0},
    "Block Jointing Mortar": {"rate": 420.0, "unit": "Bags (40kg)", "gst": 18.0, "wastage": 3.0},
    "Vitrified Floor Tiles (600x600)": {"rate": 52.0, "unit": "Sq.Ft", "gst": 18.0, "wastage": 6.0},
    "Tile Adhesive (Polymer modified)": {"rate": 380.0, "unit": "Bags (20kg)", "gst": 18.0, "wastage": 4.0},
    "Acrylic Exterior Emulsion Paint": {"rate": 280.0, "unit": "Litres", "gst": 18.0, "wastage": 5.0},
    "Interior Acrylic Emulsion Paint": {"rate": 220.0, "unit": "Litres", "gst": 18.0, "wastage": 5.0},
    "Wall Care Putty": {"rate": 26.0, "unit": "Kg", "gst": 18.0, "wastage": 4.0},
    "Waterproofing Chemical (Liquid)": {"rate": 180.0, "unit": "Litres", "gst": 18.0, "wastage": 3.0},
}

# Unit conversions
CFT_PER_CUM = 35.3147
SQFT_PER_SQM = 10.7639
CFT_PER_BRASS = 100.0  # 1 Brass = 100 Cu.Ft (standard Indian volume unit for sand/aggregates)

def calculate_concrete_mix(
    length_m: float,
    width_m: float,
    depth_m: float,
    mix_grade: str = "M20",
    include_steel: bool = True,
    steel_percentage: float = 1.2, # 1.2% by volume standard for residential beams/slabs
    custom_rates: Dict[str, float] = None
) -> Dict[str, Any]:
    """
    Calculates material quantities for RCC Concrete using IS 456 standards.
    Dry volume = 1.54 * Wet volume.
    """
    custom_rates = custom_rates or {}
    wet_volume_cum = length_m * width_m * depth_m
    wet_volume_cft = wet_volume_cum * CFT_PER_CUM
    dry_volume_cum = wet_volume_cum * 1.54

    # Mix ratios (Cement : Sand : Coarse Aggregate)
    mix_ratios = {
        "M15": {"cement": 1, "sand": 2, "aggregate": 4, "total": 7.0},
        "M20": {"cement": 1, "sand": 1.5, "aggregate": 3, "total": 5.5},
        "M25": {"cement": 1, "sand": 1, "aggregate": 2, "total": 4.0},
        "M30": {"cement": 1, "sand": 0.8, "aggregate": 1.6, "total": 3.4},
    }
    ratio = mix_ratios.get(mix_grade, mix_ratios["M20"])

    # Cement calculation (Density of cement = 1440 kg/cum, 1 bag = 50 kg)
    cement_cum = (ratio["cement"] / ratio["total"]) * dry_volume_cum
    cement_kg = cement_cum * 1440.0
    cement_bags = round(cement_kg / 50.0, 1)

    # Sand calculation (in Cum, Cft, and Brass)
    sand_cum = (ratio["sand"] / ratio["total"]) * dry_volume_cum
    sand_cft = round(sand_cum * CFT_PER_CUM, 1)
    sand_brass = round(sand_cft / CFT_PER_BRASS, 2)

    # Coarse Aggregate calculation
    aggregate_cum = (ratio["aggregate"] / ratio["total"]) * dry_volume_cum
    aggregate_cft = round(aggregate_cum * CFT_PER_CUM, 1)
    aggregate_brass = round(aggregate_cft / CFT_PER_BRASS, 2)

    # Steel calculation (Density of steel = 7850 kg/cum)
    steel_kg = 0.0
    if include_steel:
        steel_volume_cum = wet_volume_cum * (steel_percentage / 100.0)
        steel_kg = round(steel_volume_cum * 7850.0, 1)

    # Water requirement (Water-cement ratio ~0.45)
    water_litres = round(cement_kg * 0.45, 1)

    items = []
    
    # Cement line item
    cement_rate = custom_rates.get("OPC 53 Cement", BENCHMARK_RATES["OPC 53 Cement"]["rate"])
    cement_wastage = BENCHMARK_RATES["OPC 53 Cement"]["wastage"]
    cement_adj = round(cement_bags * (1 + cement_wastage / 100), 1)
    cement_subtotal = round(cement_adj * cement_rate, 2)
    items.append({
        "material_name": "OPC 53 Grade Cement",
        "category": "Cement",
        "required_qty": cement_bags,
        "wastage_pct": cement_wastage,
        "adjusted_qty": cement_adj,
        "unit": "Bags (50kg)",
        "unit_rate": cement_rate,
        "gst_pct": 28.0,
        "subtotal": cement_subtotal,
        "gst_amount": round(cement_subtotal * 0.28, 2),
        "total": round(cement_subtotal * 1.28, 2)
    })

    # Sand line item
    sand_rate = custom_rates.get("River Sand / M-Sand", BENCHMARK_RATES["River Sand / M-Sand"]["rate"])
    sand_wastage = BENCHMARK_RATES["River Sand / M-Sand"]["wastage"]
    sand_adj = round(sand_cft * (1 + sand_wastage / 100), 1)
    sand_subtotal = round(sand_adj * sand_rate, 2)
    items.append({
        "material_name": "River Sand / Manufactured M-Sand",
        "category": "Sand & Aggregate",
        "required_qty": sand_cft,
        "wastage_pct": sand_wastage,
        "adjusted_qty": sand_adj,
        "unit": "Cft",
        "unit_rate": sand_rate,
        "gst_pct": 5.0,
        "subtotal": sand_subtotal,
        "gst_amount": round(sand_subtotal * 0.05, 2),
        "total": round(sand_subtotal * 1.05, 2)
    })

    # Coarse Aggregate line item
    agg_rate = custom_rates.get("Crushed Aggregate 20mm", BENCHMARK_RATES["Crushed Aggregate 20mm"]["rate"])
    agg_wastage = BENCHMARK_RATES["Crushed Aggregate 20mm"]["wastage"]
    agg_adj = round(aggregate_cft * (1 + agg_wastage / 100), 1)
    agg_subtotal = round(agg_adj * agg_rate, 2)
    items.append({
        "material_name": "Crushed Blue Metal Aggregate (20mm)",
        "category": "Sand & Aggregate",
        "required_qty": aggregate_cft,
        "wastage_pct": agg_wastage,
        "adjusted_qty": agg_adj,
        "unit": "Cft",
        "unit_rate": agg_rate,
        "gst_pct": 5.0,
        "subtotal": agg_subtotal,
        "gst_amount": round(agg_subtotal * 0.05, 2),
        "total": round(agg_subtotal * 1.05, 2)
    })

    # TMT Steel line item
    if include_steel and steel_kg > 0:
        steel_rate = custom_rates.get("Fe 500D TMT Steel 12mm", BENCHMARK_RATES["Fe 500D TMT Steel 12mm"]["rate"])
        steel_wastage = BENCHMARK_RATES["Fe 500D TMT Steel 12mm"]["wastage"]
        steel_adj = round(steel_kg * (1 + steel_wastage / 100), 1)
        steel_subtotal = round(steel_adj * steel_rate, 2)
        items.append({
            "material_name": "Fe 500D TMT Rebar (Assorted 10-16mm)",
            "category": "Steel",
            "required_qty": steel_kg,
            "wastage_pct": steel_wastage,
            "adjusted_qty": steel_adj,
            "unit": "Kg",
            "unit_rate": steel_rate,
            "gst_pct": 18.0,
            "subtotal": steel_subtotal,
            "gst_amount": round(steel_subtotal * 0.18, 2),
            "total": round(steel_subtotal * 1.18, 2)
        })

    base_cost = sum(it["subtotal"] for it in items)
    tax_amount = sum(it["gst_amount"] for it in items)
    transport_cost = round(base_cost * 0.03, 2) # Standard 3% loading & freight
    contingency = round(base_cost * 0.03, 2) # 3% unforeseen site contingency
    grand_total = round(base_cost + tax_amount + transport_cost + contingency, 2)

    return {
        "dimensions": {
            "length_m": length_m,
            "width_m": width_m,
            "depth_m": depth_m,
            "wet_volume_cum": round(wet_volume_cum, 3),
            "wet_volume_cft": round(wet_volume_cft, 2),
            "dry_volume_cum": round(dry_volume_cum, 3),
            "mix_grade": mix_grade,
            "sand_brass": sand_brass,
            "aggregate_brass": aggregate_brass,
            "water_litres": water_litres
        },
        "items": items,
        "base_cost": base_cost,
        "tax_amount": tax_amount,
        "transport_cost": transport_cost,
        "contingency_cost": contingency,
        "grand_total": grand_total
    }

def calculate_brick_masonry(
    wall_length_m: float,
    wall_height_m: float,
    wall_thickness_m: float = 0.23, # 0.23m = 9-inch wall, 0.115m = 4.5-inch wall
    openings_deduction_sqm: float = 0.0,
    mortar_ratio: str = "1:6", # 1:6 or 1:4
    custom_rates: Dict[str, float] = None
) -> Dict[str, Any]:
    """
    Calculates clay brick masonry quantities.
    Modular brick nominal size: 200mm x 100mm x 100mm.
    Standard requirement: ~500 bricks per Cum.
    """
    custom_rates = custom_rates or {}
    gross_area_sqm = wall_length_m * wall_height_m
    net_area_sqm = max(0.0, gross_area_sqm - openings_deduction_sqm)
    net_volume_cum = net_area_sqm * wall_thickness_m
    
    # 500 bricks per cum of brickwork
    total_bricks = round(net_volume_cum * 500.0)

    # Mortar dry volume = 0.30 * net_volume * 1.33 dry factor = 0.399 * net_volume
    dry_mortar_cum = net_volume_cum * 0.399

    ratios = {
        "1:4": {"cement": 1, "sand": 4, "total": 5.0},
        "1:6": {"cement": 1, "sand": 6, "total": 7.0}
    }
    ratio = ratios.get(mortar_ratio, ratios["1:6"])

    cement_cum = (ratio["cement"] / ratio["total"]) * dry_mortar_cum
    cement_kg = cement_cum * 1440.0
    cement_bags = round(cement_kg / 50.0, 1)

    sand_cum = (ratio["sand"] / ratio["total"]) * dry_mortar_cum
    sand_cft = round(sand_cum * CFT_PER_CUM, 1)

    items = []

    # Bricks line item
    brick_rate = custom_rates.get("Red Clay Bricks (9x4x3)", BENCHMARK_RATES["Red Clay Bricks (9x4x3)"]["rate"])
    brick_wastage = BENCHMARK_RATES["Red Clay Bricks (9x4x3)"]["wastage"]
    brick_adj = round(total_bricks * (1 + brick_wastage / 100))
    brick_subtotal = round(brick_adj * brick_rate, 2)
    items.append({
        "material_name": "Standard Red Clay First-Class Bricks",
        "category": "Bricks & Blocks",
        "required_qty": total_bricks,
        "wastage_pct": brick_wastage,
        "adjusted_qty": brick_adj,
        "unit": "Nos",
        "unit_rate": brick_rate,
        "gst_pct": 12.0,
        "subtotal": brick_subtotal,
        "gst_amount": round(brick_subtotal * 0.12, 2),
        "total": round(brick_subtotal * 1.12, 2)
    })

    # Cement line item
    cement_rate = custom_rates.get("OPC 53 Cement", BENCHMARK_RATES["OPC 53 Cement"]["rate"])
    cement_wastage = BENCHMARK_RATES["OPC 53 Cement"]["wastage"]
    cement_adj = round(cement_bags * (1 + cement_wastage / 100), 1)
    cement_subtotal = round(cement_adj * cement_rate, 2)
    items.append({
        "material_name": "OPC 53 Grade Cement (Mortar)",
        "category": "Cement",
        "required_qty": cement_bags,
        "wastage_pct": cement_wastage,
        "adjusted_qty": cement_adj,
        "unit": "Bags (50kg)",
        "unit_rate": cement_rate,
        "gst_pct": 28.0,
        "subtotal": cement_subtotal,
        "gst_amount": round(cement_subtotal * 0.28, 2),
        "total": round(cement_subtotal * 1.28, 2)
    })

    # Sand line item
    sand_rate = custom_rates.get("River Sand / M-Sand", BENCHMARK_RATES["River Sand / M-Sand"]["rate"])
    sand_wastage = BENCHMARK_RATES["River Sand / M-Sand"]["wastage"]
    sand_adj = round(sand_cft * (1 + sand_wastage / 100), 1)
    sand_subtotal = round(sand_adj * sand_rate, 2)
    items.append({
        "material_name": "Plaster Sand / Fine Aggregate",
        "category": "Sand & Aggregate",
        "required_qty": sand_cft,
        "wastage_pct": sand_wastage,
        "adjusted_qty": sand_adj,
        "unit": "Cft",
        "unit_rate": sand_rate,
        "gst_pct": 5.0,
        "subtotal": sand_subtotal,
        "gst_amount": round(sand_subtotal * 0.05, 2),
        "total": round(sand_subtotal * 1.05, 2)
    })

    base_cost = sum(it["subtotal"] for it in items)
    tax_amount = sum(it["gst_amount"] for it in items)
    transport_cost = round(base_cost * 0.04, 2) # Bricks unloading
    contingency = round(base_cost * 0.02, 2)
    grand_total = round(base_cost + tax_amount + transport_cost + contingency, 2)

    return {
        "dimensions": {
            "wall_length_m": wall_length_m,
            "wall_height_m": wall_height_m,
            "wall_thickness_m": wall_thickness_m,
            "net_area_sqm": round(net_area_sqm, 2),
            "net_volume_cum": round(net_volume_cum, 3),
            "mortar_ratio": mortar_ratio
        },
        "items": items,
        "base_cost": base_cost,
        "tax_amount": tax_amount,
        "transport_cost": transport_cost,
        "contingency_cost": contingency,
        "grand_total": grand_total
    }

def calculate_plastering(
    area_sqm: float,
    thickness_mm: float = 12.0, # 12mm internal, 20mm external
    mortar_ratio: str = "1:4", # 1:4 or 1:6
    custom_rates: Dict[str, float] = None
) -> Dict[str, Any]:
    """
    Calculates plastering materials.
    Dry volume conversion includes filling joints & wastage (~1.30 * wet volume).
    """
    custom_rates = custom_rates or {}
    wet_vol_cum = area_sqm * (thickness_mm / 1000.0)
    dry_vol_cum = wet_vol_cum * 1.30

    ratios = {
        "1:4": {"cement": 1, "sand": 4, "total": 5.0},
        "1:6": {"cement": 1, "sand": 6, "total": 7.0}
    }
    ratio = ratios.get(mortar_ratio, ratios["1:4"])

    cement_cum = (ratio["cement"] / ratio["total"]) * dry_vol_cum
    cement_kg = cement_cum * 1440.0
    cement_bags = round(cement_kg / 50.0, 1)

    sand_cum = (ratio["sand"] / ratio["total"]) * dry_vol_cum
    sand_cft = round(sand_cum * CFT_PER_CUM, 1)

    items = []
    cement_rate = custom_rates.get("OPC 53 Cement", BENCHMARK_RATES["OPC 53 Cement"]["rate"])
    cement_adj = round(cement_bags * 1.05, 1)
    cement_subtotal = round(cement_adj * cement_rate, 2)
    items.append({
        "material_name": "OPC 53 Cement for Plastering",
        "category": "Cement",
        "required_qty": cement_bags,
        "wastage_pct": 5.0,
        "adjusted_qty": cement_adj,
        "unit": "Bags (50kg)",
        "unit_rate": cement_rate,
        "gst_pct": 28.0,
        "subtotal": cement_subtotal,
        "gst_amount": round(cement_subtotal * 0.28, 2),
        "total": round(cement_subtotal * 1.28, 2)
    })

    sand_rate = custom_rates.get("River Sand / M-Sand", BENCHMARK_RATES["River Sand / M-Sand"]["rate"])
    sand_adj = round(sand_cft * 1.05, 1)
    sand_subtotal = round(sand_adj * sand_rate, 2)
    items.append({
        "material_name": "Screened Plaster Sand",
        "category": "Sand & Aggregate",
        "required_qty": sand_cft,
        "wastage_pct": 5.0,
        "adjusted_qty": sand_adj,
        "unit": "Cft",
        "unit_rate": sand_rate,
        "gst_pct": 5.0,
        "subtotal": sand_subtotal,
        "gst_amount": round(sand_subtotal * 0.05, 2),
        "total": round(sand_subtotal * 1.05, 2)
    })

    base_cost = sum(it["subtotal"] for it in items)
    tax_amount = sum(it["gst_amount"] for it in items)
    grand_total = round(base_cost + tax_amount, 2)

    return {
        "dimensions": {
            "area_sqm": area_sqm,
            "area_sqft": round(area_sqm * SQFT_PER_SQM, 1),
            "thickness_mm": thickness_mm,
            "mortar_ratio": mortar_ratio
        },
        "items": items,
        "base_cost": base_cost,
        "tax_amount": tax_amount,
        "transport_cost": 0.0,
        "contingency_cost": 0.0,
        "grand_total": grand_total
    }

def calculate_rebar_weight(diameter_mm: float, length_meters: float) -> float:
    """
    Standard formula: Weight (kg) = (D^2 / 162.2) * Length (m)
    """
    return round((diameter_mm * diameter_mm / 162.2) * length_meters, 2)

def calculate_labour_wages(
    days_or_hours: float,
    rate_per_unit: float,
    overtime_hours: float = 0.0,
    overtime_rate: float = 0.0,
    allowances: float = 0.0,
    deductions: float = 0.0,
    advances_already_paid: float = 0.0
) -> Dict[str, float]:
    """
    Authoritative labour net wage formula.
    """
    regular_wages = round(days_or_hours * rate_per_unit, 2)
    overtime_wages = round(overtime_hours * overtime_rate, 2)
    gross_earnings = round(regular_wages + overtime_wages + allowances, 2)
    total_deductions = round(deductions + advances_already_paid, 2)
    net_payable = round(max(0.0, gross_earnings - total_deductions), 2)

    return {
        "regular_wages": regular_wages,
        "overtime_wages": overtime_wages,
        "allowances": allowances,
        "gross_earnings": gross_earnings,
        "deductions": deductions,
        "advances_deducted": advances_already_paid,
        "net_payable": net_payable
    }
