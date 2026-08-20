"""
ml_prescriptive_routes.py — FastAPI Router for Phase 4 Prescriptive Optimization
Provides endpoints for feature registry, operating ranges, optimization runner,
sensitivity curves, 2D landscape, and historical backtesting.
"""

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

try:
    from app.ml_prescriptive.feature_classifier import ensure_feature_control_registry_table, FEATURE_CONTROL_DEFINITIONS
    from app.ml_prescriptive.operating_range_builder import get_plant_ranges, build_plant_operating_ranges
    from app.ml_prescriptive.optimization_engine import run_prescriptive_optimization
    from app.ml_prescriptive.recommendation_engine import get_1d_sensitivity_curve, get_2d_response_landscape
    from app.ml_prescriptive.backtesting_engine import run_historical_backtest
except ImportError:
    from backend.app.ml_prescriptive.feature_classifier import ensure_feature_control_registry_table, FEATURE_CONTROL_DEFINITIONS
    from backend.app.ml_prescriptive.operating_range_builder import get_plant_ranges, build_plant_operating_ranges
    from backend.app.ml_prescriptive.optimization_engine import run_prescriptive_optimization
    from backend.app.ml_prescriptive.recommendation_engine import get_1d_sensitivity_curve, get_2d_response_landscape
    from backend.app.ml_prescriptive.backtesting_engine import run_historical_backtest

router = APIRouter(prefix="/api/ml/prescriptive", tags=["ml-prescriptive"])

class OptimizeRequest(BaseModel):
    plant_id: str = "S-3"
    context_data: Optional[Dict[str, Any]] = None
    current_params: Optional[Dict[str, Any]] = None
    strategy: str = "OPTUNA"
    objective_mode: str = "MAX_PRODUCTION_PENALTY"
    penalty_strength: str = "MEDIUM"
    range_mode: str = "NORMAL"
    n_evaluations: int = 100

class SensitivityRequest(BaseModel):
    plant_id: str = "S-3"
    parameter_name: str = "chlorine_flow_mean"
    context_data: Optional[Dict[str, Any]] = None
    fixed_controllables: Optional[Dict[str, Any]] = None

@router.get("/features")
def get_features():
    """Returns the feature control registry."""
    try:
        ensure_feature_control_registry_table()
        return {"status": "success", "features": FEATURE_CONTROL_DEFINITIONS}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/ranges")
def get_ranges(plant_id: str = "S-3"):
    """Returns plant-specific operating ranges."""
    try:
        return {"status": "success", "plant_id": plant_id, "ranges": get_plant_ranges(plant_id)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/optimize")
def optimize_parameters(req: OptimizeRequest):
    """Executes prescriptive optimization on controllable process variables."""
    try:
        return run_prescriptive_optimization(
            plant_id=req.plant_id,
            context_data=req.context_data,
            current_params=req.current_params,
            strategy=req.strategy,
            objective_mode=req.objective_mode,
            penalty_strength=req.penalty_strength,
            range_mode=req.range_mode,
            n_evaluations=req.n_evaluations
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/sensitivity")
def get_sensitivity(req: SensitivityRequest):
    """Generates 1D model response curve for a single controllable parameter."""
    try:
        return get_1d_sensitivity_curve(
            plant_id=req.plant_id,
            parameter_name=req.parameter_name,
            context_data=req.context_data,
            fixed_controllables=req.fixed_controllables
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/landscape")
def get_landscape(plant_id: str = "S-3", param_x: str = "chlorine_flow_mean", param_y: str = "bittern_flow_mean"):
    """Generates 2D response landscape grid for top 2 controllable parameters."""
    try:
        return get_2d_response_landscape(plant_id=plant_id, param_x=param_x, param_y=param_y)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/backtest")
def get_backtest(plant_id: str = "S-3", sample_shifts: int = 15):
    """Executes historical backtest on steady-state shifts."""
    try:
        return run_historical_backtest(plant_id=plant_id, sample_shifts=sample_shifts)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
