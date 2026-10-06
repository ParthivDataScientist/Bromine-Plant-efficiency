"""
optimizer.py — Constrained Multi-Parameter Optimizer Seeking Golden Operating Setpoints.
"""

from typing import Dict, Any, List, Optional
import numpy as np
import optuna

from bromine_efficiency.optimization.constraints import get_controllable_bounds
from bromine_efficiency.models.predict import predict_bromine_production

optuna.logging.set_verbosity(optuna.logging.WARNING)

def optimize_shift_setpoints(
    plant_id: str,
    context_data: Dict[str, Any],
    current_params: Optional[Dict[str, float]] = None,
    n_trials: int = 40
) -> Dict[str, Any]:
    """
    Executes constrained optimization to identify the setpoint recipe maximizing expected bromine recovery.
    """
    bounds = get_controllable_bounds(plant_id)
    ctx = dict(context_data)
    curr = current_params or {}

    avail_br2 = float(ctx.get('available_bromine', 1800.0))
    gpl = float(ctx.get('bittern_gpl', 0.30))

    best_score = -1e9
    best_params = {}
    best_prediction = {}

    def objective(trial: optuna.Trial) -> float:
        # Sample within safe engineering bounds
        bf = trial.suggest_float("bittern_flow_mean", bounds["bittern_flow_mean"][0], bounds["bittern_flow_mean"][1])
        cf = trial.suggest_float("chlorine_flow_mean", bounds["chlorine_flow_mean"][0], bounds["chlorine_flow_mean"][1])
        wf = trial.suggest_float("water_flow_mean", bounds["water_flow_mean"][0], bounds["water_flow_mean"][1])
        af = trial.suggest_float("acid_flow_mean", bounds["acid_flow_mean"][0], bounds["acid_flow_mean"][1])
        br = trial.suggest_float("blower_rpm_mean", bounds["blower_rpm_mean"][0], bounds["blower_rpm_mean"][1])

        eval_payload = dict(ctx)
        eval_payload.update({
            "bittern_flow_mean": bf,
            "chlorine_flow_mean": cf,
            "water_flow_mean": wf,
            "acid_flow_mean": af,
            "blower_rpm_mean": br
        })

        pred = predict_bromine_production(eval_payload)
        pred_kg = pred["predicted_bromine_kg"]

        # Penalties:
        # 1. Theoretical chlorine requirement penalty
        theo_cl2 = bf * gpl * 0.4437
        penalty = 0.0
        if theo_cl2 > 0:
            ratio = cf / theo_cl2
            if ratio < 0.95:
                penalty += (0.95 - ratio) * 400.0 # Under-chlorination penalty
            elif ratio > 1.075:
                penalty += (ratio - 1.075) * 600.0 # Over-chlorination hazard penalty

        score = pred_kg - penalty
        return score

    study = optuna.create_study(direction="maximize")
    study.optimize(objective, n_trials=n_trials)

    best_params = study.best_params
    eval_best = dict(ctx)
    eval_best.update(best_params)
    final_pred = predict_bromine_production(eval_best)

    return {
        "plant_id": plant_id,
        "recommended_setpoints": {k: round(v, 1) for k, v in best_params.items()},
        "predicted_yield": final_pred,
        "bounds_enforced": bounds
    }
