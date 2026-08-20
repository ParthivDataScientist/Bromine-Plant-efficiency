"""
evaluation_engine.py — Segmented Model Error Analysis
Computes model error by Plant, by Production Range, by Closure Status, and by Carryover Triplet segment.
"""

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sqlalchemy import text

try:
    from app.database import engine
except ImportError:
    from backend.app.database import engine

def get_segmented_error_analysis(experiment_id):
    """
    Retrieves test predictions for an experiment and calculates segmented error metrics.
    """
    with engine.connect() as conn:
        df = pd.read_sql(text("""
            SELECT 
                p.*,
                d.closure_status,
                d.is_high_recovery_anomaly,
                d.is_possible_inventory_carryover
            FROM `ml_production_predictions` p
            JOIN `bromine_ml_production_dataset` d ON p.canonical_shift_id = d.canonical_shift_id
            WHERE p.experiment_id = :exp_id AND p.split = 'TEST'
        """), conn, params={"exp_id": experiment_id})
        
    if len(df) == 0:
        return {"status": "error", "message": "No test predictions found for experiment"}
        
    # 1. Error by Plant
    plant_metrics = []
    for p_id, grp in df.groupby('plant_id'):
        y_act = grp['actual_produced_kg'].values
        y_pred = grp['physics_constrained_prediction_kg'].values
        mae = mean_absolute_error(y_act, y_pred)
        rmse = np.sqrt(mean_squared_error(y_act, y_pred))
        r2 = r2_score(y_act, y_pred) if len(grp) > 2 and np.var(y_act) > 0 else 0.0
        
        plant_metrics.append({
            "segment": f"Plant {p_id}",
            "plant_id": p_id,
            "shift_count": int(len(grp)),
            "actual_mean_kg": round(float(y_act.mean()), 2),
            "predicted_mean_kg": round(float(y_pred.mean()), 2),
            "mae_kg": round(float(mae), 2),
            "rmse_kg": round(float(rmse), 2),
            "r2_score": round(float(r2), 4)
        })
        
    # 2. Error by Production Range
    # Low: < 2000 kg, Mid: 2000 - 4000 kg, High: > 4000 kg
    df['prod_range'] = pd.cut(
        df['actual_produced_kg'],
        bins=[-1, 2000, 4000, float('inf')],
        labels=['Low (< 2,000 kg)', 'Mid (2,000 - 4,000 kg)', 'High (> 4,000 kg)']
    )
    
    range_metrics = []
    for r_label, grp in df.groupby('prod_range', observed=False):
        if len(grp) > 0:
            y_act = grp['actual_produced_kg'].values
            y_pred = grp['physics_constrained_prediction_kg'].values
            mae = mean_absolute_error(y_act, y_pred)
            rmse = np.sqrt(mean_squared_error(y_act, y_pred))
            
            range_metrics.append({
                "segment": str(r_label),
                "shift_count": int(len(grp)),
                "actual_mean_kg": round(float(y_act.mean()), 2),
                "predicted_mean_kg": round(float(y_pred.mean()), 2),
                "mae_kg": round(float(mae), 2),
                "rmse_kg": round(float(rmse), 2)
            })
            
    # 3. Error by Mass Balance Closure & Carryover Segment
    segments_dict = {
        "Normal Balanced Shifts (90-110% Closure)": df[df['closure_status'] == 'GOOD_CLOSURE'],
        "Under-Closed Shifts (<90% Closure - Holdup)": df[df['closure_status'] == 'UNDER_CLOSED'],
        "Over-Closed Shifts (>110% Closure - Carryover)": df[df['closure_status'] == 'OVER_CLOSED'],
        "Classic Dip-Spike-Dip Carryover Triplet Shifts": df[df['is_possible_inventory_carryover'] == 1],
        "High Recovery Shifts (>70% Recovery)": df[df['is_high_recovery_anomaly'] == 1]
    }
    
    closure_metrics = []
    for s_name, grp in segments_dict.items():
        if len(grp) > 0:
            y_act = grp['actual_produced_kg'].values
            y_pred = grp['physics_constrained_prediction_kg'].values
            mae = mean_absolute_error(y_act, y_pred)
            rmse = np.sqrt(mean_squared_error(y_act, y_pred))
            
            closure_metrics.append({
                "segment": s_name,
                "shift_count": int(len(grp)),
                "actual_mean_kg": round(float(y_act.mean()), 2),
                "predicted_mean_kg": round(float(y_pred.mean()), 2),
                "mae_kg": round(float(mae), 2),
                "rmse_kg": round(float(rmse), 2)
            })
            
    return {
        "status": "success",
        "experiment_id": experiment_id,
        "total_test_records": len(df),
        "by_plant": plant_metrics,
        "by_production_range": range_metrics,
        "by_closure_segment": closure_metrics
    }
