"""
drift_detection.py — Statistical Feature Drift and Distribution Shift Monitoring.
"""

from typing import Dict, Any, List
import numpy as np
import pandas as pd

def detect_distribution_drift(
    reference_data: pd.Series,
    current_data: pd.Series,
    feature_name: str,
    threshold: float = 0.20
) -> Dict[str, Any]:
    """
    Computes distribution shift via mean/std difference and quantile deviation.
    """
    ref_clean = reference_data.dropna()
    curr_clean = current_data.dropna()

    if len(ref_clean) < 10 or len(curr_clean) < 5:
        return {
            "feature": feature_name,
            "status": "INSUFFICIENT_DATA",
            "drift_score": 0.0,
            "is_drifted": False
        }

    ref_mean = float(ref_clean.mean())
    curr_mean = float(curr_clean.mean())
    ref_std = float(ref_clean.std()) if ref_clean.std() > 0 else 1.0

    # Normalized mean deviation (Z-score shift)
    mean_shift = abs(curr_mean - ref_mean) / ref_std

    # Median shift
    ref_med = float(ref_clean.median())
    curr_med = float(curr_clean.median())
    rel_med_change = abs(curr_med - ref_med) / ref_med if ref_med != 0 else 0.0

    is_drifted = mean_shift > 1.5 or rel_med_change > threshold

    return {
        "feature": feature_name,
        "status": "DRIFT_DETECTED" if is_drifted else "STABLE",
        "reference_mean": round(ref_mean, 2),
        "current_mean": round(curr_mean, 2),
        "reference_median": round(ref_med, 2),
        "current_median": round(curr_med, 2),
        "relative_change_pct": round(rel_med_change * 100.0, 1),
        "is_drifted": is_drifted
    }

def monitor_fleet_drift(reference_df: pd.DataFrame, recent_df: pd.DataFrame) -> List[Dict[str, Any]]:
    """Monitors key industrial parameters for incoming telemetry drift."""
    monitored_cols = ['bittern_gpl', 'bittern_flow_mean', 'chlorine_flow_mean', 'acid_flow_mean']
    alerts = []

    for col in monitored_cols:
        if col in reference_df.columns and col in recent_df.columns:
            drift = detect_distribution_drift(reference_df[col], recent_df[col], col)
            alerts.append(drift)

    return alerts
