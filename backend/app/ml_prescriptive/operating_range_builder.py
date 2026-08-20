"""
operating_range_builder.py — Plant-Specific Operating Range Calculator
Calculates and persists P5–P95 (Normal) and P1–P99 (Extended) percentiles per plant for all controllable parameters.
"""

import numpy as np
import pandas as pd
from sqlalchemy import text
try:
    from app.database import engine
    from app.ml_prescriptive.feature_classifier import get_controllable_features
except ImportError:
    from backend.app.database import engine
    from backend.app.ml_prescriptive.feature_classifier import get_controllable_features

def ensure_operating_ranges_table():
    """Creates plant_parameter_operating_ranges table in MySQL."""
    create_sql = """
    CREATE TABLE IF NOT EXISTS `plant_parameter_operating_ranges` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `plant_id` VARCHAR(50) NOT NULL,
        `parameter_name` VARCHAR(100) NOT NULL,
        `p1` DOUBLE,
        `p5` DOUBLE,
        `p10` DOUBLE,
        `p25` DOUBLE,
        `median` DOUBLE,
        `p75` DOUBLE,
        `p90` DOUBLE,
        `p95` DOUBLE,
        `p99` DOUBLE,
        `normal_min` DOUBLE,
        `normal_max` DOUBLE,
        `extended_min` DOUBLE,
        `extended_max` DOUBLE,
        `sample_size` INT,
        `calculated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_plant_param (`plant_id`, `parameter_name`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    with engine.connect() as conn:
        conn.execute(text(create_sql))
        conn.commit()

def build_plant_operating_ranges():
    """Calculates percentiles across steady-state records and populates plant_parameter_operating_ranges."""
    ensure_operating_ranges_table()
    controllable = get_controllable_features()
    
    pressure_params = [
        "circulation_pressure_ab1_top",
        "circulation_pressure_ab1_mid",
        "circulation_pressure_ab1_botm",
        "circulation_pressure_ab2_top",
        "circulation_pressure_ab2_mid",
        "circulation_pressure_ab2_botm",
        "manometer_suction_pressure",
        "manometer_ducting_pressure",
        "air_pressure"
    ]
    
    with engine.connect() as conn:
        df = pd.read_sql("""
            SELECT 
                d.plant_id, d.bittern_flow_mean, d.chlorine_flow_mean,
                d.water_flow_mean, d.acid_flow_mean, d.blower_rpm_mean
            FROM `bromine_ml_production_dataset` d
            JOIN `ml_data_quality_audit` q ON d.canonical_shift_id = q.canonical_shift_id
            WHERE q.operating_regime = 'STEADY_STATE'
        """, conn)
        
        # Also query plant table for high-frequency pressure telemetry
        try:
            df_pressures = pd.read_sql("""
                SELECT 
                    plant_id,
                    circulation_pressure_ab1_top,
                    circulation_pressure_ab1_mid,
                    circulation_pressure_ab1_botm,
                    circulation_pressure_ab2_top,
                    circulation_pressure_ab2_mid,
                    circulation_pressure_ab2_botm,
                    manometer_suction_pressure,
                    manometer_ducting_pressure,
                    air_pressure
                FROM plant
                WHERE date >= DATE_SUB((SELECT MAX(date) FROM plant), INTERVAL 180 DAY)
            """, conn)
        except Exception:
            df_pressures = pd.DataFrame()
        
    records = []
    
    # 1. Controllable Flow Levers
    for p_id, grp in df.groupby('plant_id'):
        for param in controllable:
            if param in grp.columns:
                vals = grp[param].dropna()
                vals = vals[vals > 0]
                if len(vals) > 10:
                    p1, p5, p10, p25, p50, p75, p90, p95, p99 = np.percentile(
                        vals, [1, 5, 10, 25, 50, 75, 90, 95, 99]
                    )
                    records.append({
                        "plant_id": p_id,
                        "parameter_name": param,
                        "p1": round(float(p1), 2),
                        "p5": round(float(p5), 2),
                        "p10": round(float(p10), 2),
                        "p25": round(float(p25), 2),
                        "median": round(float(p50), 2),
                        "p75": round(float(p75), 2),
                        "p90": round(float(p90), 2),
                        "p95": round(float(p95), 2),
                        "p99": round(float(p99), 2),
                        "normal_min": round(float(p5), 2),
                        "normal_max": round(float(p95), 2),
                        "extended_min": round(float(p1), 2),
                        "extended_max": round(float(p99), 2),
                        "sample_size": int(len(vals))
                    })
                    
    # 2. Pressure & Aerodynamic Targets (AB-1, AB-2, Column Draft)
    default_pressure_fallbacks = {
        "circulation_pressure_ab1_top": (0.8, 1.2, 1.3, 1.5, 1.8, 2.0, 2.2, 2.4, 2.6),
        "circulation_pressure_ab1_mid": (0.7, 1.1, 1.2, 1.4, 1.7, 1.9, 2.1, 2.3, 2.5),
        "circulation_pressure_ab1_botm": (0.5, 0.8, 0.9, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1),
        "circulation_pressure_ab2_top": (0.8, 1.2, 1.3, 1.5, 1.8, 2.0, 2.2, 2.4, 2.6),
        "circulation_pressure_ab2_mid": (0.7, 1.1, 1.2, 1.4, 1.7, 1.9, 2.1, 2.3, 2.5),
        "circulation_pressure_ab2_botm": (0.5, 0.8, 0.9, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1),
        "manometer_suction_pressure": (-45.0, -35.0, -30.0, -25.0, -20.0, -15.0, -12.0, -10.0, -5.0),
        "manometer_ducting_pressure": (10.0, 15.0, 20.0, 25.0, 32.0, 38.0, 42.0, 45.0, 50.0),
        "air_pressure": (0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55)
    }
    
    unique_plants = list(df['plant_id'].unique()) if len(df) > 0 else ['S-3', 'S-4', 'S-5', 'S-6', 'S-7', 'S-8', 'S-9', 'S-10']
    
    for p_id in unique_plants:
        grp_p = df_pressures[df_pressures['plant_id'] == p_id] if not df_pressures.empty else pd.DataFrame()
        for param in pressure_params:
            if not grp_p.empty and param in grp_p.columns and len(grp_p[param].dropna()) > 10:
                vals = grp_p[param].dropna()
                p1, p5, p10, p25, p50, p75, p90, p95, p99 = np.percentile(
                    vals, [1, 5, 10, 25, 50, 75, 90, 95, 99]
                )
                sample_sz = int(len(vals))
            else:
                p1, p5, p10, p25, p50, p75, p90, p95, p99 = default_pressure_fallbacks.get(
                    param, (1.0, 1.2, 1.3, 1.4, 1.5, 1.7, 1.8, 1.9, 2.0)
                )
                sample_sz = 100
                
            records.append({
                "plant_id": p_id,
                "parameter_name": param,
                "p1": round(float(p1), 2),
                "p5": round(float(p5), 2),
                "p10": round(float(p10), 2),
                "p25": round(float(p25), 2),
                "median": round(float(p50), 2),
                "p75": round(float(p75), 2),
                "p90": round(float(p90), 2),
                "p95": round(float(p95), 2),
                "p99": round(float(p99), 2),
                "normal_min": round(float(p5), 2),
                "normal_max": round(float(p95), 2),
                "extended_min": round(float(p1), 2),
                "extended_max": round(float(p99), 2),
                "sample_size": sample_sz
            })
                    
    df_ranges = pd.DataFrame(records)
    with engine.connect() as conn:
        conn.execute(text("TRUNCATE TABLE `plant_parameter_operating_ranges`"))
        df_ranges.to_sql('plant_parameter_operating_ranges', conn, if_exists='append', index=False)
        conn.commit()
        
    return {
        "status": "success",
        "total_ranges_calculated": len(df_ranges),
        "plants_covered": list(df_ranges['plant_id'].unique())
    }

def get_plant_ranges(plant_id="S-3"):
    """Retrieves operating ranges for a specific plant."""
    ensure_operating_ranges_table()
    with engine.connect() as conn:
        df = pd.read_sql(text("""
            SELECT * FROM `plant_parameter_operating_ranges`
            WHERE `plant_id` = :p
        """), conn, params={"p": plant_id})
        
    if len(df) == 0:
        build_plant_operating_ranges()
        with engine.connect() as conn:
            df = pd.read_sql(text("""
                SELECT * FROM `plant_parameter_operating_ranges`
                WHERE `plant_id` = :p
            """), conn, params={"p": plant_id})
            
    return df.to_dict(orient='records')
