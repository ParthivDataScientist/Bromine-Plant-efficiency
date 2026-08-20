import time
import json
import uuid
import datetime
import optuna
import pandas as pd
import numpy as np
from sqlalchemy import text
from sklearn.model_selection import TimeSeriesSplit
from sklearn.ensemble import RandomForestRegressor, HistGradientBoostingRegressor
import xgboost as xgb

try:
    from app.database import engine
    from app.ml.feature_engineering import get_feature_set
    from app.ml.training import prepare_training_data
    from app.ml.evaluation import evaluate_metrics
except ImportError:
    from backend.app.database import engine
    from backend.app.ml.feature_engineering import get_feature_set
    from backend.app.ml.training import prepare_training_data
    from backend.app.ml.evaluation import evaluate_metrics

optuna.logging.set_verbosity(optuna.logging.WARNING)

def run_optuna_study(
    model_name="XGBoost",
    feature_set_name="set_d",
    recovery_threshold=70.0,
    prediction_scenario="FULL_SHIFT",
    plant_scope="ALL",
    n_trials=30
):
    study_id = f"OPT_{model_name[:4].upper()}_{datetime.datetime.now().strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6].upper()}"
    study_name = f"Optuna {model_name} Tuning (Threshold <= {int(recovery_threshold)}%)"
    started_at = datetime.datetime.now()
    
    with engine.connect() as conn:
        query = """
            SELECT *
            FROM `bromine_ml_dataset`
            WHERE `is_valid` = 1 AND `bromine_recovery_pct` <= :thresh
        """
        params = {"thresh": float(recovery_threshold)}
        if plant_scope != "ALL":
            query += " AND `plant_id` = :pid"
            params["pid"] = plant_scope
            
        query += " ORDER BY `date` ASC, `shift` ASC"
        df = pd.read_sql(text(query), conn, params=params)
    
    if len(df) < 100:
        return {"error": "Insufficient records for Optuna hyperparameter study"}
        
    feature_cols = get_feature_set(feature_set_name)
    split_data = prepare_training_data(
        df,
        feature_cols=feature_cols,
        target_col="bromine_recovery_pct",
        training_strategy="normal"
    )
    
    X_train_full = split_data.X_train
    y_train_full = split_data.y_train
    X_val = split_data.X_val
    y_val = split_data.y_val
    X_test = split_data.X_test
    y_test = split_data.y_test
    
    tscv = TimeSeriesSplit(n_splits=3)
    study = optuna.create_study(direction="minimize", study_name=study_id)
    trials_log = []
    
    def objective(trial):
        t_start = time.time()
        if model_name == "Random Forest":
            params = {
                "n_estimators": trial.suggest_int("n_estimators", 50, 200, step=25),
                "max_depth": trial.suggest_int("max_depth", 4, 16),
                "min_samples_split": trial.suggest_int("min_samples_split", 2, 10),
                "min_samples_leaf": trial.suggest_int("min_samples_leaf", 1, 6),
                "max_features": trial.suggest_float("max_features", 0.4, 1.0)
            }
            model_cls = RandomForestRegressor
        elif model_name == "HistGradientBoosting":
            params = {
                "learning_rate": trial.suggest_float("learning_rate", 0.01, 0.2, log=True),
                "max_iter": trial.suggest_int("max_iter", 50, 200, step=25),
                "max_depth": trial.suggest_int("max_depth", 3, 10),
                "min_samples_leaf": trial.suggest_int("min_samples_leaf", 10, 40),
                "l2_regularization": trial.suggest_float("l2_regularization", 1e-4, 10.0, log=True)
            }
            model_cls = HistGradientBoostingRegressor
        else:
            params = {
                "n_estimators": trial.suggest_int("n_estimators", 50, 250, step=25),
                "max_depth": trial.suggest_int("max_depth", 3, 9),
                "learning_rate": trial.suggest_float("learning_rate", 0.01, 0.2, log=True),
                "min_child_weight": trial.suggest_int("min_child_weight", 1, 8),
                "subsample": trial.suggest_float("subsample", 0.6, 1.0),
                "colsample_bytree": trial.suggest_float("colsample_bytree", 0.5, 1.0),
                "reg_alpha": trial.suggest_float("reg_alpha", 1e-3, 10.0, log=True),
                "reg_lambda": trial.suggest_float("reg_lambda", 1e-3, 10.0, log=True)
            }
            model_cls = xgb.XGBRegressor
            
        cv_rmse_scores = []
        cv_mae_scores = []
        for train_idx, val_idx in tscv.split(X_train_full):
            X_tr, X_va = X_train_full[train_idx], X_train_full[val_idx]
            y_tr, y_va = y_train_full[train_idx], y_train_full[val_idx]
            
            m = model_cls(random_state=42, **params)
            m.fit(X_tr, y_tr)
            preds = m.predict(X_va)
            eval_res = evaluate_metrics(y_va, preds)
            cv_rmse_scores.append(eval_res["rmse"])
            cv_mae_scores.append(eval_res["mae"])
            
        mean_cv_rmse = float(np.mean(cv_rmse_scores))
        
        final_m = model_cls(random_state=42, **params)
        final_m.fit(X_train_full, y_train_full)
        val_eval = evaluate_metrics(y_val, final_m.predict(X_val))
        
        dur_ms = int((time.time() - t_start) * 1000)
        
        trials_log.append({
            "study_id": study_id,
            "trial_number": trial.number,
            "status": "COMPLETED",
            "hyperparameters": json.dumps(params),
            "objective_value": round(mean_cv_rmse, 3),
            "validation_mae": round(val_eval["mae"], 3),
            "validation_rmse": round(val_eval["rmse"], 3),
            "validation_r2": round(val_eval["r2"], 4),
            "duration_ms": dur_ms
        })
        
        return mean_cv_rmse
        
    study.optimize(objective, n_trials=n_trials, timeout=180)
    completed_at = datetime.datetime.now()
    
    best_params = study.best_params
    if model_name == "Random Forest":
        best_model = RandomForestRegressor(random_state=42, **best_params)
    elif model_name == "HistGradientBoosting":
        best_model = HistGradientBoostingRegressor(random_state=42, **best_params)
    else:
        best_model = xgb.XGBRegressor(random_state=42, **best_params)
        
    best_model.fit(X_train_full, y_train_full)
    
    train_eval = evaluate_metrics(y_train_full, best_model.predict(X_train_full))
    val_eval = evaluate_metrics(y_val, best_model.predict(X_val))
    test_eval = evaluate_metrics(y_test, best_model.predict(X_test))
    
    train_test_gap = round(train_eval["r2"] - test_eval["r2"], 3)
    
    param_importances = {}
    try:
        raw_imp = optuna.importance.get_param_importances(study)
        param_importances = {k: round(float(v) * 100.0, 1) for k, v in raw_imp.items()}
    except Exception:
        pass
        
    with engine.connect() as conn:
        insert_study_sql = text("""
            INSERT INTO `ml_optuna_studies` (
                study_id, study_name, model_name, feature_set_name, recovery_threshold,
                prediction_scenario, plant_scope, objective_metric, direction,
                number_of_trials, completed_trials, pruned_trials, best_trial_number,
                best_objective_value, best_hyperparameters, test_mae, test_rmse, test_r2,
                train_test_gap, started_at, completed_at
            ) VALUES (
                :study_id, :study_name, :model_name, :feature_set_name, :recovery_threshold,
                :prediction_scenario, :plant_scope, 'VAL_RMSE', 'MINIMIZE',
                :number_of_trials, :completed_trials, :pruned_trials, :best_trial_number,
                :best_objective_value, :best_hyperparameters, :test_mae, :test_rmse, :test_r2,
                :train_test_gap, :started_at, :completed_at
            )
        """)
        
        conn.execute(insert_study_sql, {
            "study_id": study_id,
            "study_name": study_name,
            "model_name": model_name,
            "feature_set_name": feature_set_name,
            "recovery_threshold": float(recovery_threshold),
            "prediction_scenario": prediction_scenario,
            "plant_scope": plant_scope,
            "number_of_trials": n_trials,
            "completed_trials": len(study.trials),
            "pruned_trials": 0,
            "best_trial_number": study.best_trial.number,
            "best_objective_value": round(study.best_value, 3),
            "best_hyperparameters": json.dumps(best_params),
            "test_mae": test_eval["mae"],
            "test_rmse": test_eval["rmse"],
            "test_r2": test_eval["r2"],
            "train_test_gap": train_test_gap,
            "started_at": started_at,
            "completed_at": completed_at
        })
        
        insert_trial_sql = text("""
            INSERT INTO `ml_optuna_trials` (
                study_id, trial_number, status, hyperparameters, objective_value,
                validation_mae, validation_rmse, validation_r2, duration_ms
            ) VALUES (
                :study_id, :trial_number, :status, :hyperparameters, :objective_value,
                :validation_mae, :validation_rmse, :validation_r2, :duration_ms
            )
        """)
        for t_item in trials_log:
            conn.execute(insert_trial_sql, t_item)
            
        conn.commit()
    
    return {
        "study_id": study_id,
        "study_name": study_name,
        "model_name": model_name,
        "recovery_threshold": float(recovery_threshold),
        "completed_trials": len(study.trials),
        "best_trial_number": study.best_trial.number,
        "best_objective_value": round(study.best_value, 3),
        "best_hyperparameters": best_params,
        "param_importances": param_importances,
        "metrics": {
            "train": {"mae": train_eval["mae"], "rmse": train_eval["rmse"], "r2": train_eval["r2"]},
            "val": {"mae": val_eval["mae"], "rmse": val_eval["rmse"], "r2": val_eval["r2"]},
            "test": {"mae": test_eval["mae"], "rmse": test_eval["rmse"], "r2": test_eval["r2"]}
        },
        "train_test_gap": train_test_gap,
        "trials_history": trials_log
    }

def get_optuna_studies_list():
    with engine.connect() as conn:
        q = "SELECT * FROM `ml_optuna_studies` ORDER BY `created_at` DESC LIMIT 20"
        rows = conn.execute(text(q)).mappings().all()
        return [dict(r) for r in rows]

def get_optuna_study_details(study_id):
    with engine.connect() as conn:
        q_study = text("SELECT * FROM `ml_optuna_studies` WHERE `study_id` = :sid")
        study_row = conn.execute(q_study, {"sid": study_id}).mappings().first()
        if not study_row:
            return None
        
        q_trials = text("SELECT * FROM `ml_optuna_trials` WHERE `study_id` = :sid ORDER BY `trial_number` ASC")
        trial_rows = conn.execute(q_trials, {"sid": study_id}).mappings().all()
        
    res = dict(study_row)
    if isinstance(res.get("best_hyperparameters"), str):
        try:
            res["best_hyperparameters"] = json.loads(res["best_hyperparameters"])
        except Exception:
            pass
            
    trials = []
    for tr in trial_rows:
        t_dict = dict(tr)
        if isinstance(t_dict.get("hyperparameters"), str):
            try:
                t_dict["hyperparameters"] = json.loads(t_dict["hyperparameters"])
            except Exception:
                pass
        trials.append(t_dict)
        
    res["trials"] = trials
    return res
