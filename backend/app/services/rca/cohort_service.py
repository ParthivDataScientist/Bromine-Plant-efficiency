"""
backend.app.services.rca.cohort_service — Statistical cohort classification,
percentile thresholding, and multi-parameter distribution benchmarks.
"""

from typing import List, Dict, Any, Optional
import numpy as np
import pandas as pd
from backend.app.services.rca.constants import RCA_THRESHOLDS, PROCESS_PARAMETERS

def classify_cohorts(records: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Calculates statistical percentiles and assigns WORST, BASELINE, BEST cohorts."""
    valid_rec = [r["recovery_pct"] for r in records if r.get("recovery_pct") is not None and r["recovery_pct"] > 0]
    if not valid_rec:
        return {
            "p_worst": 0.0, "p_base_low": 0.0, "p_base_high": 0.0, "p_best": 0.0,
            "worst_cohort": [], "baseline_cohort": [], "best_cohort": [],
            "mean_recovery": 0.0, "median_recovery": 0.0
        }

    p_worst = float(np.percentile(valid_rec, RCA_THRESHOLDS["worst_percentile"]))
    p_base_low = float(np.percentile(valid_rec, RCA_THRESHOLDS["baseline_lower"]))
    p_base_high = float(np.percentile(valid_rec, RCA_THRESHOLDS["baseline_upper"]))
    p_best = float(np.percentile(valid_rec, RCA_THRESHOLDS["best_percentile"]))

    worst_cohort = []
    baseline_cohort = []
    best_cohort = []

    for r in records:
        rec = r.get("recovery_pct", 0)
        if rec <= p_worst and rec > 0:
            r["classification"] = "WORST"
            worst_cohort.append(r)
        elif p_base_low <= rec <= p_base_high:
            r["classification"] = "BASELINE"
            baseline_cohort.append(r)
        elif rec >= p_best:
            r["classification"] = "BEST"
            best_cohort.append(r)
        else:
            r["classification"] = "NORMAL"

    return {
        "p_worst": round(p_worst, 2),
        "p_base_low": round(p_base_low, 2),
        "p_base_high": round(p_base_high, 2),
        "p_best": round(p_best, 2),
        "worst_cohort": worst_cohort,
        "baseline_cohort": baseline_cohort,
        "best_cohort": best_cohort,
        "mean_recovery": round(float(np.mean(valid_rec)), 2),
        "median_recovery": round(float(np.median(valid_rec)), 2),
    }

def calculate_cohort_distribution(
    records: List[Dict[str, Any]],
    worst_cohort: List[Dict[str, Any]],
    baseline_cohort: List[Dict[str, Any]],
    best_cohort: List[Dict[str, Any]],
    plant_list: List[str],
    shift_list: List[str],
    d_from: str,
    d_to: str
) -> Dict[str, Any]:
    """Calculates distribution statistics across all parameters for WORST, BASELINE, and BEST cohorts."""
    def calc_stats(records_subset, param_id):
        vals = [float(r[param_id]) for r in records_subset if r.get(param_id) is not None and not pd.isna(r[param_id])]
        if not vals:
            return {"mean": 0.0, "median": 0.0, "p25": 0.0, "p75": 0.0, "min": 0.0, "max": 0.0, "std": 0.0, "count": 0}
        return {
            "mean": round(float(np.mean(vals)), 2),
            "median": round(float(np.median(vals)), 2),
            "p25": round(float(np.percentile(vals, 25)), 2),
            "p75": round(float(np.percentile(vals, 75)), 2),
            "min": round(float(np.min(vals)), 2),
            "max": round(float(np.max(vals)), 2),
            "std": round(float(np.std(vals)), 2),
            "count": len(vals)
        }

    parameter_stats = []
    for p in PROCESS_PARAMETERS:
        pid = p["id"]
        p_cat = p.get("category", "Flows & Consumptions")

        all_st = calc_stats(records, pid)
        worst_st = calc_stats(worst_cohort, pid)
        base_st = calc_stats(baseline_cohort, pid)
        best_st = calc_stats(best_cohort, pid)

        dev_worst_vs_base = round(((worst_st["mean"] - base_st["mean"]) / base_st["mean"] * 100.0), 2) if base_st["mean"] != 0 else 0.0
        dev_best_vs_base = round(((best_st["mean"] - base_st["mean"]) / base_st["mean"] * 100.0), 2) if base_st["mean"] != 0 else 0.0

        parameter_stats.append({
            "id": pid,
            "name": p["name"],
            "unit": p["unit"],
            "category": p_cat,
            "stats": {
                "all": all_st,
                "worst": worst_st,
                "baseline": base_st,
                "best": best_st
            },
            "deviation_worst_vs_base_pct": dev_worst_vs_base,
            "deviation_best_vs_base_pct": dev_best_vs_base
        })

    batches = []
    for r in records:
        b_item = {
            "id": r["id"],
            "plant_id": r["plant_id"],
            "date": r["date"],
            "shift": r["shift"],
            "classification": r.get("classification", "NORMAL"),
            "recovery_pct": r.get("recovery_pct", 0.0),
            "loss_mt": r.get("loss_mt", 0.0),
            "available_bromine_mt": r.get("available_bromine_mt", 0.0),
            "bromine_produced_mt": r.get("bromine_produced_mt", 0.0),
            "params": {p["id"]: (round(float(r[p["id"]]), 2) if r.get(p["id"]) is not None and not pd.isna(r[p["id"]]) else None) for p in PROCESS_PARAMETERS}
        }
        batches.append(b_item)

    base_rec_vals = [r["recovery_pct"] for r in baseline_cohort if r.get("recovery_pct") is not None]
    worst_rec_vals = [r["recovery_pct"] for r in worst_cohort if r.get("recovery_pct") is not None]
    best_rec_vals = [r["recovery_pct"] for r in best_cohort if r.get("recovery_pct") is not None]

    return {
        "counts": {
            "all": len(records),
            "worst": len(worst_cohort),
            "baseline": len(baseline_cohort),
            "best": len(best_cohort),
            "normal": len(records) - len(worst_cohort) - len(baseline_cohort) - len(best_cohort)
        },
        "recovery_benchmarks": {
            "worst_mean": round(float(np.mean(worst_rec_vals)), 2) if worst_rec_vals else 0.0,
            "baseline_mean": round(float(np.mean(base_rec_vals)), 2) if base_rec_vals else 0.0,
            "best_mean": round(float(np.mean(best_rec_vals)), 2) if best_rec_vals else 0.0
        },
        "parameters": parameter_stats,
        "batches": batches,
        "meta": {"date_from": d_from, "date_to": d_to, "plants": plant_list, "shifts": shift_list}
    }
