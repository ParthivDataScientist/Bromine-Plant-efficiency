"""
feature_classifier.py — Feature Control Classification & Engineering Validation Gate
Categorizes parameters into CONTROLLABLE, CONTEXTUAL, FORBIDDEN, or REQUIRES_ENGINEERING_REVIEW.
"""

from sqlalchemy import text
try:
    from app.database import engine
except ImportError:
    from backend.app.database import engine

FEATURE_CONTROL_DEFINITIONS = [
    # 1. VALIDATED CONTROLLABLE (Adjustable by Plant Operator)
    {"name": "chlorine_flow_mean", "cat": "CONTROLLABLE", "status": "VALIDATED_CONTROLLABLE", "optimizable": 1, "plant_spec": 1, "desc": "Reaction chlorine gas flow rate (kg/h)"},
    {"name": "bittern_flow_mean", "cat": "CONTROLLABLE", "status": "VALIDATED_CONTROLLABLE", "optimizable": 1, "plant_spec": 1, "desc": "Bittern feed hydraulic flow rate (m3/h)"},
    {"name": "water_flow_mean", "cat": "CONTROLLABLE", "status": "VALIDATED_CONTROLLABLE", "optimizable": 1, "plant_spec": 1, "desc": "Process absorption water flow rate (m3/h)"},
    {"name": "acid_flow_mean", "cat": "CONTROLLABLE", "status": "VALIDATED_CONTROLLABLE", "optimizable": 1, "plant_spec": 1, "desc": "Sulfuric acid dosing rate (kg/h)"},
    {"name": "blower_rpm_mean", "cat": "CONTROLLABLE", "status": "VALIDATED_CONTROLLABLE", "optimizable": 1, "plant_spec": 1, "desc": "Air blower rotation speed (RPM)"},
    
    # 2. CONTEXTUAL (Fixed during optimization)
    {"name": "plant_id", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 0, "desc": "Operating plant identifier"},
    {"name": "bittern_gpl", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 1, "desc": "Feed raw bittern bromine concentration (g/L)"},
    {"name": "available_bromine", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 1, "desc": "Total incoming feed bromine (kg)"},
    {"name": "bittern_consumption", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 1, "desc": "Planned total bittern feed volume (m3)"},
    {"name": "month", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 0, "desc": "Operating month (1-12)"},
    {"name": "quarter", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 0, "desc": "Operating fiscal quarter (1-4)"},
    {"name": "season", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 0, "desc": "Operational weather season"},
    {"name": "shift_num", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 0, "desc": "Shift number (1, 2, 3)"},
    {"name": "prev_shift_produced_br2", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 1, "desc": "Shift N-1 Produced Br2 (kg)"},
    {"name": "prev_shift_available_br2", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 1, "desc": "Shift N-1 Available Br2 (kg)"},
    {"name": "prev_shift_recovery_pct", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 1, "desc": "Shift N-1 Recovery %"},
    {"name": "rolling_3_shift_produced_br2", "cat": "CONTEXTUAL", "status": "CONTEXT_ONLY", "optimizable": 0, "plant_spec": 1, "desc": "Rolling 3-shift historical mean production (kg)"},
    
    # 3. ABSORPTION & COLUMN AERODYNAMICS TARGET SETPOINTS (Advisory Targets)
    {"name": "circulation_pressure_ab1_top", "cat": "ABSORPTION_PRESSURE_SETPOINT", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "AB-1 top distributor circulation spray pressure (kg/cm2)"},
    {"name": "circulation_pressure_ab1_mid", "cat": "ABSORPTION_PRESSURE_SETPOINT", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "AB-1 middle packing circulation spray pressure (kg/cm2)"},
    {"name": "circulation_pressure_ab1_botm", "cat": "ABSORPTION_PRESSURE_SETPOINT", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "AB-1 bottom circulation pump pressure (kg/cm2)"},
    {"name": "circulation_pressure_ab2_top", "cat": "ABSORPTION_PRESSURE_SETPOINT", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "AB-2 top distributor circulation spray pressure (kg/cm2)"},
    {"name": "circulation_pressure_ab2_mid", "cat": "ABSORPTION_PRESSURE_SETPOINT", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "AB-2 middle packing circulation spray pressure (kg/cm2)"},
    {"name": "circulation_pressure_ab2_botm", "cat": "ABSORPTION_PRESSURE_SETPOINT", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "AB-2 bottom circulation pump pressure (kg/cm2)"},
    {"name": "manometer_suction_pressure", "cat": "AERODYNAMICS", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "Column manometer suction draft pressure (mmWC)"},
    {"name": "manometer_ducting_pressure", "cat": "AERODYNAMICS", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "Blower ducting manometer pressure (mmWC)"},
    {"name": "air_pressure", "cat": "AERODYNAMICS", "status": "ADVISORY_SETPOINT", "optimizable": 0, "plant_spec": 1, "desc": "Air blower delivery pressure (kg/cm2)"},

    # 4. REQUIRES ENGINEERING REVIEW (Sensors not directly set by manual valve)
    {"name": "bittern_temp_mean", "cat": "SENSOR_OBSERVATION", "status": "REQUIRES_ENGINEERING_REVIEW", "optimizable": 0, "plant_spec": 1, "desc": "Process temperature (ambient / pre-heater dependent)"},
    {"name": "ph_1_mean", "cat": "SENSOR_OBSERVATION", "status": "REQUIRES_ENGINEERING_REVIEW", "optimizable": 0, "plant_spec": 1, "desc": "Reaction column pH (indirectly governed by acid & bittern flow)"},
    {"name": "ph_2_mean", "cat": "SENSOR_OBSERVATION", "status": "REQUIRES_ENGINEERING_REVIEW", "optimizable": 0, "plant_spec": 1, "desc": "Stripping column pH"},
    {"name": "suction_pres_mean", "cat": "SENSOR_OBSERVATION", "status": "REQUIRES_ENGINEERING_REVIEW", "optimizable": 0, "plant_spec": 1, "desc": "Column manometer suction pressure (mmWC)"},
    
    # 5. FORBIDDEN (Target & post-shift measurements)
    {"name": "hpl_base_br2_kg", "cat": "FORBIDDEN", "status": "FORBIDDEN", "optimizable": 0, "plant_spec": 1, "desc": "Target variable to maximize (cannot be changed directly)"},
    {"name": "production_recovery_pct", "cat": "FORBIDDEN", "status": "FORBIDDEN", "optimizable": 0, "plant_spec": 1, "desc": "Derived KPI (cannot be manipulated directly)"},
    {"name": "effluent_loss", "cat": "FORBIDDEN", "status": "FORBIDDEN", "optimizable": 0, "plant_spec": 1, "desc": "End of shift effluent loss measurement"},
    {"name": "mass_balance_closure_pct", "cat": "FORBIDDEN", "status": "FORBIDDEN", "optimizable": 0, "plant_spec": 1, "desc": "End of shift closure percentage"}
]

def ensure_feature_control_registry_table():
    """Creates and populates ml_feature_control_registry in MySQL."""
    create_sql = """
    CREATE TABLE IF NOT EXISTS `ml_feature_control_registry` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `feature_name` VARCHAR(100) UNIQUE NOT NULL,
        `feature_category` VARCHAR(50) NOT NULL,
        `validation_status` VARCHAR(50) NOT NULL,
        `is_optimizable` TINYINT DEFAULT 0,
        `plant_specific` TINYINT DEFAULT 1,
        `description` VARCHAR(255),
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    with engine.connect() as conn:
        conn.execute(text(create_sql))
        conn.execute(text("TRUNCATE TABLE `ml_feature_control_registry`"))
        for f in FEATURE_CONTROL_DEFINITIONS:
            conn.execute(text("""
                INSERT INTO `ml_feature_control_registry` (feature_name, feature_category, validation_status, is_optimizable, plant_specific, description)
                VALUES (:name, :cat, :status, :optimizable, :plant_spec, :desc)
            """), f)
        conn.commit()

def get_controllable_features():
    """Returns list of validated controllable parameter names."""
    return [f["name"] for f in FEATURE_CONTROL_DEFINITIONS if f["status"] == "VALIDATED_CONTROLLABLE"]
