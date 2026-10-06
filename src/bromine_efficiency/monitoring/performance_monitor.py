"""
performance_monitor.py — Online Model Performance and Residual Tracking.
"""

from typing import Dict, Any, List
import numpy as np
import pandas as pd

def monitor_model_residuals(
    actuals: List[float],
    predictions: List[float],
    max_acceptable_mae_kg: float = 180.0
) -> Dict[str, Any]:
    """
    Evaluates tracking error between model predictions and verified shift packed output.
    """
    if not actuals or not predictions or len(actuals) != len(predictions):
        return {
            "status": "NO_DATA",
            "recent_mae_kg": 0.0,
            "retraining_recommended": False
        }

    y_t = np.array(actuals, dtype=float)
    y_p = np.array(predictions, dtype=float)
    errors = np.abs(y_t - y_p)
    recent_mae = float(np.mean(errors))

    retrain_needed = recent_mae > max_acceptable_mae_kg

    return {
        "status": "DEGRADED" if retrain_needed else "NOMINAL",
        "sample_shifts": len(actuals),
        "recent_mae_kg": round(recent_mae, 1),
        "max_error_kg": round(float(np.max(errors)), 1),
        "retraining_recommended": retrain_needed,
        "recommendation": (
            "Model accuracy remains within operational tolerance."
            if not retrain_needed else
            "Model error has drifted beyond acceptable bounds. Schedule retraining with recent steady-state cohort."
        )
    }
