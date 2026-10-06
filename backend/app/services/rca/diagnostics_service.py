"""
RCA Diagnostics Service - Event Analysis, Parameter Ranking, and Scatter Distributions.
Calculates statistical benchmarks, correlation, operating envelopes, and context timelines.
"""

from typing import Dict, Any, List, Optional
import numpy as np
import pandas as pd
from sqlalchemy import text
from fastapi import HTTPException

from backend.app.services.rca.constants import PROCESS_PARAMETERS
from backend.app.services.rca.data_service import query_dataset, normalize_shift
from backend.app.services.rca.cohort_service import classify_cohorts


def calc_envelope(arr: List[float]) -> Dict[str, Any]:
    """Calculates min, P25, median, P75, max, mean, std for a numeric distribution."""
    if not arr:
        return {"min": 0, "p25": 0, "median": 0, "p75": 0, "max": 0, "mean": 0, "std": 0, "sample_size": 0}
    return {
        "min": round(float(np.min(arr)), 2),
        "p25": round(float(np.percentile(arr, 25)), 2),
        "median": round(float(np.median(arr)), 2),
        "p75": round(float(np.percentile(arr, 75)), 2),
        "max": round(float(np.max(arr)), 2),
        "mean": round(float(np.mean(arr)), 2),
        "std": round(float(np.std(arr)), 2),
        "sample_size": len(arr),
    }


def analyze_single_event(
    conn,
    plant_id: str,
    event_date: str,
    shift: str,
    date_from: Optional[str] = "2025-04-01",
    date_to: Optional[str] = "2026-06-30",
) -> Dict[str, Any]:
    """
    Detailed RCA comparison: Event parameters vs Baseline & Best cohorts,
    operating envelopes, timeline context, incident logs, and correlations.
    """
    records, plant_list, shift_list, d_from, d_to = query_dataset(
        conn, date_from, date_to, plant_id, "Shift 1,Shift 2,Shift 3"
    )
    norm_target_shift = normalize_shift(shift)

    # Locate the target event
    target_event = None
    for r in records:
        if r["plant_id"] == plant_id and r["date"] == event_date and r["shift"] == norm_target_shift:
            target_event = r
            break

    if not target_event:
        raise HTTPException(
            status_code=404,
            detail=f"No database record found for Plant {plant_id} on {event_date} ({norm_target_shift})."
        )

    cohorts = classify_cohorts(records)
    baseline_cohort = cohorts["baseline_cohort"] or records
    best_cohort = cohorts["best_cohort"] or records
    worst_cohort = cohorts["worst_cohort"]

    event_rec = target_event["recovery_pct"]
    base_recs = [r["recovery_pct"] for r in baseline_cohort if r.get("recovery_pct") is not None]
    best_recs = [r["recovery_pct"] for r in best_cohort if r.get("recovery_pct") is not None]

    base_rec_avg = round(float(np.mean(base_recs)), 2) if base_recs else event_rec
    best_rec_avg = round(float(np.mean(best_recs)), 2) if best_recs else event_rec

    # Parameter Deviation Ranking & Operating Envelopes
    ranked_parameters = []
    for param in PROCESS_PARAMETERS:
        pid = param["id"]
        ev_val = target_event.get(pid)

        base_vals = [float(r[pid]) for r in baseline_cohort if r.get(pid) is not None and not pd.isna(r[pid])]
        best_vals = [float(r[pid]) for r in best_cohort if r.get(pid) is not None and not pd.isna(r[pid])]
        worst_vals = [float(r[pid]) for r in worst_cohort if r.get(pid) is not None and not pd.isna(r[pid])]
        all_vals = [float(r[pid]) for r in records if r.get(pid) is not None and not pd.isna(r[pid])]

        if not base_vals or ev_val is None or pd.isna(ev_val):
            continue

        ev_val = float(ev_val)
        base_mean = float(np.mean(base_vals))
        base_median = float(np.median(base_vals))
        best_mean = float(np.mean(best_vals)) if best_vals else base_mean
        best_median = float(np.median(best_vals)) if best_vals else base_median

        dev_abs = ev_val - base_mean
        dev_pct = ((ev_val - base_mean) / abs(base_mean) * 100.0) if base_mean != 0 else 0.0

        # Correlation with Recovery %
        paired_x = []
        paired_y = []
        for r in records:
            if r.get(pid) is not None and r.get("recovery_pct") is not None and not pd.isna(r[pid]):
                paired_x.append(float(r[pid]))
                paired_y.append(float(r["recovery_pct"]))

        corr_r = 0.0
        if len(paired_x) >= 5:
            vx = np.var(paired_x)
            vy = np.var(paired_y)
            if vx > 0 and vy > 0:
                cov = np.cov(paired_x, paired_y)[0][1]
                corr_r = round(float(cov / (np.sqrt(vx) * np.sqrt(vy))), 3)

        env_worst = calc_envelope(worst_vals)
        env_base = calc_envelope(base_vals)
        env_best = calc_envelope(best_vals)

        abs_dev_pct = abs(dev_pct)
        sample_size = len(all_vals)
        if sample_size < 5:
            strength = "Insufficient Data"
            strength_score = 0
        elif abs_dev_pct >= 15.0 and sample_size >= 25 and abs(corr_r) >= 0.25:
            strength = "Strong Historical Evidence"
            strength_score = 3
        elif abs_dev_pct >= 8.0 and sample_size >= 15:
            strength = "Moderate Evidence"
            strength_score = 2
        elif abs_dev_pct >= 3.0:
            strength = "Weak Evidence"
            strength_score = 1
        else:
            strength = "Negligible Deviation"
            strength_score = 0

        ranked_parameters.append({
            "id": pid,
            "name": param["name"],
            "unit": param["unit"],
            "category": param["category"],
            "event_value": round(ev_val, 2),
            "baseline_mean": round(base_mean, 2),
            "baseline_median": round(base_median, 2),
            "best_mean": round(best_mean, 2),
            "best_median": round(best_median, 2),
            "deviation_abs": round(dev_abs, 2),
            "deviation_pct": round(dev_pct, 2),
            "abs_deviation_pct": round(abs_dev_pct, 2),
            "correlation_with_recovery": corr_r,
            "evidence_strength": strength,
            "evidence_strength_score": strength_score,
            "operating_envelope": {
                "worst": env_worst,
                "baseline": env_base,
                "best": env_best,
                "event_value": round(ev_val, 2),
            },
        })

    ranked_parameters.sort(key=lambda x: (x["evidence_strength_score"], x["abs_deviation_pct"]), reverse=True)

    # Timeline context (+/- 7 days around event)
    target_dt = pd.to_datetime(event_date)
    window_start = (target_dt - pd.Timedelta(days=7)).strftime("%Y-%m-%d")
    window_end = (target_dt + pd.Timedelta(days=7)).strftime("%Y-%m-%d")

    timeline_records = []
    for r in records:
        if r["plant_id"] == plant_id and window_start <= r["date"] <= window_end:
            t_rec = dict(r)
            t_rec["produced_mt"] = r.get("bromine_produced_mt", 0.0)
            t_rec["available_mt"] = r.get("available_bromine_mt", 0.0)
            t_rec["loss_mt"] = r.get("loss_mt", 0.0)
            t_rec["is_selected_event"] = (r["date"] == event_date and r["shift"] == norm_target_shift)
            timeline_records.append(t_rec)
    timeline_records.sort(key=lambda x: (x["date"], x["shift"]))

    # Incident logs
    trip_sql = f"SELECT * FROM equipment_trips WHERE plant_id = '{plant_id}' AND trip_timestamp BETWEEN '{window_start} 00:00:00' AND '{window_end} 23:59:59'"
    maint_sql = f"SELECT * FROM maintenance_logs WHERE plant_id = '{plant_id}' AND log_date BETWEEN '{window_start}' AND '{window_end}'"
    ops_sql = f"SELECT * FROM operational_events WHERE plant_id = '{plant_id}' AND event_date BETWEEN '{window_start}' AND '{window_end}'"

    incident_trips = [dict(t) for t in conn.execute(text(trip_sql)).mappings().all()]
    incident_maint = [dict(m) for m in conn.execute(text(maint_sql)).mappings().all()]
    incident_ops = [dict(o) for o in conn.execute(text(ops_sql)).mappings().all()]

    total_obs = len(records)
    valid_obs = len([r for r in records if r.get("recovery_pct") is not None and r["recovery_pct"] > 0])
    missing_obs = total_obs - valid_obs

    # Baseline & Best batch representations
    baseline_avg_params = {}
    best_avg_params = {}
    for p in PROCESS_PARAMETERS:
        pid = p["id"]
        b_vals = [float(r[pid]) for r in baseline_cohort if r.get(pid) is not None and not pd.isna(r[pid])]
        g_vals = [float(r[pid]) for r in best_cohort if r.get(pid) is not None and not pd.isna(r[pid])]
        baseline_avg_params[pid] = round(float(np.mean(b_vals)), 2) if b_vals else 0.0
        best_avg_params[pid] = round(float(np.mean(g_vals)), 2) if g_vals else 0.0

    baseline_avg_params["date"] = f"Fleet Mean (N={len(baseline_cohort)})"
    baseline_avg_params["shift"] = "Average"
    baseline_avg_params["recovery_pct"] = base_rec_avg

    best_avg_params["date"] = f"Fleet Best (N={len(best_cohort)})"
    best_avg_params["shift"] = "Average"
    best_avg_params["recovery_pct"] = best_rec_avg

    return {
        "event_summary": {
            "id": target_event["id"],
            "plant_id": plant_id,
            "date": event_date,
            "shift": norm_target_shift,
            "recovery_pct": event_rec,
            "baseline_recovery_pct": base_rec_avg,
            "best_recovery_pct": best_rec_avg,
            "loss_vs_baseline_pct": round(event_rec - base_rec_avg, 2),
            "loss_vs_best_pct": round(event_rec - best_rec_avg, 2),
            "available_bromine_mt": target_event["available_bromine_mt"],
            "bromine_produced_mt": target_event["bromine_produced_mt"],
            "loss_mt": target_event["loss_mt"],
            "effluent_loss_mt": target_event.get("effluent_loss_mt", 0.0),
            "sulphur_consumption_mt": target_event.get("sulphur_consumption_mt", 0.0),
            "supervisor": target_event.get("supervisor", "—"),
            "operator": target_event.get("operator", "—"),
            "classification": target_event.get("classification", "WORST"),
        },
        "benchmark_batches": {
            "selected_event": dict(target_event),
            "baseline_batch": baseline_avg_params,
            "best_batch": best_avg_params,
        },
        "parameter_ranking": ranked_parameters,
        "timeline_context": {
            "window_start": window_start,
            "window_end": window_end,
            "data": timeline_records,
            "incidents": {
                "trips": incident_trips,
                "maintenance": incident_maint,
                "operational_events": incident_ops,
            },
        },
        "data_quality": {
            "total_plant_observations": total_obs,
            "valid_recovery_observations": valid_obs,
            "missing_or_zero_recovery": missing_obs,
            "baseline_cohort_size": len(baseline_cohort),
            "best_cohort_size": len(best_cohort),
            "worst_cohort_size": len(worst_cohort),
        },
    }


def calculate_parameter_scatter(
    records: List[Dict[str, Any]],
    plant_id: str,
    event_date: str,
    shift: str,
    parameter_id: str = "chlorine_consumption_mt",
) -> Dict[str, Any]:
    """Returns scatter points (Parameter vs Recovery %) and distribution histogram bins."""
    norm_target_shift = normalize_shift(shift)
    scatter_points = []
    x_vals = []
    y_vals = []
    event_pt = None

    param_meta = next(
        (p for p in PROCESS_PARAMETERS if p["id"] == parameter_id),
        {"name": parameter_id, "unit": ""},
    )

    for r in records:
        x = r.get(parameter_id)
        y = r.get("recovery_pct")
        if x is not None and y is not None and not pd.isna(x) and not pd.isna(y) and y > 0:
            x_val = float(x)
            y_val = float(y)
            is_selected = (
                r["plant_id"] == plant_id and r["date"] == event_date and r["shift"] == norm_target_shift
            )
            pt = {
                "x": round(x_val, 2),
                "y": round(y_val, 2),
                "date": r["date"],
                "shift": r["shift"],
                "plant_id": r["plant_id"],
                "is_selected": is_selected,
            }
            scatter_points.append(pt)
            x_vals.append(x_val)
            y_vals.append(y_val)
            if is_selected:
                event_pt = pt

    # Pearson r
    corr_r = 0.0
    if len(x_vals) >= 5:
        vx = np.var(x_vals)
        vy = np.var(y_vals)
        if vx > 0 and vy > 0:
            cov = np.cov(x_vals, y_vals)[0][1]
            corr_r = round(float(cov / (np.sqrt(vx) * np.sqrt(vy))), 3)

    # 10-bin histogram
    bins_data = []
    if x_vals:
        counts, bin_edges = np.histogram(x_vals, bins=10)
        for i in range(len(counts)):
            bins_data.append({
                "bin_start": round(float(bin_edges[i]), 2),
                "bin_end": round(float(bin_edges[i + 1]), 2),
                "count": int(counts[i]),
            })

    return {
        "parameter_id": parameter_id,
        "parameter_name": param_meta["name"],
        "unit": param_meta["unit"],
        "correlation_r": corr_r,
        "scatter_points": scatter_points,
        "event_point": event_pt,
        "histogram": bins_data,
        "count": len(scatter_points),
    }
