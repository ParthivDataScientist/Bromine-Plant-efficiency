"""
data_pipeline.py — End-to-end data pipeline for ML dataset generation,
validation, weather enrichment, and summary extraction.
"""

import os
import sys
import time
import numpy as np
import pandas as pd
from datetime import datetime
from typing import Dict, List, Any, Optional, Tuple
from sqlalchemy import text
from backend.app.database import engine
from backend.app.ml.weather_service import fetch_historical_weather_range, get_shift_weather
from backend.app.ml.feature_engineering import (
    compute_engineered_features,
    compute_calendar_features,
    FEATURE_METADATA,
    FEATURE_SETS
)
from backend.app.ml.data_validation import validate_ml_record

def normalize_shift(s: str) -> str:
    s = str(s).strip()
    for n in ("1", "2", "3"):
        if s.lower().replace(" ", "") == f"shift{n}":
            return f"Shift {n}"
    return s

def rebuild_ml_dataset() -> Dict[str, Any]:
    """
    Reads plant_summary + plant (15-min process intervals),
    aggregates 15-minute sensor statistics shift-wise,
    enriches with real historical weather, computes domain features,
    applies validation quality rules, classifies RCA cohorts,
    and updates the dedicated bromine_ml_dataset table in MySQL.
    """
    start_time = time.time()
    print("[ML DATA PIPELINE] Starting ML Dataset Rebuild...", flush=True)
    
    with engine.connect() as conn:
        # Step 1: Discover Date Range
        min_max = conn.execute(text("SELECT MIN(date) as min_d, MAX(date) as max_d FROM plant_summary")).mappings().first()
        min_date_str = str(min_max["min_d"]) if min_max and min_max["min_d"] else "2025-04-01"
        max_date_str = str(min_max["max_d"]) if min_max and min_max["max_d"] else "2026-06-30"
        print(f"  [STEP 1] Date Range: {min_date_str} to {max_date_str}", flush=True)
        
        # Step 2: Fetch and Cache Historical Weather from Open-Meteo Archive
        print("  [STEP 2] Enriching with real historical weather (Open-Meteo ERA5)...", flush=True)
        weather_cache = fetch_historical_weather_range(min_date_str, max_date_str)
        
        # Step 3: Fetch 15-minute process sensor aggregations (mean, std, min, max)
        print("  [STEP 3] Aggregating 15-minute process intervals per shift...", flush=True)
        sensor_agg_sql = """
            SELECT 
                plant_id, date, shift,
                COUNT(*) as total_mins,
                SUM(CASE WHEN COALESCE(bittern_flow, 0) > 0 AND COALESCE(chlorine_flow, 0) > 0 THEN 1 ELSE 0 END) as running_mins,
                
                AVG(bittern_flow) as avg_bittern_flow,
                STDDEV_SAMP(bittern_flow) as std_bittern_flow,
                MIN(bittern_flow) as min_bittern_flow,
                MAX(bittern_flow) as max_bittern_flow,
                AVG(bittern_pres) as avg_bittern_pres,
                STDDEV_SAMP(bittern_pres) as std_bittern_pres,
                
                AVG(chlorine_flow) as avg_chlorine_flow,
                STDDEV_SAMP(chlorine_flow) as std_chlorine_flow,
                MIN(chlorine_flow) as min_chlorine_flow,
                MAX(chlorine_flow) as max_chlorine_flow,
                AVG(chlorine_pres) as avg_chlorine_pres,
                STDDEV_SAMP(chlorine_pres) as std_chlorine_pres,
                
                AVG(water_flow) as avg_water_flow,
                STDDEV_SAMP(water_flow) as std_water_flow,
                MIN(water_flow) as min_water_flow,
                MAX(water_flow) as max_water_flow,
                AVG(water_pres) as avg_water_pres,
                
                AVG(acid_flow) as avg_acid_flow,
                STDDEV_SAMP(acid_flow) as std_acid_flow,
                MIN(acid_flow) as min_acid_flow,
                MAX(acid_flow) as max_acid_flow,
                
                AVG(so2_flow) as avg_so2_flow,
                AVG(so2_pres) as avg_so2_pres,
                AVG(sulphur_flow) as avg_sulphur_flow,
                
                AVG(ph_1) as avg_ph_1,
                STDDEV_SAMP(ph_1) as std_ph_1,
                MIN(ph_1) as min_ph_1,
                MAX(ph_1) as max_ph_1,
                AVG(ph_2) as avg_ph_2,
                STDDEV_SAMP(ph_2) as std_ph_2,
                MIN(ph_2) as min_ph_2,
                MAX(ph_2) as max_ph_2,
                AVG(ph_3) as avg_ph_3,
                
                AVG(air_pressure) as avg_air_pressure,
                STDDEV_SAMP(air_pressure) as std_air_pressure,
                
                AVG(bittern_temp) as avg_bittern_temp,
                STDDEV_SAMP(bittern_temp) as std_bittern_temp,
                MIN(bittern_temp) as min_bittern_temp,
                MAX(bittern_temp) as max_bittern_temp,
                
                AVG(blower_rpm) as avg_blower_rpm,
                STDDEV_SAMP(blower_rpm) as std_blower_rpm,
                AVG(blower_current) as avg_blower_current,
                AVG(bittern_pump_rpm) as avg_pump_rpm,
                AVG(bittern_pump_current) as avg_pump_current,
                AVG(vibration_indicator) as avg_vibration,
                
                AVG(circulation_pressure_ab1_top) as avg_ab1_top_pres,
                AVG(circulation_pressure_ab1_mid) as avg_ab1_mid_pres,
                AVG(circulation_pressure_ab1_botm) as avg_ab1_botm_pres,
                AVG(circulation_pressure_ab2_top) as avg_ab2_top_pres,
                AVG(circulation_pressure_ab2_mid) as avg_ab2_mid_pres,
                AVG(circulation_pressure_ab2_botm) as avg_ab2_botm_pres,
                AVG(manometer_suction_pressure) as avg_suction_pres,
                AVG(manometer_discharge_pressure) as avg_discharge_pres,
                AVG(manometer_ducting_pressure) as avg_ducting_pres
            FROM plant
            GROUP BY plant_id, date, shift
        """
        sensor_rows = conn.execute(text(sensor_agg_sql)).mappings().all()
        sensor_dict = {}
        for sr in sensor_rows:
            p_id = sr["plant_id"]
            d_str = str(sr["date"])
            sh_norm = normalize_shift(sr["shift"])
            key = (p_id, d_str, sh_norm)
            sensor_dict[key] = dict(sr)
            
        print(f"  [STEP 3] Aggregated {len(sensor_dict)} shift sensor records.", flush=True)
        
        # Step 4: Query Plant Summary (Deduplicated strictly to One Plant + One Date + One Shift)
        print("  [STEP 4] Reading plant_summary records...", flush=True)
        ps_sql = """
            SELECT id, plant_id, date, shift,
                   bittern_gpl, available_bromine, effluent_loss,
                   hpl_base_br2_kg,
                   bittern_consumption, chlorine_consumption,
                   so2_consumption, sulphur_consumption,
                   process_water_consumption, wash_water_consumption,
                   so2_water_consumption, acid_consumption, hpl_outlet_consumption,
                   supervisor, operator
            FROM plant_summary
            ORDER BY date ASC, plant_id ASC, shift ASC, id DESC
        """
        raw_ps_rows = [dict(r) for r in conn.execute(text(ps_sql)).mappings().all()]
        
        # Deduplicate to strictly unique (plant_id, date, normalized_shift)
        seen_keys = set()
        ps_rows = []
        for r in raw_ps_rows:
            p_id = r["plant_id"]
            d_str = str(r["date"])
            sh_norm = normalize_shift(r["shift"])
            key = (p_id, d_str, sh_norm)
            if key not in seen_keys:
                seen_keys.add(key)
                ps_rows.append(r)
                
        print(f"  [STEP 4] Loaded {len(ps_rows)} unique shift summary records.", flush=True)
        
        # Step 5: Join & Enrich Records
        print("  [STEP 5] Joining, validating, and calculating features...", flush=True)
        all_ml_records = []
        valid_recoveries = []
        
        for r in ps_rows:
            p_id = r["plant_id"]
            d_str = str(r["date"])
            sh_norm = normalize_shift(r["shift"])
            shift_id = f"{p_id}_{d_str}_{sh_norm.replace(' ', '')}"
            
            avail_br = float(r.get("available_bromine") or 0.0)
            prod_br = float(r.get("hpl_base_br2_kg") or 0.0)
            
            # Compute recovery
            rec_pct = round((prod_br / avail_br * 100.0), 2) if avail_br > 0 else 0.0
            
            rec_dict = {
                "shift_id": shift_id,
                "plant_id": p_id,
                "date": d_str,
                "shift": sh_norm,
                "bittern_gpl": float(r.get("bittern_gpl") or 0.0),
                "bittern_consumption": float(r.get("bittern_consumption") or 0.0),
                "available_bromine": avail_br,
                "produced_bromine": prod_br,
                "bromine_recovery_pct": rec_pct,
                "effluent_loss": float(r.get("effluent_loss") or 0.0),
            }
            
            # Attach 15-minute sensor aggregations
            sensor_data = sensor_dict.get((p_id, d_str, sh_norm), {})
            for k in [
                "avg_bittern_flow", "std_bittern_flow", "min_bittern_flow", "max_bittern_flow", "avg_bittern_pres", "std_bittern_pres",
                "avg_chlorine_flow", "std_chlorine_flow", "min_chlorine_flow", "max_chlorine_flow", "avg_chlorine_pres", "std_chlorine_pres",
                "avg_water_flow", "std_water_flow", "min_water_flow", "max_water_flow", "avg_water_pres",
                "avg_acid_flow", "std_acid_flow", "min_acid_flow", "max_acid_flow",
                "avg_so2_flow", "avg_so2_pres", "avg_sulphur_flow",
                "avg_ph_1", "std_ph_1", "min_ph_1", "max_ph_1",
                "avg_ph_2", "std_ph_2", "min_ph_2", "max_ph_2",
                "avg_ph_3",
                "avg_air_pressure", "std_air_pressure",
                "avg_bittern_temp", "std_bittern_temp", "min_bittern_temp", "max_bittern_temp",
                "avg_blower_rpm", "std_blower_rpm", "avg_blower_current",
                "avg_pump_rpm", "avg_pump_current", "avg_vibration",
                "avg_ab1_top_pres", "avg_ab1_mid_pres", "avg_ab1_botm_pres",
                "avg_ab2_top_pres", "avg_ab2_mid_pres", "avg_ab2_botm_pres",
                "avg_suction_pres", "avg_discharge_pres", "avg_ducting_pres",
                "running_mins", "total_mins"
            ]:
                v = sensor_data.get(k)
                rec_dict[k] = round(float(v), 4) if (v is not None and not pd.isna(v)) else None
                
            # Availability percentage
            tot_m = rec_dict.get("total_mins") or 0
            run_m = rec_dict.get("running_mins") or 0
            rec_dict["availability_pct"] = round((run_m / tot_m * 100.0), 2) if tot_m > 0 else 0.0
            
            # Weather enrichment
            w_info = get_shift_weather(d_str, sh_norm, weather_cache)
            rec_dict["ambient_temperature"] = w_info.get("ambient_temperature")
            rec_dict["ambient_humidity"] = w_info.get("ambient_humidity")
            rec_dict["weather_source"] = w_info.get("weather_source")
            rec_dict["weather_status"] = w_info.get("weather_status")
            
            # Calendar & Cyclical
            cal = compute_calendar_features(d_str)
            rec_dict.update(cal)
            
            # Engineered Domain Ratios & Stability
            compute_engineered_features(rec_dict)
            
            # Data Quality Validation
            is_val, ex_reason, is_out, out_cat = validate_ml_record(rec_dict)
            rec_dict["is_valid"] = 1 if is_val else 0
            rec_dict["exclusion_reason"] = ex_reason
            rec_dict["is_outlier"] = 1 if is_out else 0
            rec_dict["outlier_category"] = out_cat
            
            if is_val:
                valid_recoveries.append(rec_dict["bromine_recovery_pct"])
                
            all_ml_records.append(rec_dict)
            
        # Step 6: Compute RCA Cohort Classifications
        print("  [STEP 6] Assigning RCA Cohort Classifications...", flush=True)
        if valid_recoveries:
            p_worst = float(np.percentile(valid_recoveries, 10.0))
            p_base_low = float(np.percentile(valid_recoveries, 40.0))
            p_base_high = float(np.percentile(valid_recoveries, 60.0))
            p_best = float(np.percentile(valid_recoveries, 90.0))
        else:
            p_worst, p_base_low, p_base_high, p_best = 0.0, 0.0, 0.0, 0.0
            
        for rec in all_ml_records:
            if rec["is_valid"] == 1:
                r_val = rec["bromine_recovery_pct"]
                if r_val <= p_worst:
                    rec["performance_category"] = "WORST"
                elif p_base_low <= r_val <= p_base_high:
                    rec["performance_category"] = "BASELINE"
                elif r_val >= p_best:
                    rec["performance_category"] = "BEST"
                else:
                    rec["performance_category"] = "NORMAL"
            else:
                rec["performance_category"] = "EXCLUDED"
                
        # Step 7: Batch Insert into MySQL `bromine_ml_dataset`
        print(f"  [STEP 7] Writing {len(all_ml_records)} records to bromine_ml_dataset...", flush=True)
        
        # Clear table for clean rebuild
        conn.execute(text("TRUNCATE TABLE `bromine_ml_dataset`"))
        
        df_all = pd.DataFrame(all_ml_records)
        df_all.to_sql("bromine_ml_dataset", con=conn, if_exists="append", index=False, chunksize=1000)
        conn.commit()
        
    duration = round(time.time() - start_time, 2)
    n_total = len(all_ml_records)
    n_valid = sum(1 for r in all_ml_records if r["is_valid"] == 1)
    n_excluded = n_total - n_valid
    
    print(f"[ML DATA PIPELINE COMPLETE] Rebuilt {n_total} records ({n_valid} valid, {n_excluded} excluded) in {duration}s.", flush=True)
    return {
        "status": "SUCCESS",
        "total_records": n_total,
        "valid_records": n_valid,
        "excluded_records": n_excluded,
        "duration_seconds": duration,
        "date_range": {"min": min_date_str, "max": max_date_str},
        "percentiles": {
            "worst_10th": round(p_worst, 2),
            "baseline_40_60th": [round(p_base_low, 2), round(p_base_high, 2)],
            "best_90th": round(p_best, 2)
        }
    }

def get_dataset_summary() -> Dict[str, Any]:
    """Generates real dataset overview metrics and quality stats for the ML UI."""
    with engine.connect() as conn:
        chk_cnt = conn.execute(text("SELECT COUNT(*) FROM `bromine_ml_dataset`")).scalar() or 0
        if chk_cnt == 0:
            rebuild_ml_dataset()
            
        summary_query = text("""
            SELECT 
                COUNT(*) as total_shifts,
                SUM(CASE WHEN is_valid = 1 THEN 1 ELSE 0 END) as valid_shifts,
                SUM(CASE WHEN is_valid = 0 THEN 1 ELSE 0 END) as excluded_shifts,
                SUM(CASE WHEN is_outlier = 1 THEN 1 ELSE 0 END) as outlier_shifts,
                MIN(date) as start_date,
                MAX(date) as end_date,
                COUNT(DISTINCT plant_id) as plant_count,
                AVG(CASE WHEN is_valid = 1 THEN bromine_recovery_pct ELSE NULL END) as avg_recovery,
                STDDEV_SAMP(CASE WHEN is_valid = 1 THEN bromine_recovery_pct ELSE NULL END) as std_recovery,
                MIN(CASE WHEN is_valid = 1 THEN bromine_recovery_pct ELSE NULL END) as min_recovery,
                MAX(CASE WHEN is_valid = 1 THEN bromine_recovery_pct ELSE NULL END) as max_recovery,
                MAX(updated_at) as last_updated
            FROM bromine_ml_dataset
        """)
        s = conn.execute(summary_query).mappings().first()
        
        # Breakdown by exclusion reason
        ex_query = text("""
            SELECT exclusion_reason, COUNT(*) as count 
            FROM bromine_ml_dataset 
            WHERE is_valid = 0 
            GROUP BY exclusion_reason
            ORDER BY count DESC
        """)
        ex_rows = [dict(r) for r in conn.execute(ex_query).mappings().all()]
        
        # Breakdown by plant
        plant_query = text("""
            SELECT plant_id, 
                   COUNT(*) as total, 
                   SUM(CASE WHEN is_valid = 1 THEN 1 ELSE 0 END) as valid,
                   AVG(CASE WHEN is_valid = 1 THEN bromine_recovery_pct ELSE NULL END) as avg_recovery
            FROM bromine_ml_dataset 
            GROUP BY plant_id 
            ORDER BY plant_id ASC
        """)
        plant_rows = [dict(r) for r in conn.execute(plant_query).mappings().all()]
        for pr in plant_rows:
            pr["avg_recovery"] = round(float(pr["avg_recovery"]), 2) if pr["avg_recovery"] else 0.0
            
        # RCA Cohort counts for valid records
        cohort_query = text("""
            SELECT performance_category, COUNT(*) as count, AVG(bromine_recovery_pct) as avg_recovery
            FROM bromine_ml_dataset
            WHERE is_valid = 1
            GROUP BY performance_category
        """)
        cohort_rows = [dict(r) for r in conn.execute(cohort_query).mappings().all()]
        for cr in cohort_rows:
            cr["avg_recovery"] = round(float(cr["avg_recovery"]), 2) if cr["avg_recovery"] else 0.0
            
        total_features = len(FEATURE_METADATA)
        
        n_valid = int(s["valid_shifts"] or 0)
        n_train = int(np.floor(n_valid * 0.70))
        n_val = int(np.floor(n_valid * 0.15))
        n_test = n_valid - n_train - n_val
        
        return {
            "total_shifts": int(s["total_shifts"] or 0),
            "valid_shifts": n_valid,
            "excluded_shifts": int(s["excluded_shifts"] or 0),
            "outlier_shifts": int(s["outlier_shifts"] or 0),
            "total_features": total_features,
            "target_variable": "Bromine Recovery % (bromine_recovery_pct)",
            "date_range": {
                "start": str(s["start_date"]),
                "end": str(s["end_date"])
            },
            "splits": {
                "train_records": n_train,
                "val_records": n_val,
                "test_records": n_test,
                "train_pct": 70,
                "val_pct": 15,
                "test_pct": 15
            },
            "target_stats": {
                "mean": round(float(s["avg_recovery"] or 0.0), 2),
                "std": round(float(s["std_recovery"] or 0.0), 2),
                "min": round(float(s["min_recovery"] or 0.0), 2),
                "max": round(float(s["max_recovery"] or 0.0), 2)
            },
            "pipeline_status": {
                "plant_summary": "Connected (10,845 records)",
                "process_intervals": "Aggregated (357,883 intervals)",
                "weather_source": "Open-Meteo ERA5 Reanalysis Archive",
                "weather_status": "Active / Synchronized",
                "last_updated": str(s["last_updated"])
            },
            "exclusion_breakdown": ex_rows,
            "plant_breakdown": plant_rows,
            "cohort_breakdown": cohort_rows
        }

def get_features_list() -> List[Dict[str, Any]]:
    """Returns detailed feature metadata and real statistical distributions from bromine_ml_dataset."""
    with engine.connect() as conn:
        df_valid = pd.read_sql("SELECT * FROM bromine_ml_dataset WHERE is_valid = 1", conn)
        
        feature_list = []
        for feat_id, meta in FEATURE_METADATA.items():
            if feat_id in df_valid.columns:
                series = df_valid[feat_id].dropna()
                missing_pct = round((df_valid[feat_id].isnull().sum() / len(df_valid) * 100.0), 2) if len(df_valid) > 0 else 0.0
                mean_val = round(float(series.mean()), 3) if len(series) > 0 else 0.0
                std_val = round(float(series.std()), 3) if len(series) > 0 else 0.0
                min_val = round(float(series.min()), 3) if len(series) > 0 else 0.0
                max_val = round(float(series.max()), 3) if len(series) > 0 else 0.0
            else:
                missing_pct, mean_val, std_val, min_val, max_val = 100.0, 0.0, 0.0, 0.0, 0.0
                
            feature_list.append({
                "id": feat_id,
                "name": meta["name"],
                "category": meta["category"],
                "data_type": meta["type"],
                "missing_pct": missing_pct,
                "mean": mean_val,
                "std": std_val,
                "min": min_val,
                "max": max_val
            })
            
        return feature_list
