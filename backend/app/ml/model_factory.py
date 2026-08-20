"""
model_factory.py — Model instantiation and hyperparameter configurations.
"""

from typing import Dict, Any, Optional
from sklearn.linear_model import Ridge, LinearRegression
from sklearn.ensemble import RandomForestRegressor, HistGradientBoostingRegressor
import xgboost as xgb

SUPPORTED_MODELS = {
    "linear_regression": "Linear Regression",
    "random_forest": "Random Forest",
    "hist_gradient_boosting": "HistGradientBoosting",
    "xgboost": "XGBoost"
}

def normalize_model_key(m_str: str) -> str:
    s = str(m_str).lower().replace(" ", "").replace("_", "").replace("-", "")
    if "linear" in s or "ridge" in s:
        return "linear_regression"
    elif "forest" in s or "rf" in s:
        return "random_forest"
    elif "hist" in s or "hgb" in s:
        return "hist_gradient_boosting"
    elif "xgb" in s or "boost" in s:
        return "xgboost"
    return "xgboost"

def get_model(model_name: str, custom_params: Optional[Dict[str, Any]] = None):
    """Instantiates the specified regression model with default or custom hyperparameters."""
    key = normalize_model_key(model_name)
    params = custom_params or {}
    
    if key == "linear_regression":
        # Using Ridge with small regularization for numerical stability across collinear sensors
        alpha = float(params.get("alpha", 1.0))
        model = Ridge(alpha=alpha, random_state=42)
        display_name = "Linear Regression (Ridge)"
        hp = {"alpha": alpha}
        
    elif key == "random_forest":
        n_est = int(params.get("n_estimators", 100))
        max_d = int(params.get("max_depth", 12)) if params.get("max_depth") else 12
        min_samples = int(params.get("min_samples_split", 4))
        model = RandomForestRegressor(
            n_estimators=n_est,
            max_depth=max_d,
            min_samples_split=min_samples,
            random_state=42,
            n_jobs=-1
        )
        display_name = "Random Forest Regressor"
        hp = {"n_estimators": n_est, "max_depth": max_d, "min_samples_split": min_samples}
        
    elif key == "hist_gradient_boosting":
        max_iter = int(params.get("max_iter", 150))
        max_d = int(params.get("max_depth", 8)) if params.get("max_depth") else 8
        lr = float(params.get("learning_rate", 0.08))
        model = HistGradientBoostingRegressor(
            max_iter=max_iter,
            max_depth=max_d,
            learning_rate=lr,
            random_state=42
        )
        display_name = "HistGradientBoosting Regressor"
        hp = {"max_iter": max_iter, "max_depth": max_d, "learning_rate": lr}
        
    elif key == "xgboost":
        n_est = int(params.get("n_estimators", 150))
        max_d = int(params.get("max_depth", 6))
        lr = float(params.get("learning_rate", 0.08))
        subsample = float(params.get("subsample", 0.85))
        colsample = float(params.get("colsample_bytree", 0.85))
        model = xgb.XGBRegressor(
            n_estimators=n_est,
            max_depth=max_d,
            learning_rate=lr,
            subsample=subsample,
            colsample_bytree=colsample,
            random_state=42,
            n_jobs=-1
        )
        display_name = "XGBoost Regressor"
        hp = {
            "n_estimators": n_est,
            "max_depth": max_d,
            "learning_rate": lr,
            "subsample": subsample,
            "colsample_bytree": colsample
        }
    else:
        raise ValueError(f"Unknown model name: {model_name}")
        
    return model, display_name, hp
