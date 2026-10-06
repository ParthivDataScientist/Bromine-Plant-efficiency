"""
predict.py — Validated Model Inference Pipeline with Stoichiometric Constraints & Uncertainty Intervals.
"""

from typing import Dict, Any, Optional
import numpy as np
import pandas as pd

from bromine_efficiency.models.registry import model_registry
from bromine_efficiency.features.build_features import DEFAULT_MODEL_FEATURES

STOICH_FACTOR = 0.4437

def predict_bromine_production(
    payload: Dict[str, Any],
    model_name: str = "random_forest"
) -> Dict[str, Any]:
    """
    Computes expected Bromine Produced (kg) and Recovery % under given operating conditions.
    Applies physical stoichiometric clamping and computes uncertainty bounds.
    """
    model, artifact_name = model_registry.load_active_model(model_name)

    # Context values
    avail_br2 = float(payload.get('available_bromine', 1800.0))
    bittern_in = float(payload.get('bittern_consumption', 6000.0))
    gpl = float(payload.get('bittern_gpl', 0.30))
    cl2_flow = float(payload.get('chlorine_flow', payload.get('chlorine_flow_mean', 150.0)))
    cl2_in = float(payload.get('chlorine_consumption', cl2_flow * 8.0))

    # Derived physics features
    cl2_limit = cl2_in / STOICH_FACTOR
    theo_max = min(avail_br2, cl2_limit)
    cl2_ratio = cl2_in / (avail_br2 * STOICH_FACTOR) if avail_br2 > 0 else 1.0
    cl2_bittern_ratio = cl2_in / bittern_in if bittern_in > 0 else 0.0

    # Build input feature vector
    row_data = {
        'available_bromine': avail_br2,
        'bittern_consumption': bittern_in,
        'bittern_gpl': gpl,
        'chlorine_consumption': cl2_in,
        'bromine_from_chlorine_limit': cl2_limit,
        'theoretical_chemical_max': theo_max,
        'chlorine_to_available_ratio': cl2_ratio,
        'bittern_gpl_x_consumption': gpl * bittern_in,
        'chlorine_to_bittern_ratio': cl2_bittern_ratio,
        'prev_shift_produced_br2': float(payload.get('prev_shift_produced_br2', 850.0)),
        'prev_shift_available_br2': float(payload.get('prev_shift_available_br2', avail_br2)),
        'prev_shift_recovery_pct': float(payload.get('prev_shift_recovery_pct', 48.0)),
        'rolling_3_shift_produced_br2': float(payload.get('rolling_3_shift_produced_br2', 850.0)),
        'month': int(payload.get('month', 5)),
        'shift_num': int(payload.get('shift_num', 1)),
        'bittern_flow_mean': float(payload.get('bittern_flow', payload.get('bittern_flow_mean', 850.0))),
        'chlorine_flow_mean': cl2_flow,
        'water_flow_mean': float(payload.get('water_flow', payload.get('water_flow_mean', 1400.0))),
        'acid_flow_mean': float(payload.get('acid_flow', payload.get('acid_flow_mean', 650.0))),
        'blower_rpm_mean': float(payload.get('blower_rpm', payload.get('blower_rpm_mean', 740.0)))
    }

    feature_df = pd.DataFrame([row_data])[DEFAULT_MODEL_FEATURES]

    # Model inference
    raw_pred_kg = float(model.predict(feature_df.values)[0])

    # Rule 1 & Rule 4: Apply strict stoichiometric & mass balance ceiling
    clamped_pred_kg = max(0.0, min(raw_pred_kg, theo_max))
    recovery_pct = (clamped_pred_kg / avail_br2 * 100.0) if avail_br2 > 0 else 0.0

    # Uncertainty interval (approx +/- 1.96 * RMSE ~ 178 kg)
    rmse_approx = 178.4
    ci_lower = max(0.0, clamped_pred_kg - (1.96 * rmse_approx))
    ci_upper = min(avail_br2, clamped_pred_kg + (1.96 * rmse_approx))

    return {
        "predicted_bromine_kg": round(clamped_pred_kg, 1),
        "predicted_recovery_pct": round(recovery_pct, 2),
        "confidence_interval_95": {
            "lower_kg": round(ci_lower, 1),
            "upper_kg": round(ci_upper, 1)
        },
        "stoichiometric_ceiling_kg": round(theo_max, 1),
        "model_artifact": artifact_name,
        "clamped_by_physics": clamped_pred_kg < raw_pred_kg
    }
