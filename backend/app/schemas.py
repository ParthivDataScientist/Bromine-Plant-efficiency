"""
schemas.py — Pydantic response models for FastAPI endpoints
"""

from typing import List, Dict, Any, Optional
from pydantic import BaseModel

class KPICards(BaseModel):
    available_bromine_kg: float
    bromine_produced_kg: float
    recovery_efficiency_pct: float
    bromine_loss_kg: float
    plant_availability_pct: float
    bittern_consumption_kg: float
    avg_bittern_gpl: float

class Section1Data(BaseModel):
    dates: List[str]
    available_bromine: List[float]
    produced_bromine: List[float]
    bittern_feed: List[float]
    chlorine_consumption: List[float]
    acid_consumption: List[float]
    so2_consumption: List[float]
    water_consumption: List[float]
    bittern_gpl: List[float]
    running_hours: List[float]
    recovery_pct: List[float]
    waterfall: Dict[str, float]

class Section2Data(BaseModel):
    dates: List[str]
    gpl_values: List[Optional[float]]
    scatter: List[Dict[str, Any]]

class DashboardResponse(BaseModel):
    kpi: KPICards
    section1: Section1Data
    section2: Section2Data
    section3: Dict[str, float]
    section4: Dict[str, Dict[str, float]]
    section5: List[Dict[str, Any]]
    section6: List[Dict[str, Any]]
    correlation_matrix: Dict[str, Any]
    meta: Dict[str, Any]
