"""
Pydantic v2 schemas for API requests, responses, health checks, and optimization payloads.
"""

from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

# ==============================================================================
# Production MLOps Standard Schemas
# ==============================================================================

class HealthResponse(BaseModel):
    status: str
    version: str
    database: Dict[str, Any]
    model_status: str
    actuation_policy: str

class DataStatusResponse(BaseModel):
    latest_refresh: str
    total_raw_files: int
    total_shifts_recorded: int
    active_fleet_plants: List[str]
    quality_summary: Dict[str, Any]

class PredictionRequest(BaseModel):
    plant_id: str = Field(default="S-3", description="Plant unit ID (e.g. S-3, S-5)")
    bittern_gpl: float = Field(default=0.30, ge=0.1, le=1.5, description="Bittern bromide concentration (g/L)")
    available_bromine: float = Field(default=1800.0, ge=0.0, description="Available bromine entering feed (kg)")
    bittern_consumption: float = Field(default=6000.0, ge=0.0, description="Shift bittern feed volume (m3)")
    prev_shift_produced_br2: float = Field(default=850.0, description="Preceding shift production (kg)")
    month: int = Field(default=5, ge=1, le=12, description="Calendar month")
    shift_num: int = Field(default=1, ge=1, le=3, description="Shift number")
    # Controllable parameters
    bittern_flow: float = Field(default=380.0, ge=200.0, le=700.0, description="Bittern flow setpoint (m3/h)")
    chlorine_flow: float = Field(default=150.0, ge=50.0, le=450.0, description="Chlorine flow setpoint (kg/h)")
    water_flow: float = Field(default=1300.0, ge=500.0, le=2500.0, description="Cooling water flow (m3/h)")
    acid_flow: float = Field(default=600.0, ge=100.0, le=1200.0, description="Sulfuric acid flow (kg/h)")
    blower_rpm: float = Field(default=740.0, ge=500.0, le=1000.0, description="Air blower speed (RPM)")

class ConfidenceInterval(BaseModel):
    lower_kg: float
    upper_kg: float

class PredictionResponse(BaseModel):
    predicted_bromine_kg: float
    predicted_recovery_pct: float
    confidence_interval_95: ConfidenceInterval
    stoichiometric_ceiling_kg: float
    model_artifact: str
    clamped_by_physics: bool

class RecommendationRequest(BaseModel):
    plant_id: str = "S-3"
    bittern_gpl: float = 0.30
    available_bromine: float = 1800.0
    bittern_consumption: float = 6000.0
    prev_shift_produced_br2: float = 850.0
    month: int = 5
    shift_num: int = 1
    # Current controllable values
    current_bittern_flow: Optional[float] = None
    current_chlorine_flow: Optional[float] = None
    current_water_flow: Optional[float] = None
    current_acid_flow: Optional[float] = None
    current_blower_rpm: Optional[float] = None

class ScenarioItem(BaseModel):
    scenario_name: str
    rank: int
    recommended_setpoints: Dict[str, float]
    expected_production_kg: float
    expected_recovery_pct: float
    confidence_interval_95: Dict[str, float]
    projected_gain_kg: float
    projected_gain_recovery_pct: float
    confidence_score: int

class RecommendationResponse(BaseModel):
    plant_id: str
    scenarios: List[ScenarioItem]
    parameter_deltas: List[Dict[str, Any]]
    loss_drivers_addressed: List[Dict[str, Any]]
    baseline_performance: Dict[str, Any]
    safety_guardrails: Dict[str, Any]

class ModelInfoResponse(BaseModel):
    model_name: str
    version: str
    status: str
    algorithm: str
    metrics: Dict[str, Any]
    training_period: str

class MonitoringResponse(BaseModel):
    monitoring_status: str
    feature_drift_alerts: List[Dict[str, Any]]
    model_tracking: Dict[str, Any]

# Legacy Dashboard Schemas for frontend compatibility
class KPICards(BaseModel):
    available_bromine_kg: float
    bromine_produced_kg: float
    recovery_efficiency_pct: float
    bromine_loss_kg: float
    plant_availability_pct: float
    bittern_consumption_kg: float
    avg_bittern_gpl: float
