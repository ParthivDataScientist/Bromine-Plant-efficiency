"""
feature_engineering.py — Process domain ratios, stability metrics, and cyclical features.
"""

import numpy as np
import pandas as pd
from typing import Dict, List, Any

# Standard Feature Set Definitions
FEATURE_SETS: Dict[str, List[str]] = {
    "set_a": [ # Raw Material Only
        "bittern_gpl",
        "avg_bittern_flow",
        "std_bittern_flow",
        "min_bittern_flow",
        "max_bittern_flow",
        "avg_bittern_pres",
        "std_bittern_pres",
        "bittern_consumption",
    ],
    "set_b": [ # Raw Material + Process Parameters
        "bittern_gpl",
        "avg_bittern_flow",
        "std_bittern_flow",
        "min_bittern_flow",
        "max_bittern_flow",
        "avg_bittern_pres",
        "std_bittern_pres",
        "bittern_consumption",
        "avg_chlorine_flow",
        "std_chlorine_flow",
        "min_chlorine_flow",
        "max_chlorine_flow",
        "avg_chlorine_pres",
        "std_chlorine_pres",
        "avg_water_flow",
        "std_water_flow",
        "min_water_flow",
        "max_water_flow",
        "avg_water_pres",
        "avg_acid_flow",
        "std_acid_flow",
        "avg_so2_flow",
        "avg_so2_pres",
        "avg_sulphur_flow",
        "avg_ph_1",
        "std_ph_1",
        "avg_ph_2",
        "std_ph_2",
        "avg_air_pressure",
        "std_air_pressure",
        "avg_bittern_temp",
        "std_bittern_temp",
        "avg_blower_rpm",
        "std_blower_rpm",
        "avg_blower_current",
        "avg_pump_rpm",
        "avg_pump_current",
        "avg_vibration",
        "avg_ab1_top_pres",
        "avg_ab1_mid_pres",
        "avg_ab1_botm_pres",
        "avg_ab2_top_pres",
        "avg_ab2_mid_pres",
        "avg_ab2_botm_pres",
        "avg_suction_pres",
        "avg_discharge_pres",
        "avg_ducting_pres",
        "running_mins",
        "availability_pct",
    ],
    "set_c": [ # Raw + Process + Environmental & Calendar
        "bittern_gpl",
        "avg_bittern_flow",
        "std_bittern_flow",
        "min_bittern_flow",
        "max_bittern_flow",
        "avg_bittern_pres",
        "std_bittern_pres",
        "bittern_consumption",
        "avg_chlorine_flow",
        "std_chlorine_flow",
        "min_chlorine_flow",
        "max_chlorine_flow",
        "avg_chlorine_pres",
        "std_chlorine_pres",
        "avg_water_flow",
        "std_water_flow",
        "min_water_flow",
        "max_water_flow",
        "avg_water_pres",
        "avg_acid_flow",
        "std_acid_flow",
        "avg_so2_flow",
        "avg_so2_pres",
        "avg_sulphur_flow",
        "avg_ph_1",
        "std_ph_1",
        "avg_ph_2",
        "std_ph_2",
        "avg_air_pressure",
        "std_air_pressure",
        "avg_bittern_temp",
        "std_bittern_temp",
        "avg_blower_rpm",
        "std_blower_rpm",
        "avg_blower_current",
        "avg_pump_rpm",
        "avg_pump_current",
        "avg_vibration",
        "avg_ab1_top_pres",
        "avg_ab1_mid_pres",
        "avg_ab1_botm_pres",
        "avg_ab2_top_pres",
        "avg_ab2_mid_pres",
        "avg_ab2_botm_pres",
        "avg_suction_pres",
        "avg_discharge_pres",
        "avg_ducting_pres",
        "running_mins",
        "availability_pct",
        "ambient_temperature",
        "ambient_humidity",
        "month_sin",
        "month_cos",
        "day_of_year_sin",
        "day_of_year_cos",
        "month",
        "day_of_year",
        "day_of_week",
    ],
    "set_d": [ # All Features (Raw + Process + Env + Engineered Ratios/Stability)
        "bittern_gpl",
        "avg_bittern_flow",
        "std_bittern_flow",
        "min_bittern_flow",
        "max_bittern_flow",
        "avg_bittern_pres",
        "std_bittern_pres",
        "bittern_consumption",
        "avg_chlorine_flow",
        "std_chlorine_flow",
        "min_chlorine_flow",
        "max_chlorine_flow",
        "avg_chlorine_pres",
        "std_chlorine_pres",
        "avg_water_flow",
        "std_water_flow",
        "min_water_flow",
        "max_water_flow",
        "avg_water_pres",
        "avg_acid_flow",
        "std_acid_flow",
        "avg_so2_flow",
        "avg_so2_pres",
        "avg_sulphur_flow",
        "avg_ph_1",
        "std_ph_1",
        "avg_ph_2",
        "std_ph_2",
        "avg_air_pressure",
        "std_air_pressure",
        "avg_bittern_temp",
        "std_bittern_temp",
        "avg_blower_rpm",
        "std_blower_rpm",
        "avg_blower_current",
        "avg_pump_rpm",
        "avg_pump_current",
        "avg_vibration",
        "avg_ab1_top_pres",
        "avg_ab1_mid_pres",
        "avg_ab1_botm_pres",
        "avg_ab2_top_pres",
        "avg_ab2_mid_pres",
        "avg_ab2_botm_pres",
        "avg_suction_pres",
        "avg_discharge_pres",
        "avg_ducting_pres",
        "running_mins",
        "availability_pct",
        "ambient_temperature",
        "ambient_humidity",
        "month_sin",
        "month_cos",
        "day_of_year_sin",
        "day_of_year_cos",
        "month",
        "day_of_year",
        "day_of_week",
        "chlorine_to_bittern_ratio",
        "water_to_bittern_ratio",
        "acid_to_bittern_ratio",
        "chlorine_flow_cv",
        "water_flow_cv",
        "bittern_temp_range",
        "ph_stability_range",
    ]
}

FEATURE_LABELS: Dict[str, str] = {
    "set_a": "Raw Material Only",
    "set_b": "Raw + Process Parameters",
    "set_c": "Raw + Process + Environment",
    "set_d": "All Features (Engineered & Domain Ratios)",
    "custom": "Custom Feature Selection"
}

FEATURE_METADATA: Dict[str, Dict[str, str]] = {
    "bittern_gpl": {"name": "Bittern GPL (g/L)", "category": "Raw Material", "type": "Continuous"},
    "bittern_consumption": {"name": "Bittern Consumption (kg)", "category": "Raw Material", "type": "Continuous"},
    "avg_bittern_flow": {"name": "Bittern Flow Avg (m3/h)", "category": "Raw Material", "type": "Continuous"},
    "std_bittern_flow": {"name": "Bittern Flow Std", "category": "Raw Material", "type": "Continuous"},
    "min_bittern_flow": {"name": "Bittern Flow Min", "category": "Raw Material", "type": "Continuous"},
    "max_bittern_flow": {"name": "Bittern Flow Max", "category": "Raw Material", "type": "Continuous"},
    "avg_bittern_pres": {"name": "Bittern Pressure Avg (kg/cm2)", "category": "Raw Material", "type": "Continuous"},
    "std_bittern_pres": {"name": "Bittern Pressure Std", "category": "Raw Material", "type": "Continuous"},
    "avg_chlorine_flow": {"name": "Chlorine Flow Avg (kg/h)", "category": "Process Parameters", "type": "Continuous"},
    "std_chlorine_flow": {"name": "Chlorine Flow Std", "category": "Process Parameters", "type": "Continuous"},
    "min_chlorine_flow": {"name": "Chlorine Flow Min", "category": "Process Parameters", "type": "Continuous"},
    "max_chlorine_flow": {"name": "Chlorine Flow Max", "category": "Process Parameters", "type": "Continuous"},
    "avg_chlorine_pres": {"name": "Chlorine Pressure Avg (kg/cm2)", "category": "Process Parameters", "type": "Continuous"},
    "std_chlorine_pres": {"name": "Chlorine Pressure Std", "category": "Process Parameters", "type": "Continuous"},
    "avg_water_flow": {"name": "Process Water Flow Avg (kg/h)", "category": "Process Parameters", "type": "Continuous"},
    "std_water_flow": {"name": "Process Water Flow Std", "category": "Process Parameters", "type": "Continuous"},
    "min_water_flow": {"name": "Process Water Flow Min", "category": "Process Parameters", "type": "Continuous"},
    "max_water_flow": {"name": "Process Water Flow Max", "category": "Process Parameters", "type": "Continuous"},
    "avg_water_pres": {"name": "Water Pressure Avg", "category": "Process Parameters", "type": "Continuous"},
    "avg_acid_flow": {"name": "Acid Flow Avg (kg/h)", "category": "Process Parameters", "type": "Continuous"},
    "std_acid_flow": {"name": "Acid Flow Std", "category": "Process Parameters", "type": "Continuous"},
    "avg_so2_flow": {"name": "SO2 Flow Avg", "category": "Process Parameters", "type": "Continuous"},
    "avg_so2_pres": {"name": "SO2 Pressure Avg", "category": "Process Parameters", "type": "Continuous"},
    "avg_sulphur_flow": {"name": "Sulphur Flow Avg", "category": "Process Parameters", "type": "Continuous"},
    "avg_ph_1": {"name": "Reaction pH-1 Avg", "category": "Process Parameters", "type": "Continuous"},
    "std_ph_1": {"name": "Reaction pH-1 Std", "category": "Process Parameters", "type": "Continuous"},
    "avg_ph_2": {"name": "Reaction pH-2 Avg", "category": "Process Parameters", "type": "Continuous"},
    "std_ph_2": {"name": "Reaction pH-2 Std", "category": "Process Parameters", "type": "Continuous"},
    "avg_air_pressure": {"name": "Air Pressure Avg (kg/cm2)", "category": "Process Parameters", "type": "Continuous"},
    "std_air_pressure": {"name": "Air Pressure Std", "category": "Process Parameters", "type": "Continuous"},
    "avg_bittern_temp": {"name": "Bittern Temp Avg (°C)", "category": "Process Parameters", "type": "Continuous"},
    "std_bittern_temp": {"name": "Bittern Temp Std", "category": "Process Parameters", "type": "Continuous"},
    "avg_blower_rpm": {"name": "Blower RPM Avg", "category": "Process Parameters", "type": "Continuous"},
    "std_blower_rpm": {"name": "Blower RPM Std", "category": "Process Parameters", "type": "Continuous"},
    "avg_blower_current": {"name": "Blower Current Avg (A)", "category": "Process Parameters", "type": "Continuous"},
    "avg_pump_rpm": {"name": "Bittern Pump RPM Avg", "category": "Process Parameters", "type": "Continuous"},
    "avg_pump_current": {"name": "Bittern Pump Current Avg (A)", "category": "Process Parameters", "type": "Continuous"},
    "avg_vibration": {"name": "Vibration Indicator Avg", "category": "Process Parameters", "type": "Continuous"},
    "avg_ab1_top_pres": {"name": "Circulation AB1 Top Pres", "category": "Process Parameters", "type": "Continuous"},
    "avg_ab1_mid_pres": {"name": "Circulation AB1 Mid Pres", "category": "Process Parameters", "type": "Continuous"},
    "avg_ab1_botm_pres": {"name": "Circulation AB1 Botm Pres", "category": "Process Parameters", "type": "Continuous"},
    "avg_ab2_top_pres": {"name": "Circulation AB2 Top Pres", "category": "Process Parameters", "type": "Continuous"},
    "avg_ab2_mid_pres": {"name": "Circulation AB2 Mid Pres", "category": "Process Parameters", "type": "Continuous"},
    "avg_ab2_botm_pres": {"name": "Circulation AB2 Botm Pres", "category": "Process Parameters", "type": "Continuous"},
    "avg_suction_pres": {"name": "Manometer Suction Pres", "category": "Process Parameters", "type": "Continuous"},
    "avg_discharge_pres": {"name": "Manometer Discharge Pres", "category": "Process Parameters", "type": "Continuous"},
    "avg_ducting_pres": {"name": "Manometer Ducting Pres", "category": "Process Parameters", "type": "Continuous"},
    "running_mins": {"name": "Shift Running Minutes", "category": "Process Parameters", "type": "Continuous"},
    "availability_pct": {"name": "Shift Plant Availability (%)", "category": "Process Parameters", "type": "Continuous"},
    "ambient_temperature": {"name": "Ambient Temperature (°C)", "category": "Environmental", "type": "Continuous"},
    "ambient_humidity": {"name": "Ambient Relative Humidity (%)", "category": "Environmental", "type": "Continuous"},
    "month_sin": {"name": "Month Sine Encoding", "category": "Environmental", "type": "Continuous"},
    "month_cos": {"name": "Month Cosine Encoding", "category": "Environmental", "type": "Continuous"},
    "day_of_year_sin": {"name": "Day of Year Sine", "category": "Environmental", "type": "Continuous"},
    "day_of_year_cos": {"name": "Day of Year Cosine", "category": "Environmental", "type": "Continuous"},
    "month": {"name": "Month of Year", "category": "Environmental", "type": "Discrete"},
    "day_of_year": {"name": "Day of Year", "category": "Environmental", "type": "Discrete"},
    "day_of_week": {"name": "Day of Week (0=Mon)", "category": "Environmental", "type": "Discrete"},
    "chlorine_to_bittern_ratio": {"name": "Chlorine / Bittern Flow Ratio", "category": "Engineered Features", "type": "Continuous"},
    "water_to_bittern_ratio": {"name": "Water / Bittern Flow Ratio", "category": "Engineered Features", "type": "Continuous"},
    "acid_to_bittern_ratio": {"name": "Acid / Bittern Flow Ratio", "category": "Engineered Features", "type": "Continuous"},
    "chlorine_flow_cv": {"name": "Chlorine Flow Coeff of Var", "category": "Engineered Features", "type": "Continuous"},
    "water_flow_cv": {"name": "Water Flow Coeff of Var", "category": "Engineered Features", "type": "Continuous"},
    "bittern_temp_range": {"name": "Bittern Temp Range (Max-Min)", "category": "Engineered Features", "type": "Continuous"},
    "ph_stability_range": {"name": "pH-1 Range (Max-Min)", "category": "Engineered Features", "type": "Continuous"},
}

def compute_engineered_features(row: Dict[str, Any]) -> Dict[str, Any]:
    """Computes mathematical & process domain features safely."""
    bf = float(row.get("avg_bittern_flow") or 0.0)
    cf = float(row.get("avg_chlorine_flow") or 0.0)
    wf = float(row.get("avg_water_flow") or 0.0)
    af = float(row.get("avg_acid_flow") or 0.0)
    
    std_cf = float(row.get("std_chlorine_flow") or 0.0)
    std_wf = float(row.get("std_water_flow") or 0.0)
    
    min_bt = float(row.get("min_bittern_temp") or 0.0)
    max_bt = float(row.get("max_bittern_temp") or 0.0)
    
    min_ph1 = float(row.get("min_ph_1") or 0.0)
    max_ph1 = float(row.get("max_ph_1") or 0.0)
    
    # 1. Ratios (safe division)
    cl_bt_ratio = round(cf / bf, 5) if bf > 10.0 and cf > 0 else 0.0
    w_bt_ratio = round(wf / bf, 5) if bf > 10.0 and wf > 0 else 0.0
    ac_bt_ratio = round(af / bf, 5) if bf > 10.0 and af > 0 else 0.0
    
    # 2. Stability / CV
    cl_cv = round(std_cf / cf, 5) if cf > 10.0 else 0.0
    w_cv = round(std_wf / wf, 5) if wf > 10.0 else 0.0
    bt_range = round(max(0.0, max_bt - min_bt), 2) if (max_bt > 0 and min_bt > 0) else 0.0
    ph_range = round(max(0.0, max_ph1 - min_ph1), 2) if (max_ph1 > 0 and min_ph1 > 0) else 0.0
    
    # 3. Production potential
    avail_br = float(row.get("available_bromine") or 0.0)
    bittern_c = float(row.get("bittern_consumption") or 0.0)
    pot = round((avail_br / bittern_c) * 1000.0, 4) if bittern_c > 100.0 else 0.0
    
    row["chlorine_to_bittern_ratio"] = cl_bt_ratio
    row["water_to_bittern_ratio"] = w_bt_ratio
    row["acid_to_bittern_ratio"] = ac_bt_ratio
    row["chlorine_flow_cv"] = cl_cv
    row["water_flow_cv"] = w_cv
    row["bittern_temp_range"] = bt_range
    row["ph_stability_range"] = ph_range
    row["available_bromine_per_bittern_input"] = pot
    return row

def compute_calendar_features(d_str: str) -> Dict[str, Any]:
    """Computes sine/cosine cyclical and calendar components from date string."""
    dt = pd.to_datetime(d_str)
    m = dt.month
    doy = dt.dayofyear
    dow = dt.dayofweek
    q = dt.quarter
    
    if m in (3, 4, 5, 6):
        season = "Summer"
    elif m in (7, 8, 9):
        season = "Monsoon"
    elif m in (10, 11):
        season = "Post-Monsoon"
    else:
        season = "Winter"
        
    m_sin = round(float(np.sin(2 * np.pi * m / 12.0)), 4)
    m_cos = round(float(np.cos(2 * np.pi * m / 12.0)), 4)
    doy_sin = round(float(np.sin(2 * np.pi * doy / 365.25)), 4)
    doy_cos = round(float(np.cos(2 * np.pi * doy / 365.25)), 4)
    
    return {
        "month": m,
        "quarter": q,
        "day_of_year": doy,
        "day_of_week": dow,
        "season": season,
        "month_sin": m_sin,
        "month_cos": m_cos,
        "day_of_year_sin": doy_sin,
        "day_of_year_cos": doy_cos
    }


def get_feature_set(set_name: str = "set_d") -> list:
    """Returns list of feature column names for a given set identifier."""
    if set_name in FEATURE_SETS:
        return list(FEATURE_SETS[set_name])
    return list(FEATURE_SETS.get("set_d", []))
