"""
target_audit.py — Target Distribution Audit & Operating Regime Segmentation
Computes target percentiles, populates ml_data_quality_audit, and provides filtered data regimes.
"""

import numpy as np
import pandas as pd
from sqlalchemy import text
try:
    from app.database import engine
except ImportError:
    from backend.app.database import engine

def ensure_data_quality_audit_table():
    """Creates ml_data_quality_audit table in MySQL."""
    create_sql = """
    CREATE TABLE IF NOT EXISTS `ml_data_quality_audit` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `canonical_shift_id` VARCHAR(100) UNIQUE NOT NULL,
        `plant_id` VARCHAR(50) NOT NULL,
        `date` DATE NOT NULL,
        `shift` VARCHAR(50) NOT NULL,
        `produced_bromine` DOUBLE,
        `available_bromine` DOUBLE,
        `chlorine_consumption` DOUBLE,
        `actual_recovery_pct` DOUBLE,
        `data_quality_status` VARCHAR(50) NOT NULL,
        `operating_regime` VARCHAR(50) NOT NULL,
        `is_extreme_value` TINYINT DEFAULT 0,
        `is_physically_possible` TINYINT DEFAULT 1,
        `is_startup_shutdown` TINYINT DEFAULT 0,
        `is_possible_carryover` TINYINT DEFAULT 0,
        `audit_reason` VARCHAR(255),
        `requires_engineering_review` TINYINT DEFAULT 0,
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_regime (`operating_regime`),
        INDEX idx_status (`data_quality_status`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    with engine.connect() as conn:
        conn.execute(text(create_sql))
        conn.commit()

def run_data_quality_audit():
    """Performs full audit on all shift records and populates ml_data_quality_audit."""
    ensure_data_quality_audit_table()
    
    with engine.connect() as conn:
        df = pd.read_sql("""
            SELECT 
                canonical_shift_id, plant_id, date, shift, shift_num,
                hpl_base_br2_kg, available_bromine, chlorine_consumption,
                bittern_consumption, bittern_gpl, effluent_loss,
                prev_shift_produced_br2, prev_shift_available_br2,
                rolling_3_shift_produced_br2, is_possible_inventory_carryover
            FROM `bromine_ml_production_dataset`
            ORDER BY plant_id, date, shift_num
        """, conn)
        
    records = []
    for _, row in df.iterrows():
        prod = float(row['hpl_base_br2_kg'] or 0.0)
        avail = float(row['available_bromine'] or 0.0)
        cl2 = float(row['chlorine_consumption'] or 0.0)
        rec = (prod / (avail + 1e-6)) * 100.0 if avail > 0 else 0.0
        
        # Determine classification
        status = "VALID_OPERATION"
        regime = "STEADY_STATE"
        is_extreme = 0
        is_phys = 1
        is_shutdown = 0
        is_carryover = 0
        requires_review = 0
        reason = "Normal steady-state operating shift"
        
        # 1. Totalizer Glitch / Negative Rollover
        if prod < 0 or avail < 0 or cl2 < 0:
            status = "DATA_ANOMALY"
            regime = "DATA_ANOMALY"
            is_extreme = 1
            is_phys = 0
            requires_review = 1
            reason = "Negative meter rollover / sensor communication error"
            
        # 2. Cumulative Lifetime Meter Spike (> 50,000 kg)
        elif prod > 50000.0 or avail > 500000.0:
            status = "DATA_ANOMALY"
            regime = "DATA_ANOMALY"
            is_extreme = 1
            is_phys = 0
            requires_review = 1
            reason = "Cumulative DCS totalizer logged directly instead of delta production"
            
        # 3. Startup / Shutdown (Zero feed or zero production)
        elif prod == 0.0 or avail == 0.0:
            status = "STARTUP_SHUTDOWN"
            regime = "STARTUP_SHUTDOWN"
            is_shutdown = 1
            reason = "Plant shutdown / zero bittern feed interval"
            
        # 4. Inventory Carryover Triplet / Extreme Recovery (> 70%)
        elif rec > 70.0 or row['is_possible_inventory_carryover'] == 1:
            status = "POSSIBLE_CARRYOVER"
            regime = "CARRYOVER"
            is_carryover = 1
            reason = "Intermediate tank drainage / shift handover carryover spike"
            
        # 5. Normal Steady State
        else:
            status = "VALID_OPERATION"
            regime = "STEADY_STATE"
            reason = "Normal balanced steady-state operating shift"
            
        records.append({
            "canonical_shift_id": row['canonical_shift_id'],
            "plant_id": row['plant_id'],
            "date": str(row['date']),
            "shift": row['shift'],
            "produced_bromine": prod,
            "available_bromine": avail,
            "chlorine_consumption": cl2,
            "actual_recovery_pct": round(rec, 2),
            "data_quality_status": status,
            "operating_regime": regime,
            "is_extreme_value": is_extreme,
            "is_physically_possible": is_phys,
            "is_startup_shutdown": is_shutdown,
            "is_possible_carryover": is_carryover,
            "audit_reason": reason,
            "requires_engineering_review": requires_review
        })
        
    df_audit = pd.DataFrame(records)
    
    with engine.connect() as conn:
        conn.execute(text("TRUNCATE TABLE `ml_data_quality_audit`"))
        df_audit.to_sql('ml_data_quality_audit', conn, if_exists='append', index=False)
        conn.commit()
        
    regime_counts = df_audit['operating_regime'].value_counts().to_dict()
    return {
        "status": "success",
        "total_audited": len(df_audit),
        "regimes": regime_counts
    }

def get_target_distribution_stats(plant_filter="ALL"):
    """Calculates percentiles and distribution statistics on audited records."""
    ensure_data_quality_audit_table()
    with engine.connect() as conn:
        q = "SELECT produced_bromine, operating_regime, plant_id FROM `ml_data_quality_audit`"
        if plant_filter != "ALL":
            q += f" WHERE plant_id = '{plant_filter}'"
        df = pd.read_sql(q, conn)
        
    if len(df) == 0:
        run_data_quality_audit()
        with engine.connect() as conn:
            df = pd.read_sql(q, conn)
            
    # Calculate across all audited and across steady state
    all_prod = df[df['operating_regime'] != 'DATA_ANOMALY']['produced_bromine'].values
    steady_prod = df[df['operating_regime'] == 'STEADY_STATE']['produced_bromine'].values
    
    pcts = [1, 5, 25, 50, 75, 90, 95, 99, 99.5, 99.9]
    all_pct_dict = {f"p{p}": round(float(np.percentile(all_prod, p)), 2) for p in pcts} if len(all_prod) > 0 else {}
    steady_pct_dict = {f"p{p}": round(float(np.percentile(steady_prod, p)), 2) for p in pcts} if len(steady_prod) > 0 else {}
    
    regime_counts = df['operating_regime'].value_counts().to_dict()
    
    return {
        "plant_filter": plant_filter,
        "total_records": len(df),
        "regime_counts": regime_counts,
        "all_valid_stats": {
            "count": len(all_prod),
            "mean_kg": round(float(all_prod.mean()), 2) if len(all_prod) > 0 else 0,
            "std_kg": round(float(all_prod.std()), 2) if len(all_prod) > 0 else 0,
            "min_kg": round(float(all_prod.min()), 2) if len(all_prod) > 0 else 0,
            "max_kg": round(float(all_prod.max()), 2) if len(all_prod) > 0 else 0,
            "percentiles": all_pct_dict
        },
        "steady_state_stats": {
            "count": len(steady_prod),
            "mean_kg": round(float(steady_prod.mean()), 2) if len(steady_prod) > 0 else 0,
            "std_kg": round(float(steady_prod.std()), 2) if len(steady_prod) > 0 else 0,
            "min_kg": round(float(steady_prod.min()), 2) if len(steady_prod) > 0 else 0,
            "max_kg": round(float(steady_prod.max()), 2) if len(steady_prod) > 0 else 0,
            "percentiles": steady_pct_dict
        }
    }
