"""
uncertainty_calibration.py — Split-Conformal Prediction Uncertainty Calibration
Calibrates empirical non-conformity scores on a dedicated calibration partition to achieve genuine 90% coverage.
"""

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sqlalchemy import text
try:
    from app.database import engine
except ImportError:
    from backend.app.database import engine

def calibrate_conformal_interval(model, X_calib, y_calib, alpha=0.10):
    """
    Computes conformal non-conformity score quantile:
      q_hat = Quantile( |y - y_hat|, ceil((n + 1)(1 - alpha)) / n )
    """
    preds_calib = model.predict(X_calib)
    abs_errors = np.abs(y_calib - preds_calib)
    
    n = len(y_calib)
    q_level = min(1.0, np.ceil((n + 1) * (1.0 - alpha)) / n)
    q_hat = np.quantile(abs_errors, q_level)
    
    return float(q_hat)

def predict_conformal_interval(model, X_new, q_hat):
    """
    Applies conformal margin to new inputs:
      [max(0, pred - q_hat), pred + q_hat]
    """
    y_pred = model.predict(X_new)
    lower = np.maximum(0.0, y_pred - q_hat)
    upper = y_pred + q_hat
    return y_pred, lower, upper
