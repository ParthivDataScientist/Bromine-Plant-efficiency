"""
models.py — Production ML Model Training, Evaluation, and Persistence
Supports Random Forest, Extra Trees, HistGradientBoosting, and XGBoost with TimeSeriesSplit CV,
physics constraints, residual prediction intervals, and baseline benchmarking.
"""

import json
import uuid
import numpy as np
import pandas as pd
from datetime import datetime
from sklearn.ensemble import RandomForestRegressor, ExtraTreesRegressor, HistGradientBoostingRegressor
from xgboost import XGBRegressor
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sqlalchemy import text

try:
    from app.database import engine
    from app.ml_production.leakage_guard import validate_features_for_leakage, get_safe_feature_names
    from app.ml_production.physics_constraint import apply_physics_constraint, compute_prediction_intervals
    from app.ml_production.baselines import evaluate_baseline_models
except ImportError:
    from backend.app.database import engine
    from backend.app.ml_production.leakage_guard import validate_features_for_leakage, get_safe_feature_names
    from backend.app.ml_production.physics_constraint import apply_physics_constraint, compute_prediction_intervals
    from backend.app.ml_production.baselines import evaluate_baseline_models

DATASET_VERSION = "v2.0_production_kg"

def ensure_production_experiment_tables():
    """Creates ml_production_experiments and ml_production_predictions tables in MySQL."""
    exp_sql = """
    CREATE TABLE IF NOT EXISTS `ml_production_experiments` (
        `experiment_id` VARCHAR(100) PRIMARY KEY,
        `experiment_name` VARCHAR(255) NOT NULL,
        `dataset_version` VARCHAR(50) DEFAULT 'v2.0_production_kg',
        `target_name` VARCHAR(100) DEFAULT 'hpl_base_br2_kg',
        `model_name` VARCHAR(100) NOT NULL,
        `model_scope` VARCHAR(50) DEFAULT 'GLOBAL',
        `plant_id` VARCHAR(50) DEFAULT 'ALL',
        `feature_set_name` VARCHAR(50) DEFAULT 'ALL_SAFE',
        `features_json` JSON,
        `feature_count` INT,
        `n_train` INT,
        `n_val` INT,
        `n_test` INT,
        `train_date_range` VARCHAR(100),
        `test_date_range` VARCHAR(100),
        
        `cv_strategy` VARCHAR(50) DEFAULT 'TimeSeriesSplit_3Folds',
        `cv_val_mae` DOUBLE,
        `cv_val_rmse` DOUBLE,
        
        `train_mae` DOUBLE,
        `train_rmse` DOUBLE,
        `train_r2` DOUBLE,
        
        `val_mae` DOUBLE,
        `val_rmse` DOUBLE,
        `val_r2` DOUBLE,
        
        `test_mae` DOUBLE,
        `test_rmse` DOUBLE,
        `test_r2` DOUBLE,
        
        `baseline_global_mae` DOUBLE,
        `baseline_plant_mae` DOUBLE,
        `beats_baseline` TINYINT DEFAULT 1,
        
        `physics_constraint_enabled` TINYINT DEFAULT 1,
        `test_constrained_mae` DOUBLE,
        `test_constrained_rmse` DOUBLE,
        `test_constrained_r2` DOUBLE,
        `constrained_predictions_count` INT,
        `constrained_predictions_pct` DOUBLE,
        
        `hyperparameters_json` JSON,
        `feature_importances_json` JSON,
        `notes` TEXT,
        `training_time_ms` INT,
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    
    pred_sql = """
    CREATE TABLE IF NOT EXISTS `ml_production_predictions` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `experiment_id` VARCHAR(100) NOT NULL,
        `canonical_shift_id` VARCHAR(100) NOT NULL,
        `plant_id` VARCHAR(50) NOT NULL,
        `date` DATE NOT NULL,
        `shift` VARCHAR(50) NOT NULL,
        `split` VARCHAR(20) DEFAULT 'TEST',
        
        `actual_produced_kg` DOUBLE NOT NULL,
        `available_bromine_kg` DOUBLE,
        `chlorine_consumption_kg` DOUBLE,
        
        `raw_ml_prediction_kg` DOUBLE NOT NULL,
        `maximum_possible_kg` DOUBLE,
        `physics_constrained_prediction_kg` DOUBLE NOT NULL,
        `constraint_applied` TINYINT DEFAULT 0,
        `constraint_reason` VARCHAR(255),
        
        `prediction_error_kg` DOUBLE NOT NULL,
        `absolute_error_kg` DOUBLE NOT NULL,
        
        `actual_recovery_pct` DOUBLE,
        `predicted_recovery_pct` DOUBLE,
        
        `confidence_lower_kg` DOUBLE,
        `confidence_upper_kg` DOUBLE,
        
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_exp_split (`experiment_id`, `split`),
        INDEX idx_plant_date (`plant_id`, `date`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    with engine.connect() as conn:
        conn.execute(text(exp_sql))
        conn.execute(text(pred_sql))
        conn.commit()

DEFAULT_FEATURE_COLS = [
    'bittern_consumption', 'bittern_gpl', 'available_bromine', 'chlorine_consumption',
    'acid_consumption', 'process_water_consumption',
    'bittern_flow_mean', 'bittern_flow_std', 'chlorine_flow_mean', 'chlorine_flow_std',
    'water_flow_mean', 'acid_flow_mean', 'bittern_temp_mean', 'ph_1_mean', 'ph_2_mean',
    'blower_rpm_mean', 'suction_pres_mean',
    'chlorine_to_available_ratio', 'bittern_gpl_x_consumption', 'chlorine_to_bittern_ratio',
    'water_to_bittern_ratio', 'acid_to_bittern_ratio',
    'bromine_from_chlorine_limit', 'theoretical_chemical_max',
    'prev_shift_produced_br2', 'prev_shift_available_br2', 'prev_shift_recovery_pct',
    'prev_shift_bittern_consumption', 'rolling_2_shift_produced_br2', 'rolling_3_shift_produced_br2',
    'month', 'shift_num'
]

def get_model_instance(model_name, custom_params=None):
    """Instantiates regression model with default or tuned hyperparameters."""
    params = custom_params or {}
    if model_name == "Random Forest":
        default_hp = {"n_estimators": 100, "max_depth": 12, "min_samples_split": 5, "random_state": 42, "n_jobs": -1}
        default_hp.update(params)
        return RandomForestRegressor(**default_hp), default_hp
    elif model_name == "Extra Trees":
        default_hp = {"n_estimators": 100, "max_depth": 12, "min_samples_split": 5, "random_state": 42, "n_jobs": -1}
        default_hp.update(params)
        return ExtraTreesRegressor(**default_hp), default_hp
    elif model_name == "HistGradientBoosting":
        default_hp = {"max_iter": 100, "max_depth": 8, "learning_rate": 0.05, "min_samples_leaf": 20, "random_state": 42}
        default_hp.update(params)
        return HistGradientBoostingRegressor(**default_hp), default_hp
    elif model_name == "XGBoost":
        default_hp = {"n_estimators": 100, "max_depth": 6, "learning_rate": 0.05, "subsample": 0.8, "colsample_bytree": 0.8, "random_state": 42, "n_jobs": -1}
        default_hp.update(params)
        return XGBRegressor(**default_hp), default_hp
    else:
        default_hp = {"n_estimators": 100, "max_depth": 10, "random_state": 42, "n_jobs": -1}
        default_hp.update(params)
        return RandomForestRegressor(**default_hp), default_hp

def train_production_model(
    model_name="Random Forest",
    plant_scope="ALL",
    feature_cols=None,
    custom_hyperparameters=None,
    notes=""
):
    """
    Executes chronological model training on bromine_ml_production_dataset:
      70% Train, 15% Val, 15% Untouched Test
      Applies TimeSeriesSplit CV on Training Set
      Applies Physics Constraint & Prediction Intervals
      Persists experiment and predictions to MySQL
    """
    ensure_production_experiment_tables()
    start_time = datetime.now()
    
    features = feature_cols or DEFAULT_FEATURE_COLS
    # Validate leakage
    validate_features_for_leakage(features)
    
    with engine.connect() as conn:
        query = """
            SELECT * FROM `bromine_ml_production_dataset`
            WHERE `is_valid` = 1
        """
        if plant_scope != "ALL":
            query += f" AND `plant_id` = '{plant_scope}'"
        query += " ORDER BY `date` ASC, `shift_num` ASC"
        
        df = pd.read_sql(text(query), conn)
        
    if len(df) < 50:
        raise ValueError(f"Insufficient valid records for training ({len(df)} records found).")
        
    # Clean NaNs in selected features
    df_clean = df.dropna(subset=features + ['hpl_base_br2_kg', 'available_bromine', 'chlorine_consumption']).copy().reset_index(drop=True)
    
    n = len(df_clean)
    n_train = int(n * 0.70)
    n_val = int(n * 0.15)
    
    train_df = df_clean.iloc[:n_train].copy()
    val_df = df_clean.iloc[n_train:n_train+n_val].copy()
    test_df = df_clean.iloc[n_train+n_val:].copy()
    
    X_train = train_df[features].values
    y_train = train_df['hpl_base_br2_kg'].values
    
    X_val = val_df[features].values
    y_val = val_df['hpl_base_br2_kg'].values
    
    X_test = test_df[features].values
    y_test = test_df['hpl_base_br2_kg'].values
    
    # 1. TimeSeriesSplit CV on Training Partition
    tscv = TimeSeriesSplit(n_splits=3)
    cv_maes, cv_rmses = [], []
    
    for tr_idx, val_idx in tscv.split(X_train):
        X_tr_f, y_tr_f = X_train[tr_idx], y_train[tr_idx]
        X_val_f, y_val_f = X_train[val_idx], y_train[val_idx]
        
        fold_model, _ = get_model_instance(model_name, custom_hyperparameters)
        fold_model.fit(X_tr_f, y_tr_f)
        pred_f = fold_model.predict(X_val_f)
        cv_maes.append(mean_absolute_error(y_val_f, pred_f))
        cv_rmses.append(np.sqrt(mean_squared_error(y_val_f, pred_f)))
        
    mean_cv_mae = round(float(np.mean(cv_maes)), 2)
    mean_cv_rmse = round(float(np.mean(cv_rmses)), 2)
    
    # 2. Train final model on entire training partition
    model, final_hp = get_model_instance(model_name, custom_hyperparameters)
    model.fit(X_train, y_train)
    
    # 3. Training & Validation Performance
    pred_train = model.predict(X_train)
    train_mae = round(float(mean_absolute_error(y_train, pred_train)), 2)
    train_rmse = round(float(np.sqrt(mean_squared_error(y_train, pred_train))), 2)
    train_r2 = round(float(r2_score(y_train, pred_train)), 4)
    
    pred_val = model.predict(X_val)
    val_mae = round(float(mean_absolute_error(y_val, pred_val)), 2)
    val_rmse = round(float(np.sqrt(mean_squared_error(y_val, pred_val))), 2)
    val_r2 = round(float(r2_score(y_val, pred_val)), 4)
    
    # 4. Untouched Test Set Evaluation
    raw_pred_test = model.predict(X_test)
    test_mae = round(float(mean_absolute_error(y_test, raw_pred_test)), 2)
    test_rmse = round(float(np.sqrt(mean_squared_error(y_test, raw_pred_test))), 2)
    test_r2 = round(float(r2_score(y_test, raw_pred_test)), 4)
    
    # 5. Physics Constraint Application on Test Set
    constrained_preds = []
    constrained_count = 0
    test_avail = test_df['available_bromine'].values
    test_cl2 = test_df['chlorine_consumption'].values
    
    for i in range(len(raw_pred_test)):
        c_res = apply_physics_constraint(raw_pred_test[i], test_avail[i], test_cl2[i])
        constrained_preds.append(c_res)
        if c_res['constraint_applied']:
            constrained_count += 1
            
    y_test_constrained = np.array([c['constrained_prediction_kg'] for c in constrained_preds])
    test_const_mae = round(float(mean_absolute_error(y_test, y_test_constrained)), 2)
    test_const_rmse = round(float(np.sqrt(mean_squared_error(y_test, y_test_constrained))), 2)
    test_const_r2 = round(float(r2_score(y_test, y_test_constrained)), 4)
    constrained_pct = round(float((constrained_count / len(test_df)) * 100.0), 2)
    
    # 6. Prediction Intervals
    train_residuals = y_train - pred_train
    intervals = compute_prediction_intervals(y_test_constrained, train_residuals, confidence_level=0.90)
    
    # 7. Evaluate Statistical Baselines
    baselines_list = evaluate_baseline_models(train_df, test_df, target_col='hpl_base_br2_kg')
    global_baseline_mae = baselines_list[0]['test_mae']
    plant_baseline_mae = baselines_list[1]['test_mae']
    beats_baseline = test_const_mae < global_baseline_mae and test_const_mae < plant_baseline_mae
    
    # 8. Feature Importance
    feat_importances = {}
    if hasattr(model, 'feature_importances_'):
        importances = model.feature_importances_
        sum_imp = np.sum(importances) + 1e-6
        for f_name, imp in zip(features, importances):
            feat_importances[f_name] = round(float((imp / sum_imp) * 100.0), 2)
        feat_importances = dict(sorted(feat_importances.items(), key=lambda item: item[1], reverse=True))
        
    duration_ms = int((datetime.now() - start_time).total_seconds() * 1000)
    exp_id = f"PROD_{model_name[:4].upper()}_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6].upper()}"
    
    exp_record = {
        "experiment_id": exp_id,
        "experiment_name": f"{model_name} Production Yield Predictor ({plant_scope})",
        "dataset_version": DATASET_VERSION,
        "target_name": "hpl_base_br2_kg",
        "model_name": model_name,
        "model_scope": "PLANT_SPECIFIC" if plant_scope != "ALL" else "GLOBAL",
        "plant_id": plant_scope,
        "feature_set_name": "ALL_SAFE",
        "features_json": json.dumps(features),
        "feature_count": len(features),
        "n_train": len(train_df),
        "n_val": len(val_df),
        "n_test": len(test_df),
        "train_date_range": f"{train_df['date'].min()} to {train_df['date'].max()}",
        "test_date_range": f"{test_df['date'].min()} to {test_df['date'].max()}",
        "cv_strategy": "TimeSeriesSplit_3Folds",
        "cv_val_mae": mean_cv_mae,
        "cv_val_rmse": mean_cv_rmse,
        "train_mae": train_mae,
        "train_rmse": train_rmse,
        "train_r2": train_r2,
        "val_mae": val_mae,
        "val_rmse": val_rmse,
        "val_r2": val_r2,
        "test_mae": test_mae,
        "test_rmse": test_rmse,
        "test_r2": test_r2,
        "baseline_global_mae": global_baseline_mae,
        "baseline_plant_mae": plant_baseline_mae,
        "beats_baseline": 1 if beats_baseline else 0,
        "physics_constraint_enabled": 1,
        "test_constrained_mae": test_const_mae,
        "test_constrained_rmse": test_const_rmse,
        "test_constrained_r2": test_const_r2,
        "constrained_predictions_count": constrained_count,
        "constrained_predictions_pct": constrained_pct,
        "hyperparameters_json": json.dumps(final_hp),
        "feature_importances_json": json.dumps(feat_importances),
        "notes": notes or f"Phase 3.3 Physics-informed model for {model_name}",
        "training_time_ms": duration_ms
    }
    
    # 9. Persist Shift-wise Test Predictions
    pred_records = []
    for i, (_, row) in enumerate(test_df.iterrows()):
        raw_p = raw_pred_test[i]
        c_info = constrained_preds[i]
        actual_p = float(row['hpl_base_br2_kg'])
        avail_p = float(row['available_bromine'])
        cl2_p = float(row['chlorine_consumption'])
        const_p = c_info['constrained_prediction_kg']
        err = round(const_p - actual_p, 2)
        abs_err = round(abs(err), 2)
        
        act_rec = (actual_p / (avail_p + 1e-6)) * 100.0 if avail_p > 0 else 0.0
        pred_rec = (const_p / (avail_p + 1e-6)) * 100.0 if avail_p > 0 else 0.0
        
        pred_records.append({
            "experiment_id": exp_id,
            "canonical_shift_id": row['canonical_shift_id'],
            "plant_id": row['plant_id'],
            "date": str(row['date']),
            "shift": row['shift'],
            "split": "TEST",
            "actual_produced_kg": round(actual_p, 2),
            "available_bromine_kg": round(avail_p, 2),
            "chlorine_consumption_kg": round(cl2_p, 2),
            "raw_ml_prediction_kg": round(float(raw_p), 2),
            "maximum_possible_kg": c_info['maximum_possible_kg'],
            "physics_constrained_prediction_kg": round(const_p, 2),
            "constraint_applied": 1 if c_info['constraint_applied'] else 0,
            "constraint_reason": c_info['constraint_reason'],
            "prediction_error_kg": err,
            "absolute_error_kg": abs_err,
            "actual_recovery_pct": round(act_rec, 2),
            "predicted_recovery_pct": round(pred_rec, 2),
            "confidence_lower_kg": float(intervals['lower_bound_kg'][i]),
            "confidence_upper_kg": float(intervals['upper_bound_kg'][i])
        })
        
    df_preds_insert = pd.DataFrame(pred_records)
    
    with engine.connect() as conn:
        conn.execute(text("""
            INSERT INTO `ml_production_experiments` (
                experiment_id, experiment_name, dataset_version, target_name, model_name, model_scope, plant_id,
                feature_set_name, features_json, feature_count, n_train, n_val, n_test, train_date_range,
                test_date_range, cv_strategy, cv_val_mae, cv_val_rmse, train_mae, train_rmse, train_r2,
                val_mae, val_rmse, val_r2, test_mae, test_rmse, test_r2, baseline_global_mae, baseline_plant_mae,
                beats_baseline, physics_constraint_enabled, test_constrained_mae, test_constrained_rmse,
                test_constrained_r2, constrained_predictions_count, constrained_predictions_pct,
                hyperparameters_json, feature_importances_json, notes, training_time_ms
            ) VALUES (
                :experiment_id, :experiment_name, :dataset_version, :target_name, :model_name, :model_scope, :plant_id,
                :feature_set_name, :features_json, :feature_count, :n_train, :n_val, :n_test, :train_date_range,
                :test_date_range, :cv_strategy, :cv_val_mae, :cv_val_rmse, :train_mae, :train_rmse, :train_r2,
                :val_mae, :val_rmse, :val_r2, :test_mae, :test_rmse, :test_r2, :baseline_global_mae, :baseline_plant_mae,
                :beats_baseline, :physics_constraint_enabled, :test_constrained_mae, :test_constrained_rmse,
                :test_constrained_r2, :constrained_predictions_count, :constrained_predictions_pct,
                :hyperparameters_json, :feature_importances_json, :notes, :training_time_ms
            )
        """), exp_record)
        
        df_preds_insert.to_sql('ml_production_predictions', conn, if_exists='append', index=False)
        conn.commit()
        
    return {
        "status": "success",
        "experiment_id": exp_id,
        "model_name": model_name,
        "plant_scope": plant_scope,
        "metrics": {
            "cv": {"mae": mean_cv_mae, "rmse": mean_cv_rmse},
            "train": {"mae": train_mae, "rmse": train_rmse, "r2": train_r2},
            "validation": {"mae": val_mae, "rmse": val_rmse, "r2": val_r2},
            "test_raw": {"mae": test_mae, "rmse": test_rmse, "r2": test_r2},
            "test_constrained": {"mae": test_const_mae, "rmse": test_const_rmse, "r2": test_const_r2}
        },
        "baselines": baselines_list,
        "beats_baseline": beats_baseline,
        "physics_constraints": {
            "enabled": True,
            "constrained_count": constrained_count,
            "constrained_pct": constrained_pct
        },
        "feature_importances": feat_importances,
        "training_time_ms": duration_ms
    }
