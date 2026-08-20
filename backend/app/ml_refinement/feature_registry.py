"""
feature_registry.py — Temporal Feature Availability Registry
Classifies every feature by its exact availability timestamp during shift operations.
"""

from sqlalchemy import text
try:
    from app.database import engine
except ImportError:
    from backend.app.database import engine

FEATURE_STAGE_DEFINITIONS = [
    # PRE_SHIFT / SHIFT_START (Model A: Shift Planning)
    {"name": "plant_id", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Plant identifier"},
    {"name": "month", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Calendar month (1-12)"},
    {"name": "quarter", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Fiscal quarter (1-4)"},
    {"name": "season", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Operational season"},
    {"name": "shift_num", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift number (1, 2, 3)"},
    {"name": "prev_shift_produced_br2", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift N-1 Produced Br2 (kg)"},
    {"name": "prev_shift_available_br2", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift N-1 Available Br2 (kg)"},
    {"name": "prev_shift_recovery_pct", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift N-1 Recovery %"},
    {"name": "prev_shift_bittern_consumption", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Shift N-1 Bittern (m3)"},
    {"name": "rolling_2_shift_produced_br2", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Past 2 shifts mean production (kg)"},
    {"name": "rolling_3_shift_produced_br2", "stage": "PRE_SHIFT", "leakage": "SAFE", "desc": "Past 3 shifts mean production (kg)"},
    
    {"name": "bittern_gpl", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Initial laboratory bittern GPL test (g/L)"},
    {"name": "bittern_consumption", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Planned/initial shift bittern volume (m3)"},
    {"name": "available_bromine", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Planned feed available bromine (kg)"},
    {"name": "chlorine_consumption", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Planned/initial shift chlorine (kg)"},
    {"name": "bromine_from_chlorine_limit", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Initial Cl2 stoichiometric limit (kg)"},
    {"name": "theoretical_chemical_max", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Initial chemical ceiling MIN(Avail, Cl2 limit)"},
    {"name": "chlorine_to_available_ratio", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Initial Cl2 / Available Br2 ratio"},
    {"name": "bittern_gpl_x_consumption", "stage": "SHIFT_START", "leakage": "SAFE", "desc": "Bittern GPL * Bittern Volume"},
    
    # 15_MINUTES Checkpoint (Model B: Live 15m)
    {"name": "bittern_flow_mean_15m", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean bittern flow during first 15 mins (m3/h)"},
    {"name": "chlorine_flow_mean_15m", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean chlorine flow during first 15 mins (kg/h)"},
    {"name": "bittern_temp_mean_15m", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean bittern temp during first 15 mins (deg C)"},
    {"name": "ph_1_mean_15m", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean reaction pH-1 during first 15 mins"},
    {"name": "blower_rpm_mean_15m", "stage": "15_MINUTES", "leakage": "SAFE", "desc": "Mean blower RPM during first 15 mins"},
    
    # 30_MINUTES Checkpoint (Model B: Live 30m)
    {"name": "bittern_flow_mean_30m", "stage": "30_MINUTES", "leakage": "SAFE", "desc": "Mean bittern flow during first 30 mins (m3/h)"},
    {"name": "chlorine_flow_mean_30m", "stage": "30_MINUTES", "leakage": "SAFE", "desc": "Mean chlorine flow during first 30 mins (kg/h)"},
    {"name": "bittern_temp_mean_30m", "stage": "30_MINUTES", "leakage": "SAFE", "desc": "Mean bittern temp during first 30 mins (deg C)"},
    {"name": "ph_1_mean_30m", "stage": "30_MINUTES", "leakage": "SAFE", "desc": "Mean reaction pH-1 during first 30 mins"},
    {"name": "blower_rpm_mean_30m", "stage": "30_MINUTES", "leakage": "SAFE", "desc": "Mean blower RPM during first 30 mins"},
    
    # 60_MINUTES Checkpoint (Model B: Live 60m)
    {"name": "bittern_flow_mean_60m", "stage": "60_MINUTES", "leakage": "SAFE", "desc": "Mean bittern flow during first 60 mins (m3/h)"},
    {"name": "chlorine_flow_mean_60m", "stage": "60_MINUTES", "leakage": "SAFE", "desc": "Mean chlorine flow during first 60 mins (kg/h)"},
    {"name": "bittern_temp_mean_60m", "stage": "60_MINUTES", "leakage": "SAFE", "desc": "Mean bittern temp during first 60 mins (deg C)"},
    {"name": "ph_1_mean_60m", "stage": "60_MINUTES", "leakage": "SAFE", "desc": "Mean reaction pH-1 during first 60 mins"},
    {"name": "blower_rpm_mean_60m", "stage": "60_MINUTES", "leakage": "SAFE", "desc": "Mean blower RPM during first 60 mins"},
    
    # 120_MINUTES Checkpoint (Model B: Live 120m)
    {"name": "bittern_flow_mean_120m", "stage": "120_MINUTES", "leakage": "SAFE", "desc": "Mean bittern flow during first 120 mins (m3/h)"},
    {"name": "chlorine_flow_mean_120m", "stage": "120_MINUTES", "leakage": "SAFE", "desc": "Mean chlorine flow during first 120 mins (kg/h)"},
    {"name": "bittern_temp_mean_120m", "stage": "120_MINUTES", "leakage": "SAFE", "desc": "Mean bittern temp during first 120 mins (deg C)"},
    {"name": "ph_1_mean_120m", "stage": "120_MINUTES", "leakage": "SAFE", "desc": "Mean reaction pH-1 during first 120 mins"},
    {"name": "blower_rpm_mean_120m", "stage": "120_MINUTES", "leakage": "SAFE", "desc": "Mean blower RPM during first 120 mins"},
    
    # END_OF_SHIFT (Target & Diagnostics only)
    {"name": "hpl_base_br2_kg", "stage": "END_OF_SHIFT", "leakage": "PRIMARY_TARGET", "desc": "Actual final Produced Bromine (kg)"},
    {"name": "effluent_loss", "stage": "END_OF_SHIFT", "leakage": "TARGET_LEAKAGE", "desc": "Actual effluent bromine loss (kg)"},
    {"name": "mass_balance_closure_pct", "stage": "END_OF_SHIFT", "leakage": "TARGET_LEAKAGE", "desc": "End of shift mass closure %"}
]

def ensure_feature_registry_table():
    """Creates and populates feature_availability_registry in MySQL."""
    create_sql = """
    CREATE TABLE IF NOT EXISTS `feature_availability_registry` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `feature_name` VARCHAR(100) UNIQUE NOT NULL,
        `availability_stage` VARCHAR(50) NOT NULL,
        `target_leakage_status` VARCHAR(50) NOT NULL,
        `description` VARCHAR(255)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    with engine.connect() as conn:
        conn.execute(text(create_sql))
        conn.execute(text("TRUNCATE TABLE `feature_availability_registry`"))
        for f in FEATURE_STAGE_DEFINITIONS:
            conn.execute(text("""
                INSERT INTO `feature_availability_registry` (feature_name, availability_stage, target_leakage_status, description)
                VALUES (:name, :stage, :leakage, :desc)
            """), f)
        conn.commit()

def get_allowed_features_for_stage(stage="PRE_SHIFT"):
    """Returns list of features allowed up to a specific temporal stage."""
    stages_order = ["PRE_SHIFT", "SHIFT_START", "15_MINUTES", "30_MINUTES", "60_MINUTES", "120_MINUTES"]
    if stage not in stages_order:
        stage = "PRE_SHIFT"
        
    allowed_stages = stages_order[:stages_order.index(stage) + 1]
    return [f["name"] for f in FEATURE_STAGE_DEFINITIONS if f["stage"] in allowed_stages and f["leakage"] == "SAFE"]
