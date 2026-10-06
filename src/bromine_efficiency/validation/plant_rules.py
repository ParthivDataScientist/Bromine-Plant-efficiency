"""
plant_rules.py — Chemical Engineering & Thermodynamics Rules for Stripping Plants.
Validates stoichiometry, hydraulics, and mechanical safety limits across S-3 through S-10.
"""

from typing import Dict, Any, List
from bromine_efficiency.utils.config import get_settings

STOICH_CL2_FACTOR = 0.4437 # kg Cl2 required per kg Br2

def calculate_theoretical_chlorine_demand(bittern_flow_m3_h: float, bittern_gpl: float) -> float:
    """Computes stoichiometric chlorine requirement in kg/h."""
    return float(bittern_flow_m3_h * bittern_gpl * STOICH_CL2_FACTOR)

def check_plant_operating_boundaries(
    plant_id: str,
    bittern_flow: float,
    chlorine_flow: float,
    bittern_gpl: float,
    column_dp: float = 0.0,
    ph_1: float = 2.0,
    vibration_rms: float = 0.0
) -> Dict[str, Any]:
    """
    Checks real-time or simulated process parameters against plant architecture rules.
    Returns status: 'SAFE', 'WARNING', or 'CRITICAL' with specific violation reasons.
    """
    settings = get_settings()
    safety_cfg = settings.get_safety_limits()
    is_single = plant_id in safety_cfg.get("plant_envelopes", {}).get("single_circular", {}).get("plant_ids", ["S-3", "S-4"])
    envelope = safety_cfg.get("plant_envelopes", {}).get("single_circular" if is_single else "dual_circular", {})

    violations = []
    warnings = []

    # 1. Hydraulic Throughput Capacity
    cap_min = envelope.get("hydraulic_capacity_m3_h", {}).get("min", 300.0)
    cap_max = envelope.get("hydraulic_capacity_m3_h", {}).get("max", 600.0)
    if bittern_flow < cap_min:
        warnings.append(f"Low bittern throughput ({bittern_flow:.1f} m3/h < {cap_min} m3/h min design)")
    elif bittern_flow > cap_max:
        violations.append(f"Hydraulic overload ({bittern_flow:.1f} m3/h > {cap_max} m3/h max capacity)")

    # 2. Stoichiometric Chlorine Ratio
    theoretical_cl2 = calculate_theoretical_chlorine_demand(bittern_flow, bittern_gpl)
    max_cl2_ratio = safety_cfg.get("stoichiometric_constants", {}).get(
        "max_cl2_excess_ratio_single" if is_single else "max_cl2_excess_ratio_dual",
        1.075
    )

    if theoretical_cl2 > 0:
        actual_ratio = chlorine_flow / theoretical_cl2
        if actual_ratio < 0.82:
            warnings.append(f"Under-chlorination deficit: Ratio is {actual_ratio:.2f}x (<0.82x); unoxidized bromide escapes to effluent")
        elif actual_ratio > max_cl2_ratio:
            violations.append(f"Over-chlorination violation: Ratio is {actual_ratio:.2f}x (>{max_cl2_ratio:.3f}x max limit for {plant_id})")

    # 3. Column Differential Pressure & Flooding
    dp_hard_limit = envelope.get("column_dp_mmwc", {}).get("hard_limit", 150.0)
    if column_dp > dp_hard_limit:
        violations.append(f"Column hydraulic flooding risk: DP is {column_dp:.1f} mmWC (>{dp_hard_limit} mmWC limit)")

    # 4. Reaction pH
    ph_min = envelope.get("reaction_ph", {}).get("min", 1.6)
    ph_max = envelope.get("reaction_ph", {}).get("max", 2.85)
    if ph_1 < ph_min or ph_1 > ph_max:
        warnings.append(f"Reaction pH out of optimum band: {ph_1:.2f} (optimum {ph_min} - {ph_max})")

    # 5. Vibration Limits
    vib_crit = safety_cfg.get("machinery_safety_limits", {}).get("vibration_rms_mm_s", {}).get("critical_trip_threshold", 5.5)
    if vibration_rms > vib_crit:
        violations.append(f"Machinery pre-trip alarm: Blower vibration RMS {vibration_rms:.2f} mm/s exceeds critical limit {vib_crit}")

    status = "CRITICAL" if violations else ("WARNING" if warnings else "SAFE")
    return {
        "plant_id": plant_id,
        "architecture": "Single Circular" if is_single else "Dual Circular",
        "status": status,
        "violations": violations,
        "warnings": warnings,
        "theoretical_chlorine_kg_h": round(theoretical_cl2, 2)
    }
