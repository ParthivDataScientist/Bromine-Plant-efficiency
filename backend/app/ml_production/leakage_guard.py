"""
leakage_guard.py — Target Leakage Prevention & Feature Classification
Ensures that zero features derived from actual produced bromine or mass balance closure are used as model inputs.
"""

# Categorization of all candidate features
FEATURE_REGISTRY = {
    # Group A: Raw Material Inputs (SAFE)
    "bittern_consumption": {"group": "RAW_MATERIAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Bittern feed volume (m3)"},
    "bittern_gpl": {"group": "RAW_MATERIAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Bittern bromine concentration (g/L)"},
    "available_bromine": {"group": "RAW_MATERIAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Total bromine entering with feed (kg)"},
    "chlorine_consumption": {"group": "RAW_MATERIAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Chlorine mass consumed (kg)"},
    "acid_consumption": {"group": "RAW_MATERIAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Sulfuric acid consumed (kg)"},
    "so2_consumption": {"group": "RAW_MATERIAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "SO2 consumed (kg)"},
    "process_water_consumption": {"group": "RAW_MATERIAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Process water volume (m3)"},
    "wash_water_consumption": {"group": "RAW_MATERIAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Wash water volume (m3)"},
    
    # Group B: 15-Minute Process Telemetry Aggregates (SAFE)
    "bittern_flow_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean bittern flow (m3/h)"},
    "bittern_flow_std": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Bittern flow volatility (std)"},
    "chlorine_flow_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean chlorine flow (kg/h)"},
    "chlorine_flow_std": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Chlorine flow volatility (std)"},
    "water_flow_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean water flow (m3/h)"},
    "acid_flow_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean acid flow (kg/h)"},
    "bittern_temp_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean bittern process temp (deg C)"},
    "ph_1_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean reaction pH-1"},
    "ph_2_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean stripping pH-2"},
    "blower_rpm_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean blower RPM"},
    "suction_pres_mean": {"group": "PROCESS_TELEMETRY", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean suction pressure (mmWC)"},
    
    # Group C: Engineered Ratios (SAFE)
    "chlorine_to_available_ratio": {"group": "ENGINEERED_RATIO", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Cl2 consumed / Available Br2"},
    "bittern_gpl_x_consumption": {"group": "ENGINEERED_RATIO", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Bittern GPL * Bittern Consumption"},
    "chlorine_to_bittern_ratio": {"group": "ENGINEERED_RATIO", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Cl2 / Bittern Consumption"},
    "water_to_bittern_ratio": {"group": "ENGINEERED_RATIO", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Water / Bittern Consumption"},
    "acid_to_bittern_ratio": {"group": "ENGINEERED_RATIO", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Acid / Bittern Consumption"},
    
    # Group D: Physics-Informed Pre-Prediction Features (SAFE)
    "bromine_from_chlorine_limit": {"group": "PHYSICS_PRE_PREDICTION", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Cl2 * 2.2538 (kg Br2 limit)"},
    "theoretical_chemical_max": {"group": "PHYSICS_PRE_PREDICTION", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "MIN(Available Br2, Cl2 Limit)"},
    
    # Group E: Safe Time & Historical Lags (SAFE - strictly past shifts)
    "prev_shift_produced_br2": {"group": "HISTORICAL_LAG", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Shift N-1 Produced Br2 (kg)"},
    "prev_shift_available_br2": {"group": "HISTORICAL_LAG", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Shift N-1 Available Br2 (kg)"},
    "prev_shift_recovery_pct": {"group": "HISTORICAL_LAG", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Shift N-1 Recovery %"},
    "prev_shift_bittern_consumption": {"group": "HISTORICAL_LAG", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Shift N-1 Bittern (m3)"},
    "rolling_2_shift_produced_br2": {"group": "HISTORICAL_LAG", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean production of past 2 shifts"},
    "rolling_3_shift_produced_br2": {"group": "HISTORICAL_LAG", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Mean production of past 3 shifts"},
    "month": {"group": "TEMPORAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Month of year (1-12)"},
    "shift_num": {"group": "TEMPORAL", "leakage_status": "SAFE_PRE_PREDICTION", "desc": "Shift number (1, 2, 3)"},
    
    # FORBIDDEN TARGET-LEAKAGE FEATURES (STRICTLY PROHIBITED AS MODEL INPUT)
    "hpl_base_br2_kg": {"group": "TARGET", "leakage_status": "PRIMARY_TARGET", "desc": "Target variable to predict"},
    "production_recovery_pct": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Depends on current hpl_base_br2_kg"},
    "effluent_loss": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Effluent stream measured at end of shift"},
    "effluent_loss_pct": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Depends on effluent_loss"},
    "unaccounted_bromine": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Depends on current hpl_base_br2_kg"},
    "unaccounted_loss_pct": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Depends on current hpl_base_br2_kg"},
    "mass_balance_closure_pct": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Depends on current hpl_base_br2_kg"},
    "closure_status": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Depends on mass_balance_closure_pct"},
    "is_high_recovery_anomaly": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Depends on current recovery > 70%"},
    "is_possible_inventory_carryover": {"group": "LEAKAGE", "leakage_status": "TARGET_LEAKAGE", "desc": "Depends on current production spike"}
}

def get_safe_feature_names():
    """Returns list of verified leak-free input feature names."""
    return [k for k, v in FEATURE_REGISTRY.items() if v["leakage_status"] == "SAFE_PRE_PREDICTION"]

def validate_features_for_leakage(feature_list):
    """
    Checks requested feature list and raises ValueError if any target-leakage feature is detected.
    """
    leakage_detected = []
    for f in feature_list:
        meta = FEATURE_REGISTRY.get(f)
        if meta and meta["leakage_status"] in ("TARGET_LEAKAGE", "PRIMARY_TARGET"):
            leakage_detected.append(f)
        elif not meta and ("recovery" in f.lower() or "closure" in f.lower() or "unaccounted" in f.lower() or "effluent" in f.lower()):
            leakage_detected.append(f)
            
    if leakage_detected:
        raise ValueError(f"CRITICAL LEAKAGE DETECTED: The following features depend on current production and are prohibited: {leakage_detected}")
        
    return True
