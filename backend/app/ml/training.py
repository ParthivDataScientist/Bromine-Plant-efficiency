"""
training.py — Chronological train/val/test splitting, imputer pipelines, and weighted training.
"""

import numpy as np
import pandas as pd
from typing import Dict, List, Tuple, Any, Optional
from sqlalchemy import text
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from backend.app.database import engine
from backend.app.ml.feature_engineering import FEATURE_SETS, FEATURE_LABELS
from backend.app.ml.model_factory import get_model
from backend.app.ml.evaluation import evaluate_metrics, compute_feature_importances

def load_and_split_data(
    feature_names: List[str],
    train_ratio: float = 0.70,
    val_ratio: float = 0.15
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Loads all valid records from bromine_ml_dataset, sorts chronologically,
    and performs a chronological Train / Validation / Test split.
    """
    with engine.connect() as conn:
        cols_to_load = list(set(["shift_id", "plant_id", "date", "shift", "performance_category", "bromine_recovery_pct"] + feature_names))
        cols_sql = ", ".join([f"`{c}`" for c in cols_to_load])
        sql = f"SELECT {cols_sql} FROM `bromine_ml_dataset` WHERE is_valid = 1 ORDER BY date ASC, shift ASC"
        df = pd.read_sql(sql, conn)
        
    if df.empty:
        raise ValueError("No valid records found in bromine_ml_dataset. Please rebuild dataset first.")
        
    n_total = len(df)
    n_train = int(np.floor(n_total * train_ratio))
    n_val = int(np.floor(n_total * val_ratio))
    
    train_df = df.iloc[:n_train].copy()
    val_df = df.iloc[n_train:n_train + n_val].copy()
    test_df = df.iloc[n_train + n_val:].copy()
    
    split_info = {
        "n_total": n_total,
        "n_train": len(train_df),
        "n_val": len(val_df),
        "n_test": len(test_df),
        "train_dates": (str(train_df["date"].min()), str(train_df["date"].max())),
        "val_dates": (str(val_df["date"].min()), str(val_df["date"].max())),
        "test_dates": (str(test_df["date"].min()), str(test_df["date"].max())),
    }
    
    return df, {
        "train_df": train_df,
        "val_df": val_df,
        "test_df": test_df,
        "split_info": split_info
    }

def train_and_evaluate_model(
    model_name: str,
    feature_set_key: str,
    training_strategy: str = "normal", # "normal" or "rca_weighted"
    custom_features: Optional[List[str]] = None,
    custom_params: Optional[Dict[str, Any]] = None,
    rca_weights: Optional[Dict[str, float]] = None
) -> Dict[str, Any]:
    """
    Executes a complete ML training and evaluation run:
    1. Resolves feature list
    2. Performs chronological split
    3. Fits median imputer on train data
    4. Calculates RCA sample weights if enabled
    5. Trains model
    6. Predicts and evaluates train, val, and test splits
    7. Computes feature importance
    """
    # 1. Resolve feature names
    if feature_set_key == "custom" and custom_features:
        feature_names = custom_features
        feature_set_display = "Custom Feature Selection"
    else:
        key = feature_set_key.lower().replace("-", "_")
        if key not in FEATURE_SETS:
            key = "set_d"
        feature_names = FEATURE_SETS[key]
        feature_set_display = FEATURE_LABELS.get(key, key)
        
    # Strictly exclude produced_bromine or direct target leakages
    forbidden = ["produced_bromine", "hpl_base_br2_kg", "bromine_recovery_pct", "recovery_pct", "loss_kg", "loss_mt"]
    feature_names = [f for f in feature_names if f not in forbidden]
    
    # 2. Load and split data
    df_all, split_data = load_and_split_data(feature_names)
    train_df = split_data["train_df"]
    val_df = split_data["val_df"]
    test_df = split_data["test_df"]
    split_info = split_data["split_info"]
    
    X_train_raw = train_df[feature_names].values
    y_train = train_df["bromine_recovery_pct"].values
    
    X_val_raw = val_df[feature_names].values
    y_val = val_df["bromine_recovery_pct"].values
    
    X_test_raw = test_df[feature_names].values
    y_test = test_df["bromine_recovery_pct"].values
    
    # 3. Fit Median Imputer on Train set only (Prevents data leakage)
    imputer = SimpleImputer(strategy="median", keep_empty_features=True)
    X_train = np.nan_to_num(imputer.fit_transform(X_train_raw), nan=0.0)
    X_val = np.nan_to_num(imputer.transform(X_val_raw), nan=0.0)
    X_test = np.nan_to_num(imputer.transform(X_test_raw), nan=0.0)
    
    # Standardize for linear regression
    is_linear = "linear" in model_name.lower() or "ridge" in model_name.lower()
    if is_linear:
        scaler = StandardScaler()
        X_train = scaler.fit_transform(X_train)
        X_val = scaler.transform(X_val)
        X_test = scaler.transform(X_test)
        
    # 4. Instantiate Model
    model, display_name, hyperparameters = get_model(model_name, custom_params)
    
    # 5. Training Strategy & Sample Weights
    weights_dict = rca_weights or {"BEST": 1.5, "BASELINE": 1.0, "WORST": 1.0, "NORMAL": 1.0}
    strategy_key = training_strategy.lower()
    
    if strategy_key in ("rca_weighted", "weighted"):
        strategy_display = "RCA Weighted (BEST: 1.5, BASELINE: 1.0, WORST: 1.0)"
        sample_weights = np.array([
            weights_dict.get(cat, 1.0) for cat in train_df["performance_category"]
        ])
    else:
        strategy_display = "Normal (Equal Sample Weights)"
        sample_weights = np.ones(len(train_df))
        
    # 6. Fit Model
    if strategy_key in ("rca_weighted", "weighted") and hasattr(model, "fit"):
        try:
            model.fit(X_train, y_train, sample_weight=sample_weights)
        except TypeError:
            model.fit(X_train, y_train)
    else:
        model.fit(X_train, y_train)
        
    # 7. Predict
    y_train_pred = np.clip(model.predict(X_train), 0.0, 100.0)
    y_val_pred = np.clip(model.predict(X_val), 0.0, 100.0)
    y_test_pred = np.clip(model.predict(X_test), 0.0, 100.0)
    
    # 8. Evaluate Metrics
    train_metrics = evaluate_metrics(y_train, y_train_pred)
    val_metrics = evaluate_metrics(y_val, y_val_pred)
    test_metrics = evaluate_metrics(y_test, y_test_pred)
    
    # 9. Feature Importance
    importances = compute_feature_importances(model, feature_names, X_val, y_val, display_name)
    
    # 10. Assemble Prediction Records for database storage
    def make_pred_records(df_sub, y_t, y_p, split_name):
        records = []
        for row, actual, pred in zip(df_sub.to_dict(orient="records"), y_t, y_p):
            res = round(float(actual - pred), 3)
            records.append({
                "split_type": split_name,
                "shift_id": row["shift_id"],
                "plant_id": row["plant_id"],
                "date": str(row["date"]),
                "shift": row["shift"],
                "actual_recovery": round(float(actual), 2),
                "predicted_recovery": round(float(pred), 2),
                "residual": res
            })
        return records
        
    test_pred_records = make_pred_records(test_df, y_test, y_test_pred, "test")
    val_pred_records = make_pred_records(val_df, y_val, y_val_pred, "val")
    
    return {
        "model_name": display_name,
        "feature_set_name": feature_set_display,
        "feature_set_key": feature_set_key,
        "training_strategy": strategy_display,
        "features_used": feature_names,
        "hyperparameters": hyperparameters,
        "split_info": split_info,
        "metrics": {
            "train": train_metrics,
            "validation": val_metrics,
            "test": test_metrics
        },
        "feature_importances": importances,
        "test_predictions": test_pred_records,
        "val_predictions": val_pred_records
    }


class SplitData:
    def __init__(self, X_train, y_train, X_val, y_val, X_test, y_test, n_train, n_val, n_test, train_df, val_df, test_df, sample_weights_train=None):
        self.X_train = X_train
        self.y_train = y_train
        self.X_val = X_val
        self.y_val = y_val
        self.X_test = X_test
        self.y_test = y_test
        self.n_train = n_train
        self.n_val = n_val
        self.n_test = n_test
        self.train_df = train_df
        self.val_df = val_df
        self.test_df = test_df
        self.sample_weights_train = sample_weights_train

def prepare_training_data(
    df: pd.DataFrame,
    feature_cols: List[str],
    target_col: str = "bromine_recovery_pct",
    training_strategy: str = "normal",
    train_ratio: float = 0.70,
    val_ratio: float = 0.15
) -> SplitData:
    """
    Takes any DataFrame, fits SimpleImputer on train partition only,
    and returns a clean SplitData object with X and y arrays.
    """
    df_sorted = df.sort_values(by=["date", "shift"]).reset_index(drop=True)
    n = len(df_sorted)
    n_train = int(np.floor(n * train_ratio))
    n_val = int(np.floor(n * val_ratio))
    
    train_df = df_sorted.iloc[:n_train].copy()
    val_df = df_sorted.iloc[n_train:n_train+n_val].copy()
    test_df = df_sorted.iloc[n_train+n_val:].copy()
    
    # Extract features
    valid_features = [c for c in feature_cols if c in df_sorted.columns]
    X_train_raw = train_df[valid_features].values
    X_val_raw = val_df[valid_features].values
    X_test_raw = test_df[valid_features].values
    
    y_train = train_df[target_col].values
    y_val = val_df[target_col].values
    y_test = test_df[target_col].values
    
    imputer = SimpleImputer(strategy="median", keep_empty_features=True)
    X_train = np.nan_to_num(imputer.fit_transform(X_train_raw), nan=0.0)
    X_val = np.nan_to_num(imputer.transform(X_val_raw), nan=0.0)
    X_test = np.nan_to_num(imputer.transform(X_test_raw), nan=0.0)
    
    weights = np.ones(len(train_df))
    if training_strategy == "rca_weighted" and "performance_category" in train_df.columns:
        cats = train_df["performance_category"].values
        weights = np.where(cats == "BEST", 1.5, np.where(cats == "WORST", 1.0, 1.0))
        
    return SplitData(
        X_train=X_train,
        y_train=y_train,
        X_val=X_val,
        y_val=y_val,
        X_test=X_test,
        y_test=y_test,
        n_train=len(train_df),
        n_val=len(val_df),
        n_test=len(test_df),
        train_df=train_df,
        val_df=val_df,
        test_df=test_df,
        sample_weights_train=weights
    )
