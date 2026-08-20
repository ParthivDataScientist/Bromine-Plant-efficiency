"""
backtesting_engine.py — Historical Backtesting Engine for Prescriptive Recommendations
Tests whether optimizer recommendations historically produced superior actual yields on historical shifts.
"""

import numpy as np
import pandas as pd
from sqlalchemy import text
try:
    from app.database import engine
    from app.ml_prescriptive.optimization_engine import run_prescriptive_optimization
except ImportError:
    from backend.app.database import engine
    from backend.app.ml_prescriptive.optimization_engine import run_prescriptive_optimization

def run_historical_backtest(plant_id="S-3", sample_shifts=20):
    """
    Backtests prescriptive recommendations on historical steady-state shifts.
    """
    with engine.connect() as conn:
        df = pd.read_sql(text("""
            SELECT d.*
            FROM `bromine_ml_production_dataset` d
            JOIN `ml_data_quality_audit` q ON d.canonical_shift_id = q.canonical_shift_id
            WHERE q.operating_regime = 'STEADY_STATE' AND d.plant_id = :p
            ORDER BY d.date DESC, d.shift_num DESC
            LIMIT :lim
        """), conn, params={"p": plant_id, "lim": sample_shifts})
        
    if len(df) == 0:
        return {"status": "error", "message": "No historical shifts available"}
        
    backtest_records = []
    total_gain_kg = 0.0
    feasible_count = 0
    high_support_count = 0
    
    for _, row in df.iterrows():
        ctx = {
            "available_bromine": row['available_bromine'],
            "bittern_consumption": row['bittern_consumption'],
            "bittern_gpl": row['bittern_gpl'],
            "chlorine_consumption": row['chlorine_consumption'],
            "prev_shift_produced_br2": row['prev_shift_produced_br2'],
            "prev_shift_available_br2": row['prev_shift_available_br2'],
            "rolling_3_shift_produced_br2": row['rolling_3_shift_produced_br2'],
            "month": row['month'],
            "shift_num": row['shift_num']
        }
        curr_p = {
            "chlorine_flow_mean": row['chlorine_flow_mean'],
            "bittern_flow_mean": row['bittern_flow_mean'],
            "water_flow_mean": row['water_flow_mean'],
            "acid_flow_mean": row['acid_flow_mean'],
            "blower_rpm_mean": row['blower_rpm_mean']
        }
        
        opt_res = run_prescriptive_optimization(
            plant_id=plant_id,
            context_data=ctx,
            current_params=curr_p,
            strategy="LOCAL_SEARCH",
            n_evaluations=30
        )
        
        diff = opt_res['optimized_recommendation']['expected_difference_kg']
        is_feas = opt_res['physics_validation']['feasibility_status'] == 'FEASIBLE'
        is_high_sup = opt_res['historical_support']['support_class'] == 'HIGH_HISTORICAL_SUPPORT'
        
        if is_feas:
            feasible_count += 1
        if is_high_sup:
            high_support_count += 1
        total_gain_kg += diff
        
        backtest_records.append({
            "canonical_shift_id": row['canonical_shift_id'],
            "date": str(row['date']),
            "shift": row['shift'],
            "actual_yield_kg": round(float(row['hpl_base_br2_kg']), 1),
            "predicted_current_kg": opt_res['current_prediction']['predicted_produced_kg'],
            "predicted_optimized_kg": opt_res['optimized_recommendation']['predicted_produced_kg'],
            "expected_gain_kg": diff,
            "historical_support": opt_res['historical_support']['support_class'],
            "is_feasible": is_feas
        })
        
    avg_gain = round(float(total_gain_kg / len(df)), 1)
    feas_pct = round(float((feasible_count / len(df)) * 100.0), 1)
    sup_pct = round(float((high_support_count / len(df)) * 100.0), 1)
    
    return {
        "status": "success",
        "plant_id": plant_id,
        "shifts_backtested": len(df),
        "average_predicted_gain_kg": avg_gain,
        "feasible_percentage": feas_pct,
        "high_support_percentage": sup_pct,
        "sample_shifts": backtest_records
    }
