"""
optuna_optimizer.py — Bayesian Hyperparameter Optimization for Produced Bromine Prediction
Uses Optuna with TimeSeriesSplit CV on Training partition only. Untouched test set evaluated once.
"""

import optuna
import numpy as np
import pandas as pd
from datetime import datetime
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.ensemble import RandomForestRegressor, ExtraTreesRegressor, HistGradientBoostingRegressor
from xgboost import XGBRegressor
from sqlalchemy import text

try:
    from app.database import engine
    from app.ml_production.models import train_production_model, DEFAULT_FEATURE_COLS
    from app.ml_production.leakage_guard import validate_features_for_leakage
except ImportError:
    from backend.app.database import engine
    from backend.app.ml_production.models import train_production_model, DEFAULT_FEATURE_COLS
    from backend.app.ml_production.leakage_guard import validate_features_for_leakage

optuna.logging.set_verbosity(optuna.logging.WARNING)

def run_production_optuna_study(
    model_name="Random Forest",
    plant_scope="ALL",
    n_trials=30,
    feature_cols=None
):
    """
    Executes Optuna study with TimeSeriesSplit CV on the 70% Training Partition only.
    """
    features = feature_cols or DEFAULT_FEATURE_COLS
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
        
    df_clean = df.dropna(subset=features + ['hpl_base_br2_kg', 'available_bromine', 'chlorine_consumption']).copy().reset_index(drop=True)
    
    n_train = int(len(df_clean) * 0.70)
    train_df = df_clean.iloc[:n_train]
    
    X_train = train_df[features].values
    y_train = train_df['hpl_base_br2_kg'].values
    
    tscv = TimeSeriesSplit(n_splits=3)
    
    def objective(trial):
        if model_name == "Random Forest":
            params = {
                "n_estimators": trial.suggest_int("n_estimators", 50, 200, step=25),
                "max_depth": trial.suggest_int("max_depth", 4, 16),
                "min_samples_split": trial.suggest_int("min_samples_split", 2, 10),
                "min_samples_leaf": trial.suggest_int("min_samples_leaf", 1, 6),
                "max_features": trial.suggest_float("max_features", 0.4, 1.0),
                "random_state": 42,
                "n_jobs": -1
            }
            model_cls = RandomForestRegressor
        elif model_name == "Extra Trees":
            params = {
                "n_estimators": trial.suggest_int("n_estimators", 50, 200, step=25),
                "max_depth": trial.suggest_int("max_depth", 4, 16),
                "min_samples_split": trial.suggest_int("min_samples_split", 2, 10),
                "min_samples_leaf": trial.suggest_int("min_samples_leaf", 1, 6),
                "random_state": 42,
                "n_jobs": -1
            }
            model_cls = ExtraTreesRegressor
        elif model_name == "HistGradientBoosting":
            params = {
                "max_iter": trial.suggest_int("max_iter", 50, 200, step=25),
                "max_depth": trial.suggest_int("max_depth", 3, 12),
                "learning_rate": trial.suggest_float("learning_rate", 0.01, 0.2, log=True),
                "min_samples_leaf": trial.suggest_int("min_samples_leaf", 10, 50),
                "l2_regularization": trial.suggest_float("l2_regularization", 1e-4, 10.0, log=True),
                "random_state": 42
            }
            model_cls = HistGradientBoostingRegressor
        elif model_name == "XGBoost":
            params = {
                "n_estimators": trial.suggest_int("n_estimators", 50, 200, step=25),
                "max_depth": trial.suggest_int("max_depth", 3, 10),
                "learning_rate": trial.suggest_float("learning_rate", 0.01, 0.2, log=True),
                "subsample": trial.suggest_float("subsample", 0.6, 1.0),
                "colsample_bytree": trial.suggest_float("colsample_bytree", 0.5, 1.0),
                "reg_alpha": trial.suggest_float("reg_alpha", 1e-4, 10.0, log=True),
                "reg_lambda": trial.suggest_float("reg_lambda", 1e-4, 10.0, log=True),
                "random_state": 42,
                "n_jobs": -1
            }
            model_cls = XGBRegressor
        else:
            params = {"n_estimators": 100, "max_depth": 10, "random_state": 42, "n_jobs": -1}
            model_cls = RandomForestRegressor
            
        fold_scores = []
        for tr_idx, val_idx in tscv.split(X_train):
            X_tr, y_tr = X_train[tr_idx], y_train[tr_idx]
            X_v, y_v = X_train[val_idx], y_train[val_idx]
            
            m = model_cls(**params)
            m.fit(X_tr, y_tr)
            preds = m.predict(X_v)
            fold_scores.append(mean_absolute_error(y_v, preds))
            
        return float(np.mean(fold_scores))
        
    study = optuna.create_study(direction="minimize")
    study.optimize(objective, n_trials=int(n_trials))
    
    best_hp = study.best_params
    best_cv_mae = round(float(study.best_value), 2)
    
    # Compute param importances
    try:
        raw_imp = optuna.importance.get_param_importances(study)
        param_importances = {k: round(float(v * 100.0), 2) for k, v in raw_imp.items()}
    except Exception:
        param_importances = {k: round(100.0 / len(best_hp), 2) for k in best_hp}
        
    # Retrain final model with frozen optimal hyperparameters
    final_exp = train_production_model(
        model_name=model_name,
        plant_scope=plant_scope,
        feature_cols=features,
        custom_hyperparameters=best_hp,
        notes=f"Optuna Tuned ({n_trials} trials, Best CV MAE: {best_cv_mae} kg)"
    )
    
    trials_history = []
    for t in study.trials:
        if t.value is not None:
            trials_history.append({
                "trial_number": t.number,
                "cv_mae": round(float(t.value), 2),
                "params": t.params
            })
            
    final_exp["optuna_tuning"] = {
        "n_trials": len(study.trials),
        "best_trial_number": study.best_trial.number,
        "best_cv_mae": best_cv_mae,
        "best_hyperparameters": best_hp,
        "param_importances": param_importances,
        "trials_history": trials_history
    }
    
    return final_exp
