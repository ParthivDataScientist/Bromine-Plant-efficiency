"""
FastAPI Router for Bromine Root Cause Analysis (RCA).
Provides endpoints for:
  - Cohort Overview & KPI thresholds
  - Time-series Performance Trends (Shift-wise and Day-wise)
  - Event Auditing & Operational Status
  - In-depth Single-Event Diagnostic Comparison
  - Parameter Correlation Scatter & Histogram Distributions
  - Cohort Parameter Benchmarking & Batch Data
  - Raw Traceability Records
  - Gemini AI Diagnostics (Single-Event & Fleet-Wide Cohort)
"""

from typing import Optional
from collections import defaultdict
import numpy as np
from fastapi import APIRouter, Query, Body
from backend.app.database import engine

from backend.app.services.rca.constants import (
    PROCESS_PARAMETERS,
    RCA_THRESHOLDS,
    GeminiRcaRequest,
)
from backend.app.services.rca.data_service import (
    query_dataset,
    normalize_shift,
    clean_plant_summary_row,
    fetch_sensor_averages_for_shifts,
)
from backend.app.services.rca.cohort_service import (
    classify_cohorts,
    calculate_cohort_distribution,
)
from backend.app.services.rca.diagnostics_service import (
    analyze_single_event,
    calculate_parameter_scatter,
)
from backend.app.services.rca.gemini_service import (
    analyze_single_event_gemini,
    analyze_cohort_gemini,
)

router = APIRouter(prefix="/api/rca", tags=["Root Cause Analysis"])


@router.get("/overview")
def get_rca_overview(
    date_from: str = Query("2026-04-01"),
    date_to: str = Query("2026-04-30"),
    plants: Optional[str] = Query(None),
    shifts: Optional[str] = Query(None),
    regime: Optional[str] = Query("STEADY_STATE"),
    gpl: Optional[str] = Query(None)
):
    """Returns overview statistics, percentile thresholds, and cohort counts."""
    with engine.connect() as conn:
        records, plant_list, shift_list, d_from, d_to = query_dataset(
            conn, date_from, date_to, plants, shifts, regime=regime, gpl=gpl
        )
        cohorts = classify_cohorts(records)

        base_recs = [r["recovery_pct"] for r in cohorts["baseline_cohort"]]
        best_recs = [r["recovery_pct"] for r in cohorts["best_cohort"]]
        worst_recs = [r["recovery_pct"] for r in cohorts["worst_cohort"]]

        return {
            "thresholds": {
                "worst_threshold_pct": cohorts["p_worst"],
                "baseline_lower_pct": cohorts["p_base_low"],
                "baseline_upper_pct": cohorts["p_base_high"],
                "best_threshold_pct": cohorts["p_best"],
            },
            "cohort_summary": {
                "total_observations": len(records),
                "worst_count": len(cohorts["worst_cohort"]),
                "baseline_count": len(cohorts["baseline_cohort"]),
                "best_count": len(cohorts["best_cohort"]),
                "normal_count": len(records) - len(cohorts["worst_cohort"]) - len(cohorts["baseline_cohort"]) - len(cohorts["best_cohort"]),
                "worst_avg_recovery": round(float(np.mean(worst_recs)), 2) if worst_recs else 0.0,
                "baseline_avg_recovery": round(float(np.mean(base_recs)), 2) if base_recs else 0.0,
                "best_avg_recovery": round(float(np.mean(best_recs)), 2) if best_recs else 0.0,
                "dataset_mean_recovery": cohorts["mean_recovery"],
                "dataset_median_recovery": cohorts["median_recovery"],
            },
            "meta": {
                "date_from": d_from,
                "date_to": d_to,
                "plants": plant_list,
                "shifts": shift_list,
            },
        }


@router.get("/performance")
def get_rca_performance(
    date_from: str = Query("2026-04-01"),
    date_to: str = Query("2026-04-30"),
    plants: Optional[str] = Query(None),
    shifts: Optional[str] = Query(None),
    cohort_filter: Optional[str] = Query("ALL"),
    regime: Optional[str] = Query("STEADY_STATE"),
    gpl: Optional[str] = Query(None),
    view_mode: Optional[str] = Query("SHIFT")
):
    """Returns time-series performance data points with multi-select cohort filtering (Shift-wise or Day-wise)."""
    with engine.connect() as conn:
        records, plant_list, shift_list, d_from, d_to = query_dataset(
            conn, date_from, date_to, plants, shifts, regime=regime, gpl=gpl
        )
        cohorts = classify_cohorts(records)

        allowed_cohorts = set([c.strip().upper() for c in (cohort_filter or "ALL").split(",") if c.strip()])

        # Day-wise aggregation mode
        if view_mode and view_mode.upper() == "DAY":
            daily_groups = defaultdict(lambda: {
                "date": None,
                "plant_id": None,
                "produced_mt": 0.0,
                "available_mt": 0.0,
                "loss_mt": 0.0,
                "shifts": [],
                "ids": [],
                "raw_records": []
            })
            for r in records:
                key = (str(r["date"]), str(r["plant_id"]))
                g = daily_groups[key]
                g["date"] = str(r["date"])
                g["plant_id"] = str(r["plant_id"])
                g["produced_mt"] += float(r.get("bromine_produced_mt") or 0.0)
                g["available_mt"] += float(r.get("available_bromine_mt") or 0.0)
                g["loss_mt"] += float(r.get("loss_mt") or 0.0)
                g["shifts"].append(r.get("shift"))
                g["ids"].append(r.get("id"))
                g["raw_records"].append(r)

            daily_points = []
            for (dt_str, p_id), g in sorted(daily_groups.items(), key=lambda x: (x[0][0], x[0][1])):
                av = g["available_mt"]
                pr = g["produced_mt"]
                rec = round((pr / av * 100.0), 2) if av > 0 else 0.0

                if rec <= cohorts["p_worst"]:
                    cls = "WORST"
                elif cohorts["p_base_low"] <= rec <= cohorts["p_base_high"]:
                    cls = "BASELINE"
                elif rec >= cohorts["p_best"]:
                    cls = "BEST"
                else:
                    cls = "NORMAL"

                if "ALL" not in allowed_cohorts and len(allowed_cohorts) > 0:
                    if cls not in allowed_cohorts:
                        continue

                daily_points.append({
                    "id": f"{p_id}-{dt_str}",
                    "date": dt_str,
                    "plant_id": p_id,
                    "shift": f"Daily ({len(g['shifts'])} Shifts)",
                    "shifts_included": g["shifts"],
                    "recovery_pct": rec,
                    "classification": cls,
                    "available_bromine_mt": round(av, 3),
                    "bromine_produced_mt": round(pr, 3),
                    "loss_mt": round(g["loss_mt"], 3),
                    "is_aggregated_day": True,
                })

            return {
                "performance_trend": daily_points,
                "points": daily_points,
                "total_points": len(daily_points),
                "thresholds": {
                    "worst_threshold_pct": cohorts["p_worst"],
                    "baseline_lower_pct": cohorts["p_base_low"],
                    "baseline_upper_pct": cohorts["p_base_high"],
                    "best_threshold_pct": cohorts["p_best"],
                    "mean_recovery": cohorts["mean_recovery"],
                    "median_recovery": cohorts["median_recovery"],
                },
                "meta": {
                    "cohort_filter": list(allowed_cohorts),
                    "date_from": d_from,
                    "date_to": d_to,
                    "view_mode": "DAY",
                },
            }

        # Shift-wise default mode
        filtered_points = []
        for r in records:
            cls = r.get("classification", "NORMAL")
            if "ALL" not in allowed_cohorts and len(allowed_cohorts) > 0:
                if cls not in allowed_cohorts:
                    continue

            filtered_points.append({
                "id": r["id"],
                "date": r["date"],
                "plant_id": r["plant_id"],
                "shift": r["shift"],
                "recovery_pct": r["recovery_pct"],
                "classification": cls,
                "available_bromine_mt": r["available_bromine_mt"],
                "bromine_produced_mt": r["bromine_produced_mt"],
                "loss_mt": r["loss_mt"],
                "supervisor": r.get("supervisor", "—"),
                "operator": r.get("operator", "—"),
            })

        return {
            "performance_trend": filtered_points,
            "points": filtered_points,
            "total_points": len(filtered_points),
            "thresholds": {
                "worst_threshold_pct": cohorts["p_worst"],
                "baseline_lower_pct": cohorts["p_base_low"],
                "baseline_upper_pct": cohorts["p_base_high"],
                "best_threshold_pct": cohorts["p_best"],
                "mean_recovery": cohorts["mean_recovery"],
                "median_recovery": cohorts["median_recovery"],
            },
            "meta": {
                "cohort_filter": list(allowed_cohorts),
                "date_from": d_from,
                "date_to": d_to,
                "view_mode": "SHIFT",
            },
        }


@router.get("/events")
def get_rca_events(
    date_from: str = Query("2026-04-01"),
    date_to: str = Query("2026-04-30"),
    plants: Optional[str] = Query(None),
    shifts: Optional[str] = Query(None),
    cohort: Optional[str] = Query("ALL"),
    limit: int = Query(100),
    regime: Optional[str] = Query("STEADY_STATE"),
    gpl: Optional[str] = Query(None)
):
    """Returns list of operational events/batches filtered by cohort in MT."""
    from sqlalchemy import text

    with engine.connect() as conn:
        records, plant_list, shift_list, d_from, d_to = query_dataset(
            conn, date_from, date_to, plants, shifts, regime=regime, gpl=gpl
        )
        cohorts = classify_cohorts(records)

        base_recs = [r["recovery_pct"] for r in cohorts["baseline_cohort"]]
        baseline_avg = round(float(np.mean(base_recs)), 2) if base_recs else cohorts["mean_recovery"]

        trip_sql = "SELECT plant_id, trip_timestamp, equipment_name, trip_reason, downtime_hours FROM equipment_trips"
        ops_sql = "SELECT plant_id, event_date, shift, event_type, equipment, description, downtime_minutes FROM operational_events"
        trips = conn.execute(text(trip_sql)).mappings().all()
        ops = conn.execute(text(ops_sql)).mappings().all()

        trip_map = defaultdict(list)
        for t in trips:
            d_str = str(t["trip_timestamp"])[:10]
            trip_map[(t["plant_id"], d_str)].append(t)

        ops_map = defaultdict(list)
        for o in ops:
            ops_map[(o["plant_id"], str(o["event_date"]), normalize_shift(o["shift"]))].append(o)

        cohort_str = (cohort or "ALL").upper().strip()
        if cohort_str in ("WORST",):
            target_records = cohorts["worst_cohort"]
        elif cohort_str in ("BASELINE",):
            target_records = cohorts["baseline_cohort"]
        elif cohort_str in ("BEST", "GOOD"):
            target_records = cohorts["best_cohort"]
        elif cohort_str == "ALL":
            target_records = records
        else:
            selected_cohorts = [c.strip() for c in cohort_str.split(",") if c.strip()]
            target_records = [r for r in records if r.get("classification") in selected_cohorts]

        events_list = []
        for r in target_records:
            dev = round(r["recovery_pct"] - baseline_avg, 2)
            k = (r["plant_id"], r["date"], r["shift"])
            tk = (r["plant_id"], r["date"])
            has_trip = len(trip_map[tk]) > 0
            has_ops = len(ops_map[k]) > 0

            cls = r.get("classification", "NORMAL")
            if has_trip:
                downtime_status = "Trip/Interlock"
            elif has_ops:
                downtime_status = "Operational Event"
            elif cls == "WORST":
                downtime_status = "Process Inefficiency"
            elif cls == "BEST":
                downtime_status = "Optimal Run"
            elif cls == "BASELINE":
                downtime_status = "Standard Operation"
            else:
                downtime_status = "Normal Operation"

            events_list.append({
                "id": r["id"],
                "date": r["date"],
                "plant_id": r["plant_id"],
                "shift": r["shift"],
                "recovery_pct": r["recovery_pct"],
                "baseline_recovery_pct": baseline_avg,
                "deviation_pct": dev,
                "available_bromine_mt": r["available_bromine_mt"],
                "bromine_produced_mt": r["bromine_produced_mt"],
                "production_loss_mt": r["loss_mt"],
                "effluent_loss_mt": r.get("effluent_loss_mt", 0.0),
                "sulphur_consumption_mt": r.get("sulphur_consumption_mt", 0.0),
                "classification": cls,
                "operational_status": downtime_status,
                "has_incident_logs": (has_trip or has_ops),
                "supervisor": r.get("supervisor", "—"),
                "operator": r.get("operator", "—"),
            })

        if cohort_str == "WORST":
            events_list.sort(key=lambda x: x["deviation_pct"])
        elif cohort_str in ("BEST", "GOOD"):
            events_list.sort(key=lambda x: x["deviation_pct"], reverse=True)
        else:
            events_list.sort(key=lambda x: (x["date"], x["deviation_pct"]), reverse=True)

        limit_num = int(limit) if isinstance(limit, (int, str)) and str(limit).isdigit() else 100
        return {
            "events": events_list[:limit_num],
            "total_events": len(events_list),
            "total_abnormal_events": len(events_list),
            "counts": {
                "all": len(records),
                "worst": len(cohorts["worst_cohort"]),
                "baseline": len(cohorts["baseline_cohort"]),
                "best": len(cohorts["best_cohort"]),
                "normal": len(records) - len(cohorts["worst_cohort"]) - len(cohorts["baseline_cohort"]) - len(cohorts["best_cohort"]),
            },
            "baseline_benchmark_pct": baseline_avg,
            "selected_cohort": cohort_str,
            "meta": {"date_from": d_from, "date_to": d_to},
        }


@router.get("/event/{plant_id}/{event_date}/{shift}/analysis")
def get_rca_event_analysis(
    plant_id: str,
    event_date: str,
    shift: str,
    date_from: Optional[str] = Query("2025-04-01"),
    date_to: Optional[str] = Query("2026-06-30")
):
    """Detailed RCA comparison: Event parameters vs Baseline & Best cohorts, operating envelopes, and correlations."""
    with engine.connect() as conn:
        return analyze_single_event(conn, plant_id, event_date, shift, date_from, date_to)


@router.get("/event/{plant_id}/{event_date}/{shift}/scatter")
def get_rca_parameter_scatter(
    plant_id: str,
    event_date: str,
    shift: str,
    parameter_id: str = Query("chlorine_consumption_mt"),
    date_from: Optional[str] = Query("2025-04-01"),
    date_to: Optional[str] = Query("2026-06-30")
):
    """Returns scatter plot pairs (Parameter vs Recovery %) and distribution histogram bins."""
    with engine.connect() as conn:
        records, plant_list, shift_list, d_from, d_to = query_dataset(
            conn, date_from, date_to, plant_id, "Shift 1,Shift 2,Shift 3"
        )
        return calculate_parameter_scatter(records, plant_id, event_date, shift, parameter_id)


@router.get("/cohort-parameter-distribution")
def get_cohort_parameter_distribution(
    date_from: str = Query("2026-04-01"),
    date_to: str = Query("2026-04-30"),
    plants: Optional[str] = Query(None),
    shifts: Optional[str] = Query(None),
    category: Optional[str] = Query("Flows & Consumptions"),
    regime: Optional[str] = Query("STEADY_STATE"),
    gpl: Optional[str] = Query(None)
):
    """Returns statistical distributions for WORST, BASELINE, BEST cohorts across all parameters."""
    with engine.connect() as conn:
        records, plant_list, shift_list, d_from, d_to = query_dataset(
            conn, date_from, date_to, plants, shifts, regime=regime, gpl=gpl
        )
        return calculate_cohort_distribution(records, plant_list, shift_list, d_from, d_to)


@router.get("/records")
def get_rca_raw_records(
    date_from: str = Query("2026-04-01"),
    date_to: str = Query("2026-04-30"),
    plants: Optional[str] = Query(None),
    shifts: Optional[str] = Query(None),
    cohort: Optional[str] = Query("ALL"),
    limit: int = Query(100),
    regime: Optional[str] = Query("STEADY_STATE"),
    gpl: Optional[str] = Query("ALL")
):
    """Data Traceability Endpoint: returns raw historical database records for inspection."""
    with engine.connect() as conn:
        records, plant_list, shift_list, d_from, d_to = query_dataset(
            conn, date_from, date_to, plants, shifts, regime=regime, gpl=gpl
        )
        classify_cohorts(records)

        allowed_cohorts = set([c.strip().upper() for c in (cohort or "ALL").split(",") if c.strip()])

        filtered = []
        for r in records:
            cls = r.get("classification", "NORMAL")
            if "ALL" not in allowed_cohorts and len(allowed_cohorts) > 0:
                if cls not in allowed_cohorts:
                    continue
            filtered.append(r)

        return {
            "records": filtered[:limit],
            "total_matching": len(filtered),
            "meta": {"cohort": cohort, "date_from": d_from, "date_to": d_to}
        }


@router.post("/event/{plant_id}/{event_date}/{shift}/ai-analysis")
def generate_gemini_rca_analysis(
    plant_id: str,
    event_date: str,
    shift: str,
    req: Optional[GeminiRcaRequest] = Body(default=None),
    date_from: Optional[str] = Query("2025-04-01"),
    date_to: Optional[str] = Query("2026-06-30")
):
    """Generates industrial Chemical Engineering Root Cause Analysis powered by Google Gemini AI."""
    with engine.connect() as conn:
        return analyze_single_event_gemini(conn, plant_id, event_date, shift, req, date_from, date_to)


@router.post("/ai-cohort-analysis")
def generate_gemini_cohort_rca_analysis(
    req: Optional[GeminiRcaRequest] = None,
    regime: Optional[str] = Query("STEADY_STATE"),
    gpl: Optional[str] = Query(None),
    scope: str = Query("ALL_WORST", description="ALL_WORST, WORST_VS_BEST, or BEST_BENCHMARK"),
    date_from: Optional[str] = Query("2026-04-01"),
    date_to: Optional[str] = Query("2026-06-30"),
    plants: Optional[str] = Query(None),
    shifts: Optional[str] = Query(None),
    plant_id: Optional[str] = Query(None),
    event_date: Optional[str] = Query(None),
    shift: Optional[str] = Query(None)
):
    """Fleet-Wide and Cohort Root Cause Analysis powered by Gemini AI with deterministic fallbacks."""
    with engine.connect() as conn:
        return analyze_cohort_gemini(
            conn,
            req=req,
            regime=regime,
            gpl=gpl,
            scope=scope,
            date_from=date_from,
            date_to=date_to,
            plants=plants,
            shifts=shifts,
            plant_id=plant_id,
            event_date=event_date,
            shift=shift,
        )
