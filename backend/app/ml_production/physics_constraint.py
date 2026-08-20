"""
physics_constraint.py — Stoichiometric Physics Constraint & Uncertainty Bounds
Applies chemical upper bound and computes residual prediction intervals.
"""

import numpy as np

STOICH_CL2_TO_BR2 = 2.2538008  # 159.808 / 70.906

def apply_physics_constraint(raw_pred_kg, available_bromine_kg, chlorine_consumption_kg):
    """
    Applies the stoichiometric boundary:
      0 <= final_prediction <= MIN(available_bromine, 2.2538 * chlorine_consumption)
    """
    raw_p = float(raw_pred_kg)
    avail = float(available_bromine_kg) if available_bromine_kg is not None and available_bromine_kg > 0 else float('inf')
    cl2 = float(chlorine_consumption_kg) if chlorine_consumption_kg is not None and chlorine_consumption_kg > 0 else float('inf')
    
    cl2_limit = cl2 * STOICH_CL2_TO_BR2 if not np.isinf(cl2) else float('inf')
    max_possible = min(avail, cl2_limit)
    
    # Lower bound at 0
    constrained_p = max(0.0, raw_p)
    
    # Upper bound at max_possible
    applied = False
    reason = "Within physical boundaries"
    
    if not np.isinf(max_possible) and constrained_p > max_possible:
        applied = True
        if max_possible == avail:
            reason = f"Capped at Available Bromine ({avail:.1f} kg)"
        else:
            reason = f"Capped at Chlorine Stoichiometric Limit ({cl2_limit:.1f} kg from {cl2:.1f} kg Cl2)"
        constrained_p = max_possible
    elif raw_p < 0:
        applied = True
        reason = "Bounded below at 0 kg (Negative production impossible)"
        constrained_p = 0.0
        
    return {
        "raw_prediction_kg": round(raw_p, 2),
        "maximum_possible_kg": round(max_possible, 2) if not np.isinf(max_possible) else None,
        "constrained_prediction_kg": round(constrained_p, 2),
        "constraint_applied": applied,
        "constraint_reason": reason,
        "adjustment_amount_kg": round(raw_p - constrained_p, 2)
    }

def compute_prediction_intervals(y_pred, train_residuals, confidence_level=0.90):
    """
    Computes statistical prediction interval bounds from empirical training residual quantiles:
      lower = y_pred - quantile((1 + conf)/2)
      upper = y_pred + quantile((1 + conf)/2)
    """
    alpha = (1.0 - confidence_level) / 2.0
    abs_res = np.abs(train_residuals)
    margin = np.percentile(abs_res, (1.0 - alpha) * 100.0)
    
    lower = np.maximum(0.0, y_pred - margin)
    upper = y_pred + margin
    
    return {
        "expected_kg": np.round(y_pred, 2),
        "lower_bound_kg": np.round(lower, 2),
        "upper_bound_kg": np.round(upper, 2),
        "margin_kg": round(float(margin), 2),
        "confidence_level": confidence_level
    }
