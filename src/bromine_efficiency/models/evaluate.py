"""
evaluate.py — Statistical Evaluation Metrics, Error Distributions, and Parity Benchmarks.
"""

from typing import Dict, Any, List
import numpy as np
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score

def compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, Any]:
    """
    Computes industry-standard regression metrics and residual statistics.
    """
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)

    valid_mask = ~np.isnan(y_true) & ~np.isnan(y_pred)
    y_t = y_true[valid_mask]
    y_p = y_pred[valid_mask]

    if len(y_t) < 2:
        return {
            "r2": 0.0,
            "rmse_kg": 0.0,
            "mae_kg": 0.0,
            "mape_pct": 0.0,
            "sample_size": len(y_t),
            "residual_mean": 0.0,
            "residual_std": 0.0
        }

    r2 = float(r2_score(y_t, y_p))
    rmse = float(np.sqrt(mean_squared_error(y_t, y_p)))
    mae = float(mean_absolute_error(y_t, y_p))

    # Safe MAPE (avoid division by near-zero)
    non_zero = y_t > 10.0
    mape = float(np.mean(np.abs((y_t[non_zero] - y_p[non_zero]) / y_t[non_zero])) * 100.0) if np.any(non_zero) else 0.0

    residuals = y_t - y_p

    return {
        "r2": round(r2, 4),
        "rmse_kg": round(rmse, 2),
        "mae_kg": round(mae, 2),
        "mape_pct": round(mape, 2),
        "sample_size": len(y_t),
        "residual_mean": round(float(np.mean(residuals)), 2),
        "residual_std": round(float(np.std(residuals)), 2),
        "residual_p5": round(float(np.percentile(residuals, 5)), 2),
        "residual_p95": round(float(np.percentile(residuals, 95)), 2)
    }

def generate_parity_data(y_true: np.ndarray, y_pred: np.ndarray, max_points: int = 200) -> List[Dict[str, float]]:
    """Generates subsampled actual vs predicted parity points for visualization."""
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)

    valid_mask = ~np.isnan(y_true) & ~np.isnan(y_pred)
    y_t = y_true[valid_mask]
    y_p = y_pred[valid_mask]

    n = len(y_t)
    if n == 0:
        return []

    step = max(1, n // max_points)
    points = []
    for i in range(0, n, step):
        points.append({
            "actual_kg": round(float(y_t[i]), 1),
            "predicted_kg": round(float(y_p[i]), 1),
            "error_kg": round(float(y_p[i] - y_t[i]), 1)
        })
    return points
