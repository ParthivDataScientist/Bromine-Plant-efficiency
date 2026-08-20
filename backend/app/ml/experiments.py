"""
experiments.py — Experiment execution, database logging, and metric comparison.
"""

import time
import json
import uuid
import pandas as pd
from datetime import datetime
from typing import Dict, List, Any, Optional
from sqlalchemy import text
from backend.app.database import engine
from backend.app.ml.training import train_and_evaluate_model

def run_experiment(
    model_name: str = "XGBoost",
    feature_set_name: str = "set_d",
    training_strategy: str = "normal",
    custom_features: Optional[List[str]] = None,
    custom_params: Optional[Dict[str, Any]] = None,
    notes: str = ""
) -> Dict[str, Any]:
    """Runs a complete ML experiment, calculates all real metrics, and persists to MySQL."""
    start_time = time.time()
    exp_time_str = datetime.now().strftime("%Y%m%d_%H%M%S")
    exp_uuid = str(uuid.uuid4())[:6].upper()
    exp_id = f"EXP_{model_name.upper().replace(' ', '')[:4]}_{exp_time_str}_{exp_uuid}"
    exp_name = f"{model_name} on {feature_set_name.upper()} ({training_strategy.upper()})"
    
    # Train and evaluate
    res = train_and_evaluate_model(
        model_name=model_name,
        feature_set_key=feature_set_name,
        training_strategy=training_strategy,
        custom_features=custom_features,
        custom_params=custom_params
    )
    
    duration_ms = int((time.time() - start_time) * 1000)
    
    split_info = res["split_info"]
    train_m = res["metrics"]["train"]
    val_m = res["metrics"]["validation"]
    test_m = res["metrics"]["test"]
    
    # Persist to database
    with engine.connect() as conn:
        # 1. Insert into ml_experiments
        insert_exp_sql = text("""
            INSERT INTO `ml_experiments` (
                experiment_id, experiment_name, model_name, feature_set_name, training_strategy,
                features_used, target, train_start_date, train_end_date, val_start_date, val_end_date,
                test_start_date, test_end_date, n_train, n_val, n_test, hyperparameters,
                train_mae, train_rmse, train_r2, val_mae, val_rmse, val_r2,
                test_mae, test_rmse, test_r2, training_time_ms, status, notes
            ) VALUES (
                :exp_id, :exp_name, :model_name, :feat_set, :strat,
                :features_used, :target, :train_s, :train_e, :val_s, :val_e,
                :test_s, :test_e, :n_train, :n_val, :n_test, :hp,
                :tr_mae, :tr_rmse, :tr_r2, :val_mae, :val_rmse, :val_r2,
                :te_mae, :te_rmse, :te_r2, :dur_ms, 'COMPLETED', :notes
            )
        """)
        conn.execute(insert_exp_sql, {
            "exp_id": exp_id,
            "exp_name": exp_name,
            "model_name": res["model_name"],
            "feat_set": res["feature_set_name"],
            "strat": res["training_strategy"],
            "features_used": json.dumps(res["features_used"]),
            "target": "bromine_recovery_pct",
            "train_s": split_info["train_dates"][0],
            "train_e": split_info["train_dates"][1],
            "val_s": split_info["val_dates"][0],
            "val_e": split_info["val_dates"][1],
            "test_s": split_info["test_dates"][0],
            "test_e": split_info["test_dates"][1],
            "n_train": split_info["n_train"],
            "n_val": split_info["n_val"],
            "n_test": split_info["n_test"],
            "hp": json.dumps(res["hyperparameters"]),
            "tr_mae": train_m["mae"],
            "tr_rmse": train_m["rmse"],
            "tr_r2": train_m["r2"],
            "val_mae": val_m["mae"],
            "val_rmse": val_m["rmse"],
            "val_r2": val_m["r2"],
            "te_mae": test_m["mae"],
            "te_rmse": test_m["rmse"],
            "te_r2": test_m["r2"],
            "dur_ms": duration_ms,
            "notes": notes
        })
        
        # 2. Insert test predictions
        all_preds = [dict(p, experiment_id=exp_id) for p in (res["test_predictions"] + res["val_predictions"])]
        if all_preds:
            df_p = pd.DataFrame(all_preds)
            df_p.to_sql("ml_experiment_predictions", con=conn, if_exists="append", index=False, chunksize=1000)
            
        # 3. Insert feature importances
        all_imps = [dict(imp, experiment_id=exp_id) for imp in res["feature_importances"]]
        if all_imps:
            df_imp = pd.DataFrame(all_imps)
            if "raw_score" in df_imp.columns:
                df_imp = df_imp.drop(columns=["raw_score"])
            df_imp.to_sql("ml_feature_importances", con=conn, if_exists="append", index=False, chunksize=1000)
            
        conn.commit()
        
    return {
        "experiment_id": exp_id,
        "experiment_name": exp_name,
        "model_name": res["model_name"],
        "feature_set_name": res["feature_set_name"],
        "training_strategy": res["training_strategy"],
        "metrics": res["metrics"],
        "hyperparameters": res["hyperparameters"],
        "split_info": split_info,
        "training_time_ms": duration_ms,
        "feature_importances": res["feature_importances"],
        "test_predictions": res["test_predictions"]
    }

def train_all_benchmark_models() -> List[Dict[str, Any]]:
    """Runs all 4 models on standard feature set (Set D) for side-by-side benchmarking."""
    models = ["Linear Regression", "Random Forest", "HistGradientBoosting", "XGBoost"]
    results = []
    for m in models:
        print(f"[BENCHMARK] Training {m}...", flush=True)
        res = run_experiment(
            model_name=m,
            feature_set_name="set_d",
            training_strategy="normal",
            notes="Automated benchmark run on standard Set D features"
        )
        results.append(res)
    return results

def get_experiments_history() -> List[Dict[str, Any]]:
    """Retrieves all past experiment runs from MySQL database."""
    with engine.connect() as conn:
        sql = text("""
            SELECT 
                experiment_id, experiment_name, model_name, feature_set_name, training_strategy,
                train_mae, train_rmse, train_r2,
                val_mae, val_rmse, val_r2,
                test_mae, test_rmse, test_r2,
                n_train, n_val, n_test,
                training_time_ms, status, created_at
            FROM ml_experiments
            ORDER BY created_at DESC
        """)
        rows = [dict(r) for r in conn.execute(sql).mappings().all()]
        for r in rows:
            r["created_at"] = str(r["created_at"])
        return rows

def get_experiment_details(exp_id: str) -> Optional[Dict[str, Any]]:
    """Retrieves full details of a specific experiment including predictions and importances."""
    with engine.connect() as conn:
        exp_sql = text("SELECT * FROM ml_experiments WHERE experiment_id = :exp_id")
        exp = conn.execute(exp_sql, {"exp_id": exp_id}).mappings().first()
        if not exp:
            return None
        exp_dict = dict(exp)
        exp_dict["features_used"] = json.loads(exp_dict["features_used"]) if isinstance(exp_dict["features_used"], str) else exp_dict["features_used"]
        exp_dict["hyperparameters"] = json.loads(exp_dict["hyperparameters"]) if isinstance(exp_dict["hyperparameters"], str) else exp_dict["hyperparameters"]
        exp_dict["created_at"] = str(exp_dict["created_at"])
        
        # Predictions (test split)
        pred_sql = text("""
            SELECT shift_id, plant_id, date, shift, actual_recovery, predicted_recovery, residual
            FROM ml_experiment_predictions
            WHERE experiment_id = :exp_id AND split_type = 'test'
            ORDER BY date ASC, shift ASC
        """)
        preds = [dict(r) for r in conn.execute(pred_sql, {"exp_id": exp_id}).mappings().all()]
        for p in preds:
            p["date"] = str(p["date"])
            
        # Feature importances
        imp_sql = text("""
            SELECT feature_name, importance_score, `rank`, importance_type
            FROM ml_feature_importances
            WHERE experiment_id = :exp_id
            ORDER BY `rank` ASC
        """)
        imps = [dict(r) for r in conn.execute(imp_sql, {"exp_id": exp_id}).mappings().all()]
        
        exp_dict["test_predictions"] = preds
        exp_dict["feature_importances"] = imps
        return exp_dict

def get_model_comparison_data() -> Dict[str, Any]:
    """
    Returns side-by-side metrics comparing the latest run of each model type
    for rendering comparison bar charts and leaderboards.
    """
    with engine.connect() as conn:
        sql = text("""
            SELECT e.*
            FROM ml_experiments e
            INNER JOIN (
                SELECT model_name, MAX(created_at) as max_created
                FROM ml_experiments
                GROUP BY model_name
            ) latest ON e.model_name = latest.model_name AND e.created_at = latest.max_created
            ORDER BY e.test_r2 DESC
        """)
        rows = [dict(r) for r in conn.execute(sql).mappings().all()]
        
        models_data = []
        for r in rows:
            models_data.append({
                "experiment_id": r["experiment_id"],
                "model_name": r["model_name"],
                "feature_set": r["feature_set_name"],
                "strategy": r["training_strategy"],
                "test_mae": round(float(r["test_mae"] or 0.0), 3),
                "test_rmse": round(float(r["test_rmse"] or 0.0), 3),
                "test_r2": round(float(r["test_r2"] or 0.0), 4),
                "train_r2": round(float(r["train_r2"] or 0.0), 4),
                "val_r2": round(float(r["val_r2"] or 0.0), 4),
                "training_time_ms": r["training_time_ms"],
                "created_at": str(r["created_at"])
            })
            
        return {
            "comparison": models_data,
            "best_model": models_data[0] if models_data else None
        }
