"""
backend.app.services.rca.constants — Centralized definitions, thresholds,
parameters, and schemas for Root Cause Analysis.
"""

from typing import Optional, List, Dict, Any
from pydantic import BaseModel

# Statistical Thresholds (Configurable)
RCA_THRESHOLDS = {
    "worst_percentile": 10.0,
    "baseline_lower": 40.0,
    "baseline_upper": 60.0,
    "best_percentile": 90.0,
}

ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]
ALL_SHIFTS = ["Shift 1", "Shift 2", "Shift 3"]

class GeminiRcaRequest(BaseModel):
    api_key: Optional[str] = None
    custom_notes: Optional[str] = None
    analysis_scope: Optional[str] = "ALL_WORST"
    plant_id: Optional[str] = None
    event_date: Optional[str] = None
    shift: Optional[str] = None

# Parameter definitions with categories and units (All mass in MT)
PROCESS_PARAMETERS = [
    # Flows & Consumptions in MT
    {"id": "bittern_consumption_mt", "name": "Bittern Feed Processed", "unit": "MT/shift", "category": "Flows & Consumptions", "table": "summary"},
    {"id": "chlorine_consumption_mt", "name": "Chlorine Consumption", "unit": "MT/shift", "category": "Flows & Consumptions", "table": "summary"},
    {"id": "acid_consumption_mt", "name": "Acid Consumption", "unit": "MT/shift", "category": "Flows & Consumptions", "table": "summary"},
    {"id": "so2_consumption_mt", "name": "SO₂ Consumption", "unit": "MT/shift", "category": "Flows & Consumptions", "table": "summary"},
    {"id": "sulphur_consumption_mt", "name": "Sulphur Consumption", "unit": "MT/shift", "category": "Flows & Consumptions", "table": "summary"},
    {"id": "process_water_consumption", "name": "Process Water", "unit": "m³/shift", "category": "Flows & Consumptions", "table": "summary"},
    {"id": "so2_water_consumption", "name": "SO₂ Water Consumption", "unit": "m³/shift", "category": "Flows & Consumptions", "table": "summary"},
    {"id": "hpl_outlet_consumption", "name": "HPL Outlet Consumption", "unit": "m³/shift", "category": "Flows & Consumptions", "table": "summary"},
    {"id": "specific_chlorine", "name": "Specific Chlorine", "unit": "kg/MT Br₂", "category": "Flows & Consumptions", "table": "derived"},
    {"id": "specific_acid", "name": "Specific Acid", "unit": "kg/MT Br₂", "category": "Flows & Consumptions", "table": "derived"},
    {"id": "specific_so2", "name": "Specific SO₂", "unit": "kg/MT Br₂", "category": "Flows & Consumptions", "table": "derived"},
    {"id": "specific_sulphur", "name": "Specific Sulphur", "unit": "kg/MT Br₂", "category": "Flows & Consumptions", "table": "derived"},

    # Feed Quality & Yield
    {"id": "bittern_gpl", "name": "Bittern GPL", "unit": "g/L", "category": "Feed Quality", "table": "summary"},
    {"id": "effluent_loss_mt", "name": "Effluent Bromine Loss", "unit": "MT/shift", "category": "Feed Quality", "table": "summary"},

    # Sensor Flows
    {"id": "bittern_flow", "name": "Bittern Flow Rate", "unit": "m³/hr", "category": "Flows & Consumptions", "table": "sensor"},
    {"id": "chlorine_flow", "name": "Chlorine Flow Rate", "unit": "kg/hr", "category": "Flows & Consumptions", "table": "sensor"},
    {"id": "water_flow", "name": "Water Flow Rate", "unit": "m³/hr", "category": "Flows & Consumptions", "table": "sensor"},
    {"id": "so2_flow", "name": "SO₂ Flow Rate", "unit": "kg/hr", "category": "Flows & Consumptions", "table": "sensor"},
    {"id": "acid_flow", "name": "Acid Flow Rate", "unit": "L/hr", "category": "Flows & Consumptions", "table": "sensor"},

    # Pressures & Column Dynamics
    {"id": "bittern_pres", "name": "Bittern Feed Pressure", "unit": "kg/cm²", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "chlorine_pres", "name": "Chlorine Supply Pressure", "unit": "kg/cm²", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "water_pres", "name": "Water Pressure", "unit": "kg/cm²", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "so2_pres", "name": "SO₂ Pressure", "unit": "kg/cm²", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "air_pressure", "name": "System Air Pressure", "unit": "bar", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "ab1_top_pres", "name": "AB1 Column Top Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "ab1_mid_pres", "name": "AB1 Column Mid Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "ab1_botm_pres", "name": "AB1 Column Bottom Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "ab2_top_pres", "name": "AB2 Column Top Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "ab2_mid_pres", "name": "AB2 Column Mid Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "ab2_botm_pres", "name": "AB2 Column Bottom Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "suction_pres", "name": "Manometer Suction Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "discharge_pres", "name": "Manometer Discharge Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},
    {"id": "ducting_pres", "name": "Ducting Pressure", "unit": "mmWC", "category": "Pressures & Columns", "table": "sensor"},

    # pH & Chemistry
    {"id": "ph_1", "name": "pH 1 (Stripping Reaction)", "unit": "pH", "category": "pH & Chemistry", "table": "sensor"},
    {"id": "ph_2", "name": "pH 2 (Effluent Discharge)", "unit": "pH", "category": "pH & Chemistry", "table": "sensor"},
    {"id": "ph_3", "name": "pH 3 (Neutralizer Tank)", "unit": "pH", "category": "pH & Chemistry", "table": "sensor"},
    {"id": "bittern_temp", "name": "Bittern Inlet Temperature", "unit": "°C", "category": "pH & Chemistry", "table": "sensor"},

    # Mechanical & Electrical
    {"id": "blower_rpm", "name": "Reaction Blower Speed", "unit": "RPM", "category": "Mechanical & Electrical", "table": "sensor"},
    {"id": "blower_current", "name": "Reaction Blower Current", "unit": "Amps", "category": "Mechanical & Electrical", "table": "sensor"},
    {"id": "pump_rpm", "name": "Bittern Pump Speed", "unit": "RPM", "category": "Mechanical & Electrical", "table": "sensor"},
    {"id": "pump_current", "name": "Bittern Pump Current", "unit": "Amps", "category": "Mechanical & Electrical", "table": "sensor"},
    {"id": "vibration", "name": "Blower Vibration Level", "unit": "mm/s", "category": "Mechanical & Electrical", "table": "sensor"},
]
