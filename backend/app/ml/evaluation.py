"""
evaluation.py — Calculation of real performance metrics, residuals, and feature importance.
"""

import numpy as np
import pandas as pd
from typing import Dict, List, Any, Tuple, Optional
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.inspection import permutation_importance
import shap

def evaluate_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    """Calculates MAE, RMSE, R² safely."""
    mae = float(mean_absolute_error(y_true, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    r2 = float(r2_score(y_true, y_pred))
    return {
        "mae": round(mae, 3),
        "rmse": round(rmse, 3),
        "r2": round(r2, 4)
    }

def compute_feature_importances(
    model: Any,
    feature_names: List[str],                       
    X_val: np.ndarray,                      
    y_val: np.ndarray,                      
    model_name: str                     
) -> List[Dict[str, Any]]:                      
    """
    Computes real feature importance scores.
    Uses tree feature_importances_, SHAP summary, or permutation importance.
    """
    importances = []
    
    # 1. Native tree feature importances if available
    if hasattr(model, "feature_importances_"):
        raw_imp = model.feature_importances_
        imp_type = "Model Gini / Gain Importance"
        
        # Try SHAP on a subsample of validation set for enhanced interpretability
        try:
            sample_size = min(200, len(X_val))
            explainer = shap.TreeExplainer(model)
            shap_values = explainer.shap_values(X_val[:sample_size])
            mean_shap = np.abs(shap_values).mean(axis=0)
            if len(mean_shap) == len(feature_names):
                raw_imp = mean_shap
                imp_type = "SHAP Mean |Value|"
        except Exception:
            pass # fallback to native feature_importances_
            
    elif hasattr(model, "coef_"):
        # Linear models: use absolute coefficient values
        raw_imp = np.abs(model.coef_)
        imp_type = "Standardized Coefficient Magnitude"
    else:
        # Fallback: Permutation importance
        res = permutation_importance(model, X_val, y_val, n_repeats=5, random_state=42)
        raw_imp = res.importances_mean
        imp_type = "Permutation Importance"
        
    tot = float(np.sum(raw_imp)) if np.sum(raw_imp) > 0 else 1.0
    
    for fname, score in zip(feature_names, raw_imp):
        norm_score = round(float((score / tot) * 100.0), 2)
        importances.append({
            "feature_name": fname,
            "importance_score": norm_score,
            "raw_score": round(float(score), 6),
            "importance_type": imp_type
        })
        
    importances.sort(key=lambda x: x["importance_score"], reverse=True)
    for rank, item in enumerate(importances, start=1):
        item["rank"] = rank
        
    return importances
