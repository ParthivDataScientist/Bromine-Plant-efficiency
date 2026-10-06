"""
audit_logger.py — Compliance and Safety Audit Logging for Inferences and Prescriptions.
"""

import json
from datetime import datetime
from typing import Dict, Any
from bromine_efficiency.utils.logging import logger

def log_prediction_audit(
    plant_id: str,
    input_payload: Dict[str, Any],
    prediction_result: Dict[str, Any],
    user_identity: str = "operator"
):
    """Logs structured record of every model prediction for traceability."""
    audit_entry = {
        "event_type": "PREDICTION_AUDIT",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "plant_id": plant_id,
        "user_identity": user_identity,
        "input_summary": {
            "bittern_flow": input_payload.get("bittern_flow_mean"),
            "chlorine_flow": input_payload.get("chlorine_flow_mean"),
            "bittern_gpl": input_payload.get("bittern_gpl")
        },
        "predicted_bromine_kg": prediction_result.get("predicted_bromine_kg"),
        "predicted_recovery_pct": prediction_result.get("predicted_recovery_pct"),
        "model_artifact": prediction_result.get("model_artifact")
    }
    logger.info(f"AUDIT_RECORD: {json.dumps(audit_entry)}")

def log_recommendation_audit(
    plant_id: str,
    context_data: Dict[str, Any],
    recommendations: Dict[str, Any],
    user_identity: str = "engineer"
):
    """Logs structured record of optimization scenarios and human review status."""
    audit_entry = {
        "event_type": "RECOMMENDATION_AUDIT",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "plant_id": plant_id,
        "user_identity": user_identity,
        "scenarios_generated": len(recommendations.get("scenarios", [])),
        "top_scenario_gain_kg": recommendations.get("scenarios", [{}])[0].get("projected_gain_kg"),
        "actuation_policy": "READ_ONLY_DECISION_SUPPORT",
        "engineer_review_required": True
    }
    logger.info(f"AUDIT_RECORD: {json.dumps(audit_entry)}")
