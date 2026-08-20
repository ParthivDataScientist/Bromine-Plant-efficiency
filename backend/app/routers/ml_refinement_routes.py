"""
ml_refinement_routes.py — FastAPI Router for Phase 3.4 Operational Refinement Lab
Provides endpoints for Shift Planning (Model A), Live Checkpoints (Model B), Data Quality Audits,
Plant Intelligence, and Live Prediction Curves.
"""

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

try:
    from app.ml_refinement.target_audit import run_data_quality_audit, get_target_distribution_stats
    from app.ml_refinement.feature_registry import ensure_feature_registry_table, FEATURE_STAGE_DEFINITIONS
    from app.ml_refinement.planning_model import train_shift_planning_model
    from app.ml_refinement.live_checkpoint_models import train_live_checkpoint_models, get_shift_live_curve
    from app.ml_refinement.plant_intelligence import get_plant_diagnostic_intelligence
except ImportError:
    from backend.app.ml_refinement.target_audit import run_data_quality_audit, get_target_distribution_stats
    from backend.app.ml_refinement.feature_registry import ensure_feature_registry_table, FEATURE_STAGE_DEFINITIONS
    from backend.app.ml_refinement.planning_model import train_shift_planning_model
    from backend.app.ml_refinement.live_checkpoint_models import train_live_checkpoint_models, get_shift_live_curve
    from backend.app.ml_refinement.plant_intelligence import get_plant_diagnostic_intelligence

router = APIRouter(prefix="/api/ml-refinement", tags=["ml-refinement"])

class PlanningTrainRequest(BaseModel):
    model_name: str = "Random Forest"
    plant_scope: str = "ALL"
    regime: str = "STEADY_STATE_RECORDS"

class LiveCheckpointRequest(BaseModel):
    model_name: str = "Random Forest"
    plant_scope: str = "ALL"

@router.get("/target-audit")
def get_target_audit(plant: str = "ALL"):
    """Returns target distribution stats, percentiles, and regime breakdown."""
    try:
        return get_target_distribution_stats(plant_filter=plant)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/feature-registry")
def get_feature_registry():
    """Returns the temporal feature availability registry."""
    try:
        ensure_feature_registry_table()
        return {"status": "success", "features": FEATURE_STAGE_DEFINITIONS}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/train-planning")
def train_planning(req: PlanningTrainRequest):
    """Trains Model A (Shift Planning Prediction) using Pre-Shift features only."""
    try:
        return train_shift_planning_model(
            model_name=req.model_name,
            plant_scope=req.plant_scope,
            regime=req.regime
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/train-live-checkpoints")
def train_live_checkpoints(req: LiveCheckpointRequest):
    """Trains Model B across 15m, 30m, 60m, 120m checkpoints."""
    try:
        results = train_live_checkpoint_models(
            plant_scope=req.plant_scope,
            model_name=req.model_name
        )
        return {"status": "success", "checkpoints": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/plant-intelligence")
def get_plant_intelligence():
    """Returns diagnostic comparison metrics across all 8 operating plants."""
    try:
        return {"status": "success", "plants": get_plant_diagnostic_intelligence()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/shift-live-curve")
def get_shift_curve(
    plant_id: str = Query(...),
    date: str = Query(...),
    shift: str = Query(...)
):
    """Returns live prediction progression curve for a selected historical shift."""
    try:
        return get_shift_live_curve(plant_id, date, shift)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
