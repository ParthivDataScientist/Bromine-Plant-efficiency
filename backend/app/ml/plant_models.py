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

def run_plant_wise_investigation(model_name="Random Forest", feature_set_name="set_d", recovery_threshold=70.0):
    with engine.connect() as conn:
        q = """
            SELECT *
            FROM `bromine_ml_dataset`
            WHERE `is_valid` = 1 AND `bromine_recovery_pct` <= :thresh
            ORDER BY `date` ASC, `shift` ASC
        """
        df_all = pd.read_sql(text(q), conn, params={"thresh": float(recovery_threshold)})
        
    feature_cols = get_feature_set(feature_set_name)
    results = []
    
    # 1. Scope A: Global Model (All Plants)
    split_global = prepare_training_data(
        df_all,
        feature_cols=feature_cols,
        target_col="bromine_recovery_pct",
        training_strategy="normal"
    )
    m_global, _, _ = get_model(model_name)
    m_global.fit(split_global.X_train, split_global.y_train)
    te_pred_g = m_global.predict(split_global.X_test)
    te_m_g = evaluate_metrics(split_global.y_test, te_pred_g)
    
    results.append({
        "scope": "Global Model (All Plants)",
        "plant_id": "ALL",
        "approach": "Global",
        "records": len(df_all),
        "n_train": split_global.n_train,
        "n_val": split_global.n_val,
        "n_test": split_global.n_test,
        "test_mae": te_m_g["mae"],
        "test_rmse": te_m_g["rmse"],
        "test_r2": te_m_g["r2"],
        "status": "COMPLETED",
        "notes": "Single model trained on all 8 plants without plant indicators"
    })
    
    # 2. Scope B: Global Model + Plant Indicator (One-Hot Encoded)
    df_ohe = pd.get_dummies(df_all, columns=['plant_id'], prefix='is_plant', drop_first=False)
    ohe_plant_cols = [c for c in df_ohe.columns if c.startswith('is_plant_')]
    extended_features = list(feature_cols) + ohe_plant_cols
    
    split_ohe = prepare_training_data(
        df_ohe,
        feature_cols=extended_features,
        target_col="bromine_recovery_pct",
        training_strategy="normal"
    )
    m_ohe, _, _ = get_model(model_name)
    m_ohe.fit(split_ohe.X_train, split_ohe.y_train)
    te_pred_ohe = m_ohe.predict(split_ohe.X_test)
    te_m_ohe = evaluate_metrics(split_ohe.y_test, te_pred_ohe)
    
    results.append({
        "scope": "Global Model + Plant Features",
        "plant_id": "ALL (OHE)",
        "approach": "Global + Categorical Plant",
        "records": len(df_all),
        "n_train": split_ohe.n_train,
        "n_val": split_ohe.n_val,
        "n_test": split_ohe.n_test,
        "test_mae": te_m_ohe["mae"],
        "test_rmse": te_m_ohe["rmse"],
        "test_r2": te_m_ohe["r2"],
        "status": "COMPLETED",
        "notes": "Global model with one-hot plant identifiers"
    })
    
    # 3. Scope C: Individual Plant Models (S-3 to S-10)
    all_plants = sorted(df_all['plant_id'].unique())
    for pid in all_plants:
        df_p = df_all[df_all['plant_id'] == pid].copy().reset_index(drop=True)
        n_p = len(df_p)
        
        if n_p < 150:
            results.append({
                "scope": f"Plant Model: {pid}",
                "plant_id": pid,
                "approach": "Plant-Specific",
                "records": n_p,
                "n_train": int(n_p * 0.70),
                "n_val": int(n_p * 0.15),
                "n_test": int(n_p * 0.15),
                "test_mae": None,
                "test_rmse": None,
                "test_r2": None,
                "status": "SKIPPED_SAMPLE_SIZE",
                "notes": f"Insufficient historical data ({n_p} shifts) for reliable plant-specific model"
            })
            continue
            
        split_p = prepare_training_data(
            df_p,
            feature_cols=feature_cols,
            target_col="bromine_recovery_pct",
            training_strategy="normal"
        )
        m_p, _, _ = get_model(model_name)
        m_p.fit(split_p.X_train, split_p.y_train)
        te_pred_p = m_p.predict(split_p.X_test)
        te_m_p = evaluate_metrics(split_p.y_test, te_pred_p)
        
        results.append({
            "scope": f"Plant Model: {pid}",
            "plant_id": pid,
            "approach": "Plant-Specific",
            "records": n_p,
            "n_train": split_p.n_train,
            "n_val": split_p.n_val,
            "n_test": split_p.n_test,
            "test_mae": te_m_p["mae"],
            "test_rmse": te_m_p["rmse"],
            "test_r2": te_m_p["r2"],
            "status": "COMPLETED",
            "notes": f"Dedicated model trained solely on historical shifts from {pid}"
        })
        
    return {
        "model_name": model_name,
        "feature_set_name": feature_set_name,
        "recovery_threshold": float(recovery_threshold),
        "plant_comparisons": results
    }
