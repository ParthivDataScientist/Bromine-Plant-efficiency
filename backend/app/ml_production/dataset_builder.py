"""
dataset_builder.py — Builds and populates bromine_ml_production_dataset (v2)
Aggregates plant_summary, 15-min sensor telemetry, leak-free physics features, and plant-isolated chronological lags.
"""

import numpy as np
import pandas as pd
from datetime import datetime
from sqlalchemy import text

try:
    from app.database import engine
    from app.ml_production.physics_constraint import STOICH_CL2_TO_BR2
except ImportError:
    from backend.app.database import engine
    from backend.app.ml_production.physics_constraint import STOICH_CL2_TO_BR2

def ensure_production_dataset_table():
    """Creates bromine_ml_production_dataset table in MySQL."""
    create_sql = """
    CREATE TABLE IF NOT EXISTS `bromine_ml_production_dataset` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `canonical_shift_id` VARCHAR(100) UNIQUE NOT NULL,
        `plant_id` VARCHAR(50) NOT NULL,
        `date` DATE NOT NULL,
        `shift` VARCHAR(50) NOT NULL,
        `shift_num` INT NOT NULL,
        
        -- Primary Target
        `hpl_base_br2_kg` DOUBLE,
        
        -- Raw Material Features
        `bittern_consumption` DOUBLE,
        `bittern_gpl` DOUBLE,
        `available_bromine` DOUBLE,
        `chlorine_consumption` DOUBLE,
        `acid_consumption` DOUBLE,
        `so2_consumption` DOUBLE,
        `process_water_consumption` DOUBLE,
        `wash_water_consumption` DOUBLE,
        
        -- 15-Min Process Aggregates
        `bittern_flow_mean` DOUBLE,
        `bittern_flow_std` DOUBLE,
        `bittern_flow_min` DOUBLE,
        `bittern_flow_max` DOUBLE,
        `chlorine_flow_mean` DOUBLE,
        `chlorine_flow_std` DOUBLE,
        `water_flow_mean` DOUBLE,
        `acid_flow_mean` DOUBLE,
        `bittern_temp_mean` DOUBLE,
        `ph_1_mean` DOUBLE,
        `ph_2_mean` DOUBLE,
        `blower_rpm_mean` DOUBLE,
        `suction_pres_mean` DOUBLE,
        
        -- Engineered Ratios
        `chlorine_to_available_ratio` DOUBLE,
        `bittern_gpl_x_consumption` DOUBLE,
        `chlorine_to_bittern_ratio` DOUBLE,
        `water_to_bittern_ratio` DOUBLE,
        `acid_to_bittern_ratio` DOUBLE,
        `month` INT,
        `quarter` INT,
        `season` VARCHAR(20),
        
        -- Physics Pre-Prediction Features
        `bromine_available_calculated` DOUBLE,
        `bromine_from_chlorine_limit` DOUBLE,
        `theoretical_chemical_max` DOUBLE,
        
        -- Safe Historical Lags (Strictly past shifts per plant)
        `prev_shift_produced_br2` DOUBLE,
        `prev_shift_available_br2` DOUBLE,
        `prev_shift_recovery_pct` DOUBLE,
        `prev_shift_bittern_consumption` DOUBLE,
        `rolling_2_shift_produced_br2` DOUBLE,
        `rolling_3_shift_produced_br2` DOUBLE,
        
        -- Post-Model Evaluation Segmentation Metadata (Forbidden as input)
        `is_valid` TINYINT DEFAULT 1,
        `is_high_recovery_anomaly` TINYINT DEFAULT 0,
        `is_possible_inventory_carryover` TINYINT DEFAULT 0,
        `closure_status` VARCHAR(50) DEFAULT 'GOOD_CLOSURE',
        `effluent_loss` DOUBLE,
        `actual_recovery_pct` DOUBLE,
        
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_plant_date (`plant_id`, `date`),
        INDEX idx_target (`hpl_base_br2_kg`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    with engine.connect() as conn:
        conn.execute(text("DROP TABLE IF EXISTS `bromine_ml_production_dataset`"))
        conn.execute(text(create_sql))
        conn.commit()

def norm_shift_num(s):
    s = str(s).strip().replace(" ", "").replace("_", "")
    if "1" in s or "A" in s.upper():
        return ("Shift 1", 1)
    elif "2" in s or "B" in s.upper():
        return ("Shift 2", 2)
    elif "3" in s or "C" in s.upper():
        return ("Shift 3", 3)
    return ("Shift 1", 1)

def get_season_from_month(m):
    if m in (12, 1, 2):
        return 'WINTER'
    elif m in (3, 4, 5):
        return 'SUMMER'
    elif m in (6, 7, 8):
        return 'MONSOON'
    else:
        return 'POST_MONSOON'

def build_production_dataset():
    """Builds and populates bromine_ml_production_dataset."""
    ensure_production_dataset_table()
    
    with engine.connect() as conn:
        print("[DATASET BUILDER] Loading plant_summary data...")
        df_ps = pd.read_sql("""
            SELECT 
                ps.id, ps.plant_id, ps.date, ps.shift,
                ps.available_bromine, ps.hpl_base_br2_kg, ps.effluent_loss,
                ps.bittern_consumption, ps.bittern_gpl, ps.chlorine_consumption,
                ps.acid_consumption, ps.so2_consumption, ps.process_water_consumption,
                ps.wash_water_consumption
            FROM plant_summary ps
            ORDER BY ps.plant_id, ps.date, ps.shift
        """, conn)
        
        print("[DATASET BUILDER] Loading 15-minute sensor telemetry...")
        df_sensors = pd.read_sql("""
            SELECT 
                plant_id, date, shift,
                AVG(bittern_flow) as bittern_flow_mean,
                STDDEV(bittern_flow) as bittern_flow_std,
                MIN(bittern_flow) as bittern_flow_min,
                MAX(bittern_flow) as bittern_flow_max,
                AVG(chlorine_flow) as chlorine_flow_mean,
                STDDEV(chlorine_flow) as chlorine_flow_std,
                AVG(water_flow) as water_flow_mean,
                AVG(acid_flow) as acid_flow_mean,
                AVG(bittern_temp) as bittern_temp_mean,
                AVG(ph_1) as ph_1_mean,
                AVG(ph_2) as ph_2_mean,
                AVG(blower_rpm) as blower_rpm_mean,
                AVG(manometer_suction_pressure) as suction_pres_mean
            FROM plant
            GROUP BY plant_id, date, shift
        """, conn)
        
    print(f"[DATASET BUILDER] plant_summary records: {len(df_ps)}, sensor shifts: {len(df_sensors)}")
    
    # Normalize shift strings
    df_ps[['shift_norm', 'shift_num']] = df_ps['shift'].apply(lambda s: pd.Series(norm_shift_num(s)))
    df_sensors[['shift_norm', 'shift_num']] = df_sensors['shift'].apply(lambda s: pd.Series(norm_shift_num(s)))
    
    # Deduplicate sensor telemetry on key
    df_sensors_dedup = df_sensors.drop_duplicates(subset=['plant_id', 'date', 'shift_norm']).copy()
    
    # Merge sensor aggregates
    df_merged = pd.merge(
        df_ps,
        df_sensors_dedup.drop(columns=['shift', 'shift_num']),
        on=['plant_id', 'date', 'shift_norm'],
        how='left'
    )
    
    # Sort strictly chronologically per plant
    df_merged['date_dt'] = pd.to_datetime(df_merged['date'])
    df_merged = df_merged.sort_values(by=['plant_id', 'date_dt', 'shift_num']).reset_index(drop=True)
    
    # Safe Lag Features (Strictly per plant, past shifts only)
    df_merged['prev_shift_produced_br2'] = df_merged.groupby('plant_id')['hpl_base_br2_kg'].shift(1)
    df_merged['prev_shift_available_br2'] = df_merged.groupby('plant_id')['available_bromine'].shift(1)
    df_merged['prev_shift_bittern_consumption'] = df_merged.groupby('plant_id')['bittern_consumption'].shift(1)
    df_merged['prev_shift_recovery_pct'] = (df_merged['prev_shift_produced_br2'] / (df_merged['prev_shift_available_br2'] + 1e-6)) * 100.0
    
    # Rolling past shift production
    df_merged['rolling_2_shift_produced_br2'] = df_merged.groupby('plant_id')['hpl_base_br2_kg'].transform(lambda s: s.shift(1).rolling(2, min_periods=1).mean())
    df_merged['rolling_3_shift_produced_br2'] = df_merged.groupby('plant_id')['hpl_base_br2_kg'].transform(lambda s: s.shift(1).rolling(3, min_periods=1).mean())
    
    # Next shifts for carryover post-analysis only
    df_merged['next_shift_produced_br2'] = df_merged.groupby('plant_id')['hpl_base_br2_kg'].shift(-1)
    df_merged['next_shift_available_br2'] = df_merged.groupby('plant_id')['available_bromine'].shift(-1)
    
    records_to_insert = []
    seen_keys = {}
    
    for _, row in df_merged.iterrows():
        p_id = str(row['plant_id'])
        s_date = str(row['date'])
        s_shift = str(row['shift_norm'])
        s_num = int(row['shift_num'])
        
        canon_id = f"{p_id}_{s_date}_{s_shift.replace(' ', '')}"
        if canon_id in seen_keys:
            seen_keys[canon_id] += 1
            canon_id = f"{canon_id}_dup{seen_keys[canon_id]}"
        else:
            seen_keys[canon_id] = 1
            
        prod_val = row.get('hpl_base_br2_kg')
        prod_target = float(prod_val) if pd.notna(prod_val) else 0.0
        
        avail_val = row.get('available_bromine')
        avail = float(avail_val) if pd.notna(avail_val) else 0.0
        
        bittern_val = row.get('bittern_consumption')
        bittern_in = float(bittern_val) if pd.notna(bittern_val) else 0.0
        
        gpl_val = row.get('bittern_gpl')
        gpl = float(gpl_val) if pd.notna(gpl_val) else 0.0
        
        cl2_val = row.get('chlorine_consumption')
        cl2 = float(cl2_val) if pd.notna(cl2_val) else 0.0
        
        acid_val = row.get('acid_consumption')
        acid = float(acid_val) if pd.notna(acid_val) else 0.0
        
        so2_val = row.get('so2_consumption')
        so2 = float(so2_val) if pd.notna(so2_val) else 0.0
        
        pwater_val = row.get('process_water_consumption')
        pwater = float(pwater_val) if pd.notna(pwater_val) else 0.0
        
        wwater_val = row.get('wash_water_consumption')
        wwater = float(wwater_val) if pd.notna(wwater_val) else 0.0
        
        eff_val = row.get('effluent_loss')
        eff_loss = float(eff_val) if pd.notna(eff_val) else 0.0
        
        # Physics Features
        br_calc = bittern_in * gpl
        cl2_limit = cl2 * STOICH_CL2_TO_BR2
        theo_max = min(avail, cl2_limit) if avail > 0 and cl2 > 0 else (avail if avail > 0 else cl2_limit)
        
        # Ratios
        cl_avail_ratio = cl2 / (avail + 1e-6) if avail > 0 else 0.0
        gpl_x_in = gpl * bittern_in
        cl_bit_ratio = cl2 / (bittern_in + 1e-6) if bittern_in > 0 else 0.0
        w_bit_ratio = pwater / (bittern_in + 1e-6) if bittern_in > 0 else 0.0
        a_bit_ratio = acid / (bittern_in + 1e-6) if bittern_in > 0 else 0.0
        
        m_dt = row['date_dt']
        month = m_dt.month
        quarter = (month - 1) // 3 + 1
        season = get_season_from_month(month)
        
        # Derived Actual Recovery & Closure
        actual_rec = (prod_target / (avail + 1e-6)) * 100.0 if avail > 0 else 0.0
        closure_pct = ((prod_target + eff_loss) / (avail + 1e-6)) * 100.0 if avail > 0 else 0.0
        
        if 90.0 <= closure_pct <= 110.0:
            closure_status = 'GOOD_CLOSURE'
        elif closure_pct < 90.0:
            closure_status = 'UNDER_CLOSED'
        else:
            closure_status = 'OVER_CLOSED'
            
        # Quality check
        is_valid = 1
        if pd.isna(prod_val) or pd.isna(avail_val) or avail <= 0 or prod_target < 0 or actual_rec > 100.0:
            is_valid = 0
            
        is_high_rec = 1 if actual_rec > 70.0 and is_valid == 1 else 0
        
        # Carryover triplet check
        is_carryover = 0
        prev_p = row.get('prev_shift_produced_br2')
        prev_a = row.get('prev_shift_available_br2')
        next_p = row.get('next_shift_produced_br2')
        next_a = row.get('next_shift_available_br2')
        if is_high_rec == 1 and prev_a and prev_a > 0 and next_a and next_a > 0:
            prev_rec = (prev_p / prev_a) * 100.0 if prev_p else 0
            next_rec = (next_p / next_a) * 100.0 if next_p else 0
            if prev_rec < 45.0 and next_rec < 55.0:
                is_carryover = 1
                
        def clean_flt(v):
            if pd.isna(v) or np.isnan(v) or np.isinf(v):
                return 0.0
            return float(v)
            
        records_to_insert.append({
            "canonical_shift_id": canon_id,
            "plant_id": p_id,
            "date": s_date,
            "shift": s_shift,
            "shift_num": s_num,
            "hpl_base_br2_kg": prod_target,
            "bittern_consumption": bittern_in,
            "bittern_gpl": gpl,
            "available_bromine": avail,
            "chlorine_consumption": cl2,
            "acid_consumption": acid,
            "so2_consumption": so2,
            "process_water_consumption": pwater,
            "wash_water_consumption": wwater,
            "bittern_flow_mean": clean_flt(row.get('bittern_flow_mean')),
            "bittern_flow_std": clean_flt(row.get('bittern_flow_std')),
            "bittern_flow_min": clean_flt(row.get('bittern_flow_min')),
            "bittern_flow_max": clean_flt(row.get('bittern_flow_max')),
            "chlorine_flow_mean": clean_flt(row.get('chlorine_flow_mean')),
            "chlorine_flow_std": clean_flt(row.get('chlorine_flow_std')),
            "water_flow_mean": clean_flt(row.get('water_flow_mean')),
            "acid_flow_mean": clean_flt(row.get('acid_flow_mean')),
            "bittern_temp_mean": clean_flt(row.get('bittern_temp_mean')),
            "ph_1_mean": clean_flt(row.get('ph_1_mean')),
            "ph_2_mean": clean_flt(row.get('ph_2_mean')),
            "blower_rpm_mean": clean_flt(row.get('blower_rpm_mean')),
            "suction_pres_mean": clean_flt(row.get('suction_pres_mean')),
            "chlorine_to_available_ratio": cl_avail_ratio,
            "bittern_gpl_x_consumption": gpl_x_in,
            "chlorine_to_bittern_ratio": cl_bit_ratio,
            "water_to_bittern_ratio": w_bit_ratio,
            "acid_to_bittern_ratio": a_bit_ratio,
            "month": month,
            "quarter": quarter,
            "season": season,
            "bromine_available_calculated": br_calc,
            "bromine_from_chlorine_limit": cl2_limit,
            "theoretical_chemical_max": theo_max,
            "prev_shift_produced_br2": clean_flt(row.get('prev_shift_produced_br2')),
            "prev_shift_available_br2": clean_flt(row.get('prev_shift_available_br2')),
            "prev_shift_recovery_pct": clean_flt(row.get('prev_shift_recovery_pct')),
            "prev_shift_bittern_consumption": clean_flt(row.get('prev_shift_bittern_consumption')),
            "rolling_2_shift_produced_br2": clean_flt(row.get('rolling_2_shift_produced_br2')),
            "rolling_3_shift_produced_br2": clean_flt(row.get('rolling_3_shift_produced_br2')),
            "is_valid": is_valid,
            "is_high_recovery_anomaly": is_high_rec,
            "is_possible_inventory_carryover": is_carryover,
            "closure_status": closure_status,
            "effluent_loss": eff_loss,
            "actual_recovery_pct": actual_rec
        })
        
    df_final = pd.DataFrame(records_to_insert)
    print(f"[DATASET BUILDER] Writing {len(df_final)} rows to bromine_ml_production_dataset...")
    
    with engine.connect() as conn:
        df_final.to_sql('bromine_ml_production_dataset', conn, if_exists='append', index=False)
        conn.commit()
        
    return {
        "status": "success",
        "total_records": len(df_final),
        "valid_records": int((df_final['is_valid'] == 1).sum()),
        "target_mean_kg": round(float(df_final[df_final['is_valid'] == 1]['hpl_base_br2_kg'].mean()), 2),
        "target_std_kg": round(float(df_final[df_final['is_valid'] == 1]['hpl_base_br2_kg'].std()), 2)
    }

def get_production_dataset_summary():
    """Returns dataset summary statistics and feature missingness."""
    ensure_production_dataset_table()
    with engine.connect() as conn:
        df = pd.read_sql("SELECT * FROM `bromine_ml_production_dataset`", conn)
        
    if len(df) == 0:
        build_production_dataset()
        with engine.connect() as conn:
            df = pd.read_sql("SELECT * FROM `bromine_ml_production_dataset`", conn)
            
    valid = df[df['is_valid'] == 1]
    
    feature_cols = [
        'bittern_consumption', 'bittern_gpl', 'available_bromine', 'chlorine_consumption',
        'acid_consumption', 'process_water_consumption', 'bittern_flow_mean', 'chlorine_flow_mean',
        'water_flow_mean', 'bittern_temp_mean', 'ph_1_mean', 'ph_2_mean', 'blower_rpm_mean',
        'bromine_from_chlorine_limit', 'theoretical_chemical_max', 'prev_shift_produced_br2'
    ]
    
    feat_stats = []
    for c in feature_cols:
        if c in valid.columns:
            feat_stats.append({
                "feature_name": c,
                "missing_pct": round(float(valid[c].isna().mean() * 100.0), 2),
                "mean": round(float(valid[c].mean()), 2),
                "std": round(float(valid[c].std()), 2),
                "min": round(float(valid[c].min()), 2),
                "max": round(float(valid[c].max()), 2)
            })
            
    return {
        "total_records": int(len(df)),
        "valid_records": int(len(valid)),
        "plants": sorted(list(df['plant_id'].unique())),
        "date_range": [str(df['date'].min()), str(df['date'].max())],
        "target_name": "hpl_base_br2_kg (Produced Bromine in kg)",
        "target_stats": {
            "mean_kg": round(float(valid['hpl_base_br2_kg'].mean()), 2),
            "median_kg": round(float(valid['hpl_base_br2_kg'].median()), 2),
            "std_kg": round(float(valid['hpl_base_br2_kg'].std()), 2),
            "min_kg": round(float(valid['hpl_base_br2_kg'].min()), 2),
            "max_kg": round(float(valid['hpl_base_br2_kg'].max()), 2)
        },
        "features": feat_stats
    }
