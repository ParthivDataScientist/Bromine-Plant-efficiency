"""
predictions.py — Production inference endpoint for expecting Bromine yield and recovery.
"""

from fastapi import APIRouter
from bromine_efficiency.api.schemas import PredictionRequest, PredictionResponse
from bromine_efficiency.models.predict import predict_bromine_production
from bromine_efficiency.monitoring.audit_logger import log_prediction_audit

router = APIRouter(tags=["Model Serving"])

@router.post("/predict", response_model=PredictionResponse)
@router.post("/api/predict", response_model=PredictionResponse)
async def predict_production(payload: PredictionRequest):
    """
    Computes expected Bromine production (kg) and recovery efficiency (%)
    conditioned on plant characteristics, operating setpoints, and feed chemistry.
    """
    data = payload.model_dump()
    result = predict_bromine_production(data)
    log_prediction_audit(payload.plant_id, data, result)

    return PredictionResponse(
        predicted_bromine_kg=result["predicted_bromine_kg"],
        predicted_recovery_pct=result["predicted_recovery_pct"],
        confidence_interval_95=result["confidence_interval_95"],
        stoichiometric_ceiling_kg=result["stoichiometric_ceiling_kg"],
        model_artifact=result["model_artifact"],
        clamped_by_physics=result["clamped_by_physics"]
    )
