import time
import pandas as pd
import numpy as np
from sqlalchemy import text

try:
    from app.database import engine
    from app.ml.feature_engineering import get_feature_set
    from app.ml.training import prepare_training_data
    from app.ml.model_factory import get_model
    from app.ml.evaluation import evaluate_metrics
except ImportError:
    from backend.app.database import engine
    from backend.app.ml.feature_engineering import get_feature_set
    from backend.app.ml.training import prepare_training_data
    from backend.app.ml.model_factory import get_model
    from backend.app.ml.evaluation import evaluate_metrics

def run_threshold_sensitivity_experiments(model_name="Random Forest", feature_set_name="set_d"):
    thresholds = [100.0, 90.0, 80.0, 70.0]
    results = []
    
    feature_cols = get_feature_set(feature_set_name)
    with engine.connect() as conn:
        total_valid_shifts = pd.read_sql("SELECT COUNT(*) as c FROM `bromine_ml_dataset` WHERE `is_valid` = 1", conn).iloc[0]['c']
    
        for thresh in thresholds:
            t0 = time.time()
            q = """
                SELECT *
                FROM `bromine_ml_dataset`
                WHERE `is_valid` = 1 AND `bromine_recovery_pct` <= :thresh
                ORDER BY `date` ASC, `shift` ASC
            """
            df_sub = pd.read_sql(text(q), conn, params={"thresh": thresh})
            n_records = len(df_sub)
            n_excluded = int(total_valid_shifts - n_records)
            pct_excluded = round((n_excluded / total_valid_shifts) * 100.0, 2)
            
            # Prepare splits
            split_data = prepare_training_data(
                df_sub,
                feature_cols=feature_cols,
                target_col="bromine_recovery_pct",
                training_strategy="normal"
            )
            
            model, display_name, _ = get_model(model_name)
            model.fit(split_data.X_train, split_data.y_train)
            
            # Evaluate
            train_preds = model.predict(split_data.X_train)
            val_preds = model.predict(split_data.X_val)
            test_preds = model.predict(split_data.X_test)
            
            tr_m = evaluate_metrics(split_data.y_train, train_preds)
            val_m = evaluate_metrics(split_data.y_val, val_preds)
            te_m = evaluate_metrics(split_data.y_test, test_preds)
            
            dur_ms = int((time.time() - t0) * 1000)
            
            results.append({
                "threshold": thresh,
                "threshold_label": f"Recovery <= {int(thresh)}%",
                "total_records": n_records,
                "excluded_records": n_excluded,
                "pct_excluded": pct_excluded,
                "n_train": split_data.n_train,
                "n_val": split_data.n_val,
                "n_test": split_data.n_test,
                "train_mae": tr_m["mae"],
                "train_rmse": tr_m["rmse"],
                "train_r2": tr_m["r2"],
                "val_mae": val_m["mae"],
                "val_rmse": val_m["rmse"],
                "val_r2": val_m["r2"],
                "test_mae": te_m["mae"],
                "test_rmse": te_m["rmse"],
                "test_r2": te_m["r2"],
                "train_test_gap": round(tr_m["r2"] - te_m["r2"], 3),
                "duration_ms": dur_ms,
                "selected_as_best": False
            })
        
    best_idx = min(range(len(results)), key=lambda i: results[i]["test_mae"])
    results[best_idx]["selected_as_best"] = True
    
    return {
        "model_name": model_name,
        "feature_set_name": feature_set_name,
        "threshold_experiments": results,
        "recommended_threshold": results[best_idx]["threshold"]
    }
