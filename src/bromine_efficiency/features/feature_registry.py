"""
feature_registry.py — Temporal Feature Stage & Leakage Prevention Registry.
Enforces strict temporal boundary checking so models only use data available at prediction time.
"""

from typing import List, Dict, Any

FEATURE_DEFINITIONS: List[Dict[str, Any]] = [
    # PRE_SHIFT (Available prior to shift start)
    {"name": "plant_id", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Plant unit identifier (S-3 to S-10)"},
    {"name": "month", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Calendar month (1-12)"},
    {"name": "shift_num", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift number (1, 2, 3)"},
    {"name": "prev_shift_produced_br2", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift N-1 Produced Br2 (kg)"},
    {"name": "prev_shift_available_br2", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift N-1 Available Br2 (kg)"},
    {"name": "prev_shift_recovery_pct", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift N-1 Recovery %"},
    {"name": "rolling_3_shift_produced_br2", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Past 3 shifts moving average production (kg)"},

    # SHIFT_START (Determined upon initial lab analysis)
    {"name": "bittern_gpl", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Laboratory bittern bromide test (g/L)"},
    {"name": "bittern_consumption", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Planned/initial bittern feed volume (m3)"},
    {"name": "available_bromine", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Planned feed available bromine (kg)"},
    {"name": "chlorine_consumption", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Planned/initial chlorine volume (kg)"},
    {"name": "bromine_from_chlorine_limit", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Cl2 stoichiometric limit (kg)"},
    {"name": "theoretical_chemical_max", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Chemical ceiling MIN(Avail, Cl2 limit)"},
    {"name": "chlorine_to_available_ratio", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Initial Cl2 / Available Br2 ratio"},
    {"name": "bittern_gpl_x_consumption", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Bittern GPL * Bittern Volume"},

    # LIVE_CHECKPOINT_15M (Observed during first 15 minutes)
    {"name": "bittern_flow_mean", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean bittern flow (m3/h)"},
    {"name": "chlorine_flow_mean", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean chlorine flow (kg/h)"},
    {"name": "water_flow_mean", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean water flow (m3/h)"},
    {"name": "acid_flow_mean", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean acid flow (kg/h)"},
    {"name": "blower_rpm_mean", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean blower RPM"},
    {"name": "bittern_temp_mean", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean bittern feed temperature (deg C)"},
    {"name": "ph_1_mean", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean reaction pH-1"},

    # END_OF_SHIFT (Target & Post-Mortem Diagnostics Only)
    {"name": "hpl_base_br2_kg", "stage": "END_OF_SHIFT", "leakage": "PRIMARY_TARGET", "desc": "Actual Packed Bromine Produced (kg)"},
    {"name": "effluent_loss", "stage": "END_OF_SHIFT", "leakage": "TARGET_LEAKAGE", "desc": "Actual effluent loss (kg)"},
    {"name": "mass_balance_closure_pct", "stage": "END_OF_SHIFT", "leakage": "TARGET_LEAKAGE", "desc": "Mass balance closure %"}
]

STAGE_ORDER = ["PRE_SHIFT", "SHIFT_START", "15_MINUTES", "30_MINUTES", "60_MINUTES", "120_MINUTES", "END_OF_SHIFT"]

def get_features_for_stage(stage: str = "15_MINUTES") -> List[str]:
    """Returns list of all leakage-safe features available up to the given stage."""
    if stage not in STAGE_ORDER:
        stage = "15_MINUTES"
    max_idx = STAGE_ORDER.index(stage)
    allowed_stages = STAGE_ORDER[:max_idx + 1]

    return [
        f["name"] for f in FEATURE_DEFINITIONS
        if f["stage"] in allowed_stages and f["leakage"] == "SAFE"
    ]

def get_all_safe_features() -> List[str]:
    """Returns all features classified as SAFE."""
    return [f["name"] for f in FEATURE_DEFINITIONS if f["leakage"] == "SAFE"]

def is_feature_leakage_safe(feature_name: str) -> bool:
    """Checks whether a feature is safe for training and live inference."""
    for f in FEATURE_DEFINITIONS:
        if f["name"] == feature_name:
            return f["leakage"] == "SAFE"
    return False
