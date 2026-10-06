"""
health.py — Health and readiness checks for application, database, and model artifacts.
"""

from fastapi import APIRouter
from bromine_efficiency.api.schemas import HealthResponse
from bromine_efficiency.ingestion.connectors import connector
from bromine_efficiency.models.registry import model_registry

router = APIRouter(tags=["Health & Status"])

@router.get("/health", response_model=HealthResponse)
@router.get("/api/health", response_model=HealthResponse)
async def get_health():
    """Returns application health status, database connectivity, and active model version."""
    db_health = connector.check_connection()

    try:
        _, artifact_name = model_registry.load_active_model()
        model_status = f"loaded ({artifact_name})"
    except Exception as e:
        model_status = f"degraded ({e})"

    return HealthResponse(
        status="healthy" if db_health["status"] == "connected" else "degraded",
        version="2.0.0",
        database=db_health,
        model_status=model_status,
        actuation_policy="READ_ONLY_DECISION_SUPPORT (Actuation strictly disabled)"
    )
