"""
model_info.py — Model version, metrics, and limitations transparency endpoint.
"""

from fastapi import APIRouter
from bromine_efficiency.api.schemas import ModelInfoResponse
from bromine_efficiency.models.registry import model_registry

router = APIRouter(tags=["Model Governance"])

@router.get("/model-info", response_model=ModelInfoResponse)
@router.get("/api/model-info", response_model=ModelInfoResponse)
async def get_model_info():
    """Returns metadata card of the active approved model, evaluation metrics, and retraining policy."""
    info = model_registry.get_model_info("random_forest")
    return ModelInfoResponse(
        model_name=info.get("model_name", "random_forest"),
        version=info.get("version", "v2.0_production_kg"),
        status=info.get("status", "approved"),
        algorithm=info.get("algorithm", "RandomForestRegressor"),
        metrics=info.get("metrics", {}),
        training_period=info.get("training_period", "Historical verified steady-state fleet operations")
    )
