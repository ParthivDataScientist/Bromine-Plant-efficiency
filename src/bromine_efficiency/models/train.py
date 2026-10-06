"""
train.py — End-to-End Model Training Pipeline with TimeSeriesSplit Cross-Validation.
"""

from typing import Dict, Any, Tuple
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.model_selection import TimeSeriesSplit

from bromine_efficiency.utils.logging import logger
from bromine_efficiency.features.build_features import load_and_build_training_dataset
from bromine_efficiency.models.evaluate import compute_regression_metrics
from bromine_efficiency.models.registry import model_registry

def train_production_model(
    model_type: str = "random_forest",
    version: str = "v2.1",
    n_splits: int = 3
) -> Dict[str, Any]:
    """
    Executes reproducible model training, evaluating against time-series splits.
    """
    logger.info(f"Starting training for {model_type} (version: {version})...")
    X, y, feature_names = load_and_build_training_dataset(steady_state_only=True)

    if len(X) < 50:
        logger.warning(f"Insufficient training records ({len(X)} rows). Model training requires live data.")
        return {
            "status": "SKIPPED",
            "message": "Insufficient data available in database for retraining."
        }

    # TimeSeriesSplit CV
    tscv = TimeSeriesSplit(n_splits=n_splits)
    val_metrics_list = []

    # Model instantiation
    if model_type == "random_forest":
        model = RandomForestRegressor(n_estimators=45, max_depth=10, min_samples_split=5, random_state=42, n_jobs=2)
    elif model_type == "baseline_linear":
        model = Ridge(alpha=1.0)
    else:
        model = RandomForestRegressor(n_estimators=45, max_depth=10, random_state=42)

    X_vals = X.values
    y_vals = y.values

    for fold, (train_idx, val_idx) in enumerate(tscv.split(X_vals)):
        X_train, X_val = X_vals[train_idx], X_vals[val_idx]
        y_train, y_val = y_vals[train_idx], y_vals[val_idx]

        model.fit(X_train, y_train)
        preds = model.predict(X_val)
        m = compute_regression_metrics(y_val, preds)
        val_metrics_list.append(m)
        logger.info(f"Fold {fold + 1} - R2: {m['r2']}, RMSE: {m['rmse_kg']} kg, MAE: {m['mae_kg']} kg")

    # Fit on all data for final artifact
    model.fit(X_vals, y_vals)
    final_preds = model.predict(X_vals)
    overall_metrics = compute_regression_metrics(y_vals, final_preds)

    # Determine approval status based on acceptance criteria (R2 >= 0.75)
    is_approved = overall_metrics["r2"] >= 0.75
    status = "approved" if is_approved else "candidate"

    saved_path = model_registry.save_model(
        model=model,
        model_name=model_type,
        version=version,
        metrics=overall_metrics,
        features=feature_names,
        status=status
    )

    return {
        "status": "SUCCESS",
        "model_type": model_type,
        "version": version,
        "approval_status": status,
        "artifact_path": saved_path,
        "overall_metrics": overall_metrics,
        "cv_folds": val_metrics_list
    }
