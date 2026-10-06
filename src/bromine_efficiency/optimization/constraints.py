"""
constraints.py — Hard Physical and Stoichiometric Boundary Envelopes for Fleet Plants S-3 to S-10.
"""

from typing import Dict, Any, Tuple, List
from bromine_efficiency.utils.config import get_settings

def get_controllable_bounds(plant_id: str = "S-3") -> Dict[str, Tuple[float, float]]:
    """
    Returns (min_bound, max_bound) for controllable parameters based on plant architecture.
    """
    settings = get_settings()
    safety_cfg = settings.get_safety_limits()
    is_single = plant_id in safety_cfg.get("plant_envelopes", {}).get("single_circular", {}).get("plant_ids", ["S-3", "S-4"])
    envelope = safety_cfg.get("plant_envelopes", {}).get("single_circular" if is_single else "dual_circular", {})

    return {
        "bittern_flow_mean": (
            envelope.get("hydraulic_capacity_m3_h", {}).get("min", 320.0),
            envelope.get("hydraulic_capacity_m3_h", {}).get("max", 420.0 if is_single else 560.0)
        ),
        "chlorine_flow_mean": (
            envelope.get("chlorine_flow_kg_h", {}).get("min", 100.0),
            envelope.get("chlorine_flow_kg_h", {}).get("max", 260.0 if is_single else 380.0)
        ),
        "water_flow_mean": (
            envelope.get("cooling_water_m3_h", {}).get("min", 900.0),
            envelope.get("cooling_water_m3_h", {}).get("max", 1600.0 if is_single else 2200.0)
        ),
        "acid_flow_mean": (
            envelope.get("acid_flow_kg_h", {}).get("min", 250.0),
            envelope.get("acid_flow_kg_h", {}).get("max", 850.0 if is_single else 1100.0)
        ),
        "blower_rpm_mean": (
            envelope.get("blower_rpm", {}).get("min", 650.0),
            envelope.get("blower_rpm", {}).get("max", 850.0 if is_single else 920.0)
        )
    }

def validate_operating_setpoints(plant_id: str, setpoints: Dict[str, float]) -> Tuple[bool, List[str]]:
    """Checks whether suggested parameter values violate hard engineering limits."""
    bounds = get_controllable_bounds(plant_id)
    violations = []

    for param, (b_min, b_max) in bounds.items():
        if param in setpoints:
            val = float(setpoints[param])
            if val < b_min or val > b_max:
                violations.append(f"{param} value {val:.1f} is outside safe engineering limits [{b_min:.1f}, {b_max:.1f}]")

    return len(violations) == 0, violations
