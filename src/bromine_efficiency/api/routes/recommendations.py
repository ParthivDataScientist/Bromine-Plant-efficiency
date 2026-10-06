"""
recommendations.py — Safe Prescriptive Setpoint Optimization Scenarios (Decision Support Only).
"""

from fastapi import APIRouter
from bromine_efficiency.api.schemas import RecommendationRequest, RecommendationResponse
from bromine_efficiency.optimization.recommendation_engine import generate_safe_recommendations
from bromine_efficiency.monitoring.audit_logger import log_recommendation_audit

router = APIRouter(tags=["Optimization & Decision Support"])

@router.post("/recommendations", response_model=RecommendationResponse)
@router.post("/api/recommendations", response_model=RecommendationResponse)
async def get_operating_recommendations(payload: RecommendationRequest):
    """
    Generates ranked safe operating setpoint scenarios within historical P5–P95 envelopes.
    Includes explicit warning that all outputs are for chemical engineer review only.
    """
    ctx = {
        "bittern_gpl": payload.bittern_gpl,
        "available_bromine": payload.available_bromine,
        "bittern_consumption": payload.bittern_consumption,
        "prev_shift_produced_br2": payload.prev_shift_produced_br2,
        "month": payload.month,
        "shift_num": payload.shift_num
    }

    curr = {}
    if payload.current_bittern_flow:
        curr["bittern_flow_mean"] = payload.current_bittern_flow
    if payload.current_chlorine_flow:
        curr["chlorine_flow_mean"] = payload.current_chlorine_flow
    if payload.current_water_flow:
        curr["water_flow_mean"] = payload.current_water_flow
    if payload.current_acid_flow:
        curr["acid_flow_mean"] = payload.current_acid_flow
    if payload.current_blower_rpm:
        curr["blower_rpm_mean"] = payload.current_blower_rpm

    recs = generate_safe_recommendations(
        plant_id=payload.plant_id,
        context_data=ctx,
        current_params=curr if curr else None
    )

    log_recommendation_audit(payload.plant_id, ctx, recs)
    return recs
