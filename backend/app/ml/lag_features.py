import pandas as pd
import numpy as np
from sqlalchemy import text
try:
    from app.database import get_db_connection
except ImportError:
    from backend.app.database import get_db_connection
try:
    from app.ml.feature_engineering import
except ImportError:
    from backend.app.ml.feature_engineering import RAW_MATERIAL_FEATURES, PROCESS_FEATURES, CALENDAR_FEATURES, RATIO_FEATURES

def get_scenario_features(scenario_name="FULL_SHIFT"):
    """
    Returns feature list and explanation for each prediction scenario:
    1. BEGINNING_OF_SHIFT: Raw materials, initial weather, calendar features, and shift lag
    2. EARLY_SHIFT: First 1-2 hours process stability + raw materials + weather
    3. FULL_SHIFT: Complete shift process aggregate
    """
    if scenario_name == "BEGINNING_OF_SHIFT":
        # Raw material + initial conditions + previous shift lag
        return [
            "bittern_gpl", "bittern_consumption", "ambient_temperature", "ambient_humidity",
            "month_sin", "month_cos", "day_of_year_sin", "day_of_year_cos", "day_of_week",
            "prev_shift_avg_bittern_flow", "prev_shift_avg_chlorine_flow", "prev_shift_avg_water_flow",
            "prev_shift_avg_bittern_temp", "prev_shift_avg_blower_rpm", "prev_shift_recovery"
        ]
    elif scenario_name == "EARLY_SHIFT":
        # First 1-2 hours process stability + raw material
        return [
            "bittern_gpl", "bittern_consumption", "avg_bittern_flow", "avg_chlorine_flow",
            "avg_water_flow", "avg_acid_flow", "avg_bittern_temp", "avg_ph_1", "avg_blower_rpm",
            "chlorine_to_bittern_ratio", "water_to_bittern_ratio", "ambient_temperature",
            "ambient_humidity", "month_sin", "month_cos", "day_of_year_sin", "day_of_year_cos"
        ]
    else: # FULL_SHIFT
        return RAW_MATERIAL_FEATURES + PROCESS_FEATURES + CALENDAR_FEATURES + RATIO_FEATURES
