"""
planning_model.py — Model A: Shift Planning Prediction Model
Predicts Produced Bromine (kg) before shift starts using only Pre-Shift and Shift-Start features.
"""

import json
import uuid
import numpy as np
import pandas as pd
from datetime import datetime
from sklearn.ensemble import RandomForestRegressor, ExtraTreesRegressor
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sqlalchemy import text

try:
    from app.database import engine
    from app.ml_production.physics_constraint import apply_physics_constraint, compute_prediction_intervals
    from app.ml_production.baselines import evaluate_baseline_models
except ImportError:
    from backend.app.database import engine
    from backend.app.ml_production.physics_constraint import apply_physics_constraint, compute_prediction_intervals
    from backend.app.ml_production.baselines import evaluate_baseline_models

PLANNING_FEATURES = [
    'available_bromine', 'bittern_consumption', 'bittern_gpl', 'chlorine_consumption',
    'bromine_from_chlorine_limit', 'theoretical_chemical_max', 'chlorine_to_available_ratio',
    'bittern_gpl_x_consumption', 'chlorine_to_bittern_ratio',
    'prev_shift_produced_br2', 'prev_shift_available_br2', 'prev_shift_recovery_pct',
    'prev_shift_bittern_consumption', 'rolling_2_shift_produced_br2', 'rolling_3_shift_produced_br2',
    'month', 'shift_num'
]

def train_shift_planning_model(
    model_name="Random Forest",
    plant_scope="ALL",
    regime="STEADY_STATE_RECORDS"
):
    """
    Trains Model A (Shift Planning) using ONLY Pre-Shift and Shift-Start features.
    """
    with engine.connect() as conn:
        q = """
            SELECT d.*, q.operating_regime
            FROM `bromine_ml_production_dataset` d
            JOIN `ml_data_quality_audit` q ON d.canonical_shift_id = q.canonical_shift_id
            WHERE q.operating_regime != 'DATA_ANOMALY'
        """
        if regime == "STEADY_STATE_RECORDS":
            q += " AND q.operating_regime = 'STEADY_STATE'"
        elif regime == "EXCLUDE_STARTUP_SHUTDOWN":
            q += " AND q.operating_regime IN ('STEADY_STATE', 'CARRYOVER')"
            
        if plant_scope != "ALL":
            q += f" AND d.plant_id = '{plant_scope}'"
            
        q += " ORDER BY d.date ASC, d.shift_num ASC"
        df = pd.read_sql(text(q), conn)
        
    df_clean = df.dropna(subset=PLANNING_FEATURES + ['hpl_base_br2_kg', 'available_bromine', 'chlorine_consumption']).copy().reset_index(drop=True)
    
    n = len(df_clean)
    n_train = int(n * 0.70)
    n_val = int(n * 0.15)
    
    train_df = df_clean.iloc[:n_train].copy()
    val_df = df_clean.iloc[n_train:n_train+n_val].copy()
    test_df = df_clean.iloc[n_train+n_val:].copy()
    
    X_train = train_df[PLANNING_FEATURES].values
    y_train = train_df['hpl_base_br2_kg'].values
    
    X_test = test_df[PLANNING_FEATURES].values
    y_test = test_df['hpl_base_br2_kg'].values
    
    # Instantiate model
    if model_name == "Extra Trees":
        model = ExtraTreesRegressor(n_estimators=100, max_depth=12, min_samples_split=5, random_state=42, n_jobs=-1)
    else:
        model = RandomForestRegressor(n_estimators=100, max_depth=12, min_samples_split=5, random_state=42, n_jobs=-1)
        
    model.fit(X_train, y_train)
    
    raw_pred_test = model.predict(X_test)
    
    # Apply Physics constraint
    constrained_preds = []
    constrained_count = 0
    test_avail = test_df['available_bromine'].values
    test_cl2 = test_df['chlorine_consumption'].values
    
    for i in range(len(raw_pred_test)):
        c_res = apply_physics_constraint(raw_pred_test[i], test_avail[i], test_cl2[i])
        constrained_preds.append(c_res)
        if c_res['constraint_applied']:
            constrained_count += 1
            
    y_const = np.array([c['constrained_prediction_kg'] for c in constrained_preds])
    test_mae = round(float(mean_absolute_error(y_test, y_const)), 2)
    test_rmse = round(float(np.sqrt(mean_squared_error(y_test, y_const))), 2)
    test_r2 = round(float(r2_score(y_test, y_const)), 4)
    
    # Residual prediction intervals
    train_res = y_train - model.predict(X_train)
    intervals = compute_prediction_intervals(y_const, train_res, confidence_level=0.90)
    
    # Calculate coverage
    covered = (y_test >= intervals['lower_bound_kg']) & (y_test <= intervals['upper_bound_kg'])
    coverage_pct = round(float(np.mean(covered) * 100.0), 2)
    avg_width_kg = round(float(np.mean(intervals['upper_bound_kg'] - intervals['lower_bound_kg'])), 2)
    
    # Baselines
    baselines = evaluate_baseline_models(train_df, test_df, target_col='hpl_base_br2_kg')
    beats_baseline = test_mae < baselines[0]['test_mae'] and test_mae < baselines[1]['test_mae']
    
    # Feature importances
    feat_imp = {}
    if hasattr(model, 'feature_importances_'):
        imp = model.feature_importances_
        sum_i = np.sum(imp) + 1e-6
        for fn, iv in zip(PLANNING_FEATURES, imp):
            feat_imp[fn] = round(float((iv / sum_i) * 100.0), 2)
        feat_imp = dict(sorted(feat_imp.items(), key=lambda x: x[1], reverse=True))
        
    exp_id = f"PLAN_{model_name[:4].upper()}_{plant_scope}_{uuid.uuid4().hex[:6].upper()}"
    
    return {
        "experiment_id": exp_id,
        "model_type": "SHIFT_PLANNING_MODEL",
        "model_name": model_name,
        "plant_scope": plant_scope,
        "regime": regime,
        "feature_count": len(PLANNING_FEATURES),
        "n_train": len(train_df),
        "n_test": len(test_df),
        "test_mae": test_mae,
        "test_rmse": test_rmse,
        "test_r2": test_r2,
        "baselines": baselines,
        "beats_baseline": beats_baseline,
        "coverage_90_pct": coverage_pct,
        "avg_interval_width_kg": avg_width_kg,
        "feature_importances": feat_imp
    }
