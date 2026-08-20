"""
data_validation.py — Data quality validation, anomaly exclusion, and outlier categorization.
"""

from typing import Dict, Any, Tuple

def validate_ml_record(row: Dict[str, Any]) -> Tuple[bool, str, bool, str]:
    """
    Validates a plant summary shift record for machine learning suitability.
    Returns (is_valid, exclusion_reason, is_outlier, outlier_category).
    """
    avail = row.get("available_bromine")
    prod = row.get("produced_bromine")
    
    if avail is None or avail <= 0:
        return False, "ZERO_OR_MISSING_AVAILABLE_BROMINE", False, "Data Error"
        
    if prod is None or prod < 0:
        return False, "NEGATIVE_OR_MISSING_PRODUCTION", False, "Data Error"
        
    # Excess Bromine Anomaly check: Produced > Available Bromine (Recovery > 100%)
    if prod > avail:
        return False, "EXCESS_BROMINE_ANOMALY", True, "Data Error"
        
    rec = (prod / avail) * 100.0
    if rec > 100.0:
        return False, "RECOVERY_EXCEEDS_100_PCT", True, "Data Error"
        
    if rec < 0.0:
        return False, "NEGATIVE_RECOVERY", True, "Data Error"
        
    # Check if plant was totally offline during shift
    running_mins = float(row.get("running_mins") or 0.0)
    avail_flow = float(row.get("avg_bittern_flow") or 0.0)
    if running_mins <= 0 and avail_flow <= 0:
        return False, "PLANT_OFFLINE_ZERO_FLOW", True, "Genuine Abnormal Process Event"
        
    # Outlier detection for extreme sensor glitches
    is_outlier = False
    outlier_cat = "Normal"
    
    ph1 = row.get("avg_ph_1")
    if ph1 is not None and (ph1 < 0.0 or ph1 > 14.0):
        is_outlier = True
        outlier_cat = "Data Error"
        
    temp = row.get("avg_bittern_temp")
    if temp is not None and (temp < 5.0 or temp > 95.0):
        is_outlier = True
        outlier_cat = "Data Error"
        
    return True, "NONE", is_outlier, outlier_cat
