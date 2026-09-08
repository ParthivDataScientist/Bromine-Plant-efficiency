"""
shift_patterns.py — FastAPI router for Shift-to-Shift Recovery Pattern Analysis
Endpoint: /api/shift-recovery-patterns

Analyzes intra-day recovery dynamics between consecutive shifts (Shift 1 -> Shift 2 -> Shift 3)
on the same calendar date, identifying significant transitions, drops followed by recoveries,
and enabling operational root-cause drilldowns into process parameters.
"""

from fastapi import APIRouter, Query
from typing import Optional, List, Dict, Any
from collections import defaultdict
from sqlalchemy.sql import text
from backend.app.database import engine

router = APIRouter(prefix="/api", tags=["Shift Recovery Patterns"])

def normalize_shift(s: str) -> str:
    """Normalize shift string format to 'Shift 1', 'Shift 2', 'Shift 3'."""
    s = str(s).strip()
    for n in ("1", "2", "3"):
        if s.lower().replace(" ", "") == f"shift{n}":
            return f"Shift {n}"
    return s

def classify_transition(delta: float, threshold: float) -> str:
    """Classify a single shift-to-shift transition based on configurable threshold."""
    if delta >= threshold:
        return "IMPROVEMENT"
    elif delta <= -threshold:
        return "DECLINE"
    else:
        return "STABLE"

def classify_daily_pattern(t12: str, t23: str) -> Dict[str, str]:
    """
    Dynamically classify daily pattern based on consecutive transition directions.
    Does NOT assume Shift 1 is low or Shift 2/3 is high. Works for all combinations.
    """
    if t12 == "DECLINE" and t23 == "IMPROVEMENT":
        return {
            "name": "Drop → Recovery",
            "code": "DROP_RECOVERY",
            "desc": "Significant decline in Shift 2 followed by recovery in Shift 3"
        }
    elif t12 == "IMPROVEMENT" and t23 == "DECLINE":
        return {
            "name": "Spike → Drop",
            "code": "SPIKE_DROP",
            "desc": "Significant surge in Shift 2 followed by decline in Shift 3"
        }
    elif t12 == "IMPROVEMENT" and t23 == "IMPROVEMENT":
        return {
            "name": "Continuous Improvement",
            "code": "CONTINUOUS_IMPROVEMENT",
            "desc": "Sequential gains across all shifts (S1 < S2 < S3)"
        }
    elif t12 == "DECLINE" and t23 == "DECLINE":
        return {
            "name": "Continuous Decline",
            "code": "CONTINUOUS_DECLINE",
            "desc": "Sequential drops across all shifts (S1 > S2 > S3)"
        }
    elif t12 == "IMPROVEMENT" and t23 == "STABLE":
        return {
            "name": "S1 Low → S2 Recovery",
            "code": "S1_LOW_S2_REC",
            "desc": "Shift 1 low; recovered in Shift 2 and sustained into Shift 3"
        }
    elif t12 == "DECLINE" and t23 == "STABLE":
        return {
            "name": "S2 Drop → S3 Sustained Low",
            "code": "S2_DROP_S3_LOW",
            "desc": "Shift 2 dropped significantly and remained depressed in Shift 3"
        }
    elif t12 == "STABLE" and t23 == "DECLINE":
        return {
            "name": "S3 Major Drop",
            "code": "S3_MAJOR_DROP",
            "desc": "Steady operation in S1/S2 followed by severe drop in Shift 3"
        }
    elif t12 == "STABLE" and t23 == "IMPROVEMENT":
        return {
            "name": "S3 Major Recovery",
            "code": "S3_MAJOR_REC",
            "desc": "Steady operation in S1/S2 followed by strong surge in Shift 3"
        }
    else:
        return {
            "name": "Stable Intra-day",
            "code": "STABLE",
            "desc": "Normal shift-to-shift variation within threshold bounds"
        }

@router.get("/shift-recovery-patterns")
def get_shift_recovery_patterns(
    date_from: str = Query("2025-04-01"),
    date_to: str = Query("2026-04-30"),
    plant: Optional[str] = Query("S-3"),
    plants: Optional[str] = Query(None),
    threshold: float = Query(5.0, ge=0.5, le=50.0),
    pattern_filter: Optional[str] = Query("ALL"),
    regime: Optional[str] = Query("STEADY_STATE"),
    months: Optional[str] = Query(None),
):
    """
    Returns shift-to-shift chronological recovery analysis, pattern classification,
    and process telemetry parameters for operational RCA.
    """
    ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]

    # Defensive parsing of parameters for both direct call and FastAPI routing
    date_from = date_from if isinstance(date_from, str) else "2025-04-01"
    date_to = date_to if isinstance(date_to, str) else "2026-04-30"
    regime = regime if isinstance(regime, str) else "STEADY_STATE"
    pattern_filter = pattern_filter if isinstance(pattern_filter, str) else "ALL"
    try:
        threshold = float(threshold) if not hasattr(threshold, "default") else 5.0
    except Exception:
        threshold = 5.0

    # Resolve target plant(s)
    if isinstance(plants, str) and plants.strip():
        plant_list = [p.strip() for p in plants.split(",") if p.strip()]
    elif isinstance(plant, str) and plant.strip() and plant.strip() != "All":
        plant_list = [plant.strip()]
    else:
        plant_list = ALL_PLANTS

    plant_ph = ",".join([f"'{p}'" for p in plant_list])
    shift_pats = ["Shift 1", "Shift 2", "Shift 3", "Shift1", "Shift2", "Shift3"]
    shift_ph = " OR ".join([f"shift LIKE '%{p}%'" for p in shift_pats])

    month_list = [int(m.strip()) for m in months.split(",") if m.strip().isdigit()] if isinstance(months, str) and months.strip() else []

    with engine.connect() as conn:
        # Check available date bounds
        chk_sql = f"SELECT COUNT(*) as c FROM plant_summary WHERE plant_id IN ({plant_ph}) AND date BETWEEN '{date_from}' AND '{date_to}'"
        row_count = conn.execute(text(chk_sql)).scalar()
        if not row_count or row_count == 0:
            min_max = conn.execute(text("SELECT MIN(date) as min_d, MAX(date) as max_d FROM plant_summary")).mappings().first()
            if min_max and min_max["min_d"]:
                date_from = str(min_max["min_d"])
                date_to = str(min_max["max_d"])

        # Fetch production data from plant_summary
        sql_summary = f"""
            SELECT plant_id, date, shift,
                   bittern_gpl, available_bromine, effluent_loss,
                   hpl_base_br2_kg,
                   bittern_consumption, chlorine_consumption,
                   so2_consumption, process_water_consumption, acid_consumption
            FROM plant_summary
            WHERE plant_id IN ({plant_ph})
              AND date BETWEEN '{date_from}' AND '{date_to}'
              AND ({shift_ph})
            ORDER BY date, plant_id, shift
        """
        raw_summary = [dict(r) for r in conn.execute(text(sql_summary)).mappings().all()]

        # Fetch shift-level telemetry averages from plant table for process context
        sql_telemetry = f"""
            SELECT plant_id, date, shift,
                   COUNT(*) as total_records,
                   AVG(bittern_flow) as avg_bittern_flow,
                   AVG(bittern_pres) as avg_bittern_pres,
                   AVG(chlorine_flow) as avg_chlorine_flow,
                   AVG(chlorine_pres) as avg_chlorine_pres,
                   AVG(water_flow) as avg_water_flow,
                   AVG(water_pres) as avg_water_pres,
                   AVG(so2_flow) as avg_so2_flow,
                   AVG(so2_pres) as avg_so2_pres,
                   AVG(acid_flow) as avg_acid_flow,
                   AVG(air_pressure) as avg_air_pressure,
                   AVG(ph_1) as avg_ph_1,
                   AVG(ph_2) as avg_ph_2,
                   AVG(ph_3) as avg_ph_3,
                   AVG(bittern_temp) as avg_bittern_temp,
                   AVG(blower_rpm) as avg_blower_rpm,
                   AVG(blower_current) as avg_blower_current
            FROM plant
            WHERE plant_id IN ({plant_ph})
              AND date BETWEEN '{date_from}' AND '{date_to}'
              AND ({shift_ph})
            GROUP BY plant_id, date, shift
        """
        raw_telemetry = [dict(r) for r in conn.execute(text(sql_telemetry)).mappings().all()]

    telemetry_map = {}
    for t in raw_telemetry:
        d_str = str(t["date"])
        sh = normalize_shift(t["shift"])
        telemetry_map[(t["plant_id"], d_str, sh)] = t

    # Clean, normalize and filter by regime
    # Group rows by (plant_id, date, shift)
    cleaned_shifts = {}
    for r in raw_summary:
        d_str = str(r["date"])
        if month_list and int(d_str.split("-")[1]) not in month_list:
            continue

        sh = normalize_shift(r["shift"])
        if sh not in ("Shift 1", "Shift 2", "Shift 3"):
            continue

        p_id = r["plant_id"]
        prod = float(r.get("hpl_base_br2_kg") or 0.0)
        avail = float(r.get("available_bromine") or 0.0)
        prod = max(0.0, prod)
        avail = max(0.0, avail)

        rec = (prod / avail * 100.0) if avail > 0 else 0.0

        # Tag regime
        if rec > 100.0 or rec < 0.0 or avail <= 0:
            reg = "DATA_ANOMALY"
        elif prod < 100.0 or rec < 30.0:
            reg = "STARTUP_SHUTDOWN"
        elif rec > 70.0:
            reg = "CARRYOVER"
        else:
            reg = "STEADY_STATE"

        # Apply regime filtering
        if regime == "STEADY_STATE" and reg not in ("STEADY_STATE", "CARRYOVER"):
            continue
        elif regime == "ALL_VALID" and reg not in ("STEADY_STATE", "CARRYOVER"):
            continue
        elif regime == "CARRYOVER" and reg != "CARRYOVER":
            continue
        elif regime == "STARTUP_SHUTDOWN" and reg != "STARTUP_SHUTDOWN":
            continue
        # ALL_RECORDS keeps all

        t_data = telemetry_map.get((p_id, d_str, sh), {})

        cleaned_shifts[(p_id, d_str, sh)] = {
            "date": d_str,
            "plant_id": p_id,
            "shift": sh,
            "recovery_pct": round(rec, 2),
            "bromine_produced_kg": round(prod, 2),
            "available_bromine_kg": round(avail, 2),
            "bittern_gpl": round(float(r.get("bittern_gpl") or 0.0), 3),
            "bittern_consumption_kg": round(float(r.get("bittern_consumption") or 0.0), 1),
            "chlorine_consumption_kg": round(float(r.get("chlorine_consumption") or 0.0), 1),
            "so2_consumption_kg": round(float(r.get("so2_consumption") or 0.0), 1),
            "water_consumption_m3": round(float(r.get("process_water_consumption") or 0.0), 1),
            "acid_consumption_kg": round(float(r.get("acid_consumption") or 0.0), 1),
            "effluent_loss_kg": round(float(r.get("effluent_loss") or 0.0), 1),
            "regime": reg,
            # Process telemetry
            "avg_bittern_flow": round(float(t_data.get("avg_bittern_flow") or 0.0), 2),
            "avg_bittern_pres": round(float(t_data.get("avg_bittern_pres") or 0.0), 2),
            "avg_chlorine_flow": round(float(t_data.get("avg_chlorine_flow") or 0.0), 2),
            "avg_chlorine_pres": round(float(t_data.get("avg_chlorine_pres") or 0.0), 2),
            "avg_ph_1": round(float(t_data.get("avg_ph_1") or 0.0), 2),
            "avg_ph_2": round(float(t_data.get("avg_ph_2") or 0.0), 2),
            "avg_ph_3": round(float(t_data.get("avg_ph_3") or 0.0), 2),
            "avg_bittern_temp": round(float(t_data.get("avg_bittern_temp") or 0.0), 1),
            "avg_blower_rpm": round(float(t_data.get("avg_blower_rpm") or 0.0), 1),
        }

    # Group into Date records (per plant, or aggregated if multi-plant)
    # If single plant selected: grouped by date for that plant
    # If multiple plants selected: group by (date, plant_id)
    daily_groups = defaultdict(lambda: {"shifts": {}, "plant_id": None})
    for (p_id, d_str, sh), shift_obj in cleaned_shifts.items():
        key = (p_id, d_str) if len(plant_list) > 1 else d_str
        daily_groups[key]["plant_id"] = p_id
        daily_groups[key]["shifts"][sh] = shift_obj

    processed_dates = []
    pattern_counts = defaultdict(int)
    major_improvements_count = 0
    major_drops_count = 0
    drop_then_recovery_count = 0
    spike_then_drop_count = 0

    all_s1_recs = []
    all_s2_recs = []
    all_s3_recs = []

    for key, group in daily_groups.items():
        p_id = group["plant_id"]
        d_str = key[1] if isinstance(key, tuple) else key
        shifts = group["shifts"]

        s1_obj = shifts.get("Shift 1")
        s2_obj = shifts.get("Shift 2")
        s3_obj = shifts.get("Shift 3")

        # Must have at least 2 consecutive shifts to analyze transition
        # Standard 3-shift analysis requires S1, S2, S3
        has_all_three = bool(s1_obj and s2_obj and s3_obj)
        if not has_all_three:
            # Partial data handling: record if at least 2 shifts present, else skip
            if not (s1_obj and s2_obj) and not (s2_obj and s3_obj):
                continue

        s1_rec = s1_obj["recovery_pct"] if s1_obj else None
        s2_rec = s2_obj["recovery_pct"] if s2_obj else None
        s3_rec = s3_obj["recovery_pct"] if s3_obj else None

        if s1_rec is not None:
            all_s1_recs.append(s1_rec)
        if s2_rec is not None:
            all_s2_recs.append(s2_rec)
        if s3_rec is not None:
            all_s3_recs.append(s3_rec)

        # Delta calculations
        delta_12 = round(s2_rec - s1_rec, 2) if (s1_rec is not None and s2_rec is not None) else None
        delta_23 = round(s3_rec - s2_rec, 2) if (s2_rec is not None and s3_rec is not None) else None

        pct_change_12 = round((delta_12 / s1_rec * 100.0), 1) if (delta_12 is not None and s1_rec and s1_rec > 0) else None
        pct_change_23 = round((delta_23 / s2_rec * 100.0), 1) if (delta_23 is not None and s2_rec and s2_rec > 0) else None

        # Classify transitions
        t12 = classify_transition(delta_12, threshold) if delta_12 is not None else "NO_DATA"
        t23 = classify_transition(delta_23, threshold) if delta_23 is not None else "NO_DATA"

        if t12 == "IMPROVEMENT":
            major_improvements_count += 1
        elif t12 == "DECLINE":
            major_drops_count += 1

        if t23 == "IMPROVEMENT":
            major_improvements_count += 1
        elif t23 == "DECLINE":
            major_drops_count += 1

        # Classify Pattern
        pat_info = classify_daily_pattern(t12, t23)
        pattern_name = pat_info["name"]
        pattern_code = pat_info["code"]
        pattern_desc = pat_info["desc"]

        pattern_counts[pattern_name] += 1

        if pattern_code == "DROP_RECOVERY":
            drop_then_recovery_count += 1
        elif pattern_code == "SPIKE_DROP":
            spike_then_drop_count += 1

        # Largest shift change & max absolute change
        deltas = [d for d in (delta_12, delta_23) if d is not None]
        max_abs = max([abs(d) for d in deltas]) if deltas else 0.0
        largest_delta = max(deltas, key=lambda x: abs(x)) if deltas else 0.0

        has_significant_change = max_abs >= threshold

        # Severity
        if max_abs >= 15.0:
            severity = "HIGH"
        elif max_abs >= threshold:
            severity = "MEDIUM"
        else:
            severity = "NORMAL"

        # Apply pattern filter if requested
        if pattern_filter and pattern_filter != "ALL":
            if pattern_filter == "SIGNIFICANT_ANY" and not has_significant_change:
                continue
            elif pattern_filter == "DROP_RECOVERY" and pattern_code != "DROP_RECOVERY":
                continue
            elif pattern_filter == "SPIKE_DROP" and pattern_code != "SPIKE_DROP":
                continue
            elif pattern_filter == "CONTINUOUS_IMPROVEMENT" and pattern_code != "CONTINUOUS_IMPROVEMENT":
                continue
            elif pattern_filter == "CONTINUOUS_DECLINE" and pattern_code != "CONTINUOUS_DECLINE":
                continue
            elif pattern_filter == "S1_LOW_S2_REC" and pattern_code != "S1_LOW_S2_REC":
                continue
            elif pattern_filter == "S2_DROP_S3_LOW" and pattern_code != "S2_DROP_S3_LOW":
                continue
            elif pattern_filter == "S3_MAJOR_DROP" and pattern_code != "S3_MAJOR_DROP":
                continue
            elif pattern_filter == "S3_MAJOR_REC" and pattern_code != "S3_MAJOR_REC":
                continue
            elif pattern_filter == "STABLE" and pattern_code != "STABLE":
                continue

        processed_dates.append({
            "date": d_str,
            "plant_id": p_id,
            "s1_recovery": s1_rec,
            "s2_recovery": s2_rec,
            "s3_recovery": s3_rec,
            "s1_prod": s1_obj["bromine_produced_kg"] if s1_obj else None,
            "s2_prod": s2_obj["bromine_produced_kg"] if s2_obj else None,
            "s3_prod": s3_obj["bromine_produced_kg"] if s3_obj else None,
            "s1_avail": s1_obj["available_bromine_kg"] if s1_obj else None,
            "s2_avail": s2_obj["available_bromine_kg"] if s2_obj else None,
            "s3_avail": s3_obj["available_bromine_kg"] if s3_obj else None,
            "delta_12": delta_12,
            "delta_23": delta_23,
            "pct_change_12": pct_change_12,
            "pct_change_23": pct_change_23,
            "t12_classification": t12,
            "t23_classification": t23,
            "largest_change": largest_delta,
            "max_abs_change": round(max_abs, 2),
            "has_significant_change": has_significant_change,
            "pattern": pattern_name,
            "pattern_code": pattern_code,
            "pattern_desc": pattern_desc,
            "severity": severity,
            # Process variable context for root-cause drilldown
            "shift_details": {
                "Shift 1": s1_obj,
                "Shift 2": s2_obj,
                "Shift 3": s3_obj
            }
        })

    # Sort chronological by date for chart
    processed_dates.sort(key=lambda x: (x["date"], x["plant_id"]))

    total_dates = len(processed_dates)
    sig_dates_count = sum(1 for d in processed_dates if d["has_significant_change"])

    summary = {
        "total_dates_analyzed": total_dates,
        "dates_with_significant_change": sig_dates_count,
        "significant_dates_pct": round((sig_dates_count / total_dates * 100.0), 1) if total_dates > 0 else 0.0,
        "drop_then_recovery_count": drop_then_recovery_count,
        "spike_then_drop_count": spike_then_drop_count,
        "major_improvements_count": major_improvements_count,
        "major_drops_count": major_drops_count,
        "threshold_used": threshold,
        "average_s1_recovery": round(sum(all_s1_recs) / len(all_s1_recs), 2) if all_s1_recs else 0.0,
        "average_s2_recovery": round(sum(all_s2_recs) / len(all_s2_recs), 2) if all_s2_recs else 0.0,
        "average_s3_recovery": round(sum(all_s3_recs) / len(all_s3_recs), 2) if all_s3_recs else 0.0,
    }

    return {
        "status": "success",
        "plant": plant if len(plant_list) == 1 else "Multi-Plant",
        "plants_analyzed": plant_list,
        "date_from": date_from,
        "date_to": date_to,
        "threshold": threshold,
        "summary": summary,
        "pattern_distribution": dict(pattern_counts),
        "dates": processed_dates
    }

@router.get("/shift-recovery-plant-percentiles")
def get_shift_recovery_plant_percentiles(
    date_from: str = Query("2025-04-01"),
    date_to: str = Query("2026-04-30"),
    regime: Optional[str] = Query("ALL_VALID"),
    percentile: float = Query(10.0, ge=1.0, le=49.0),
):
    """
    Computes plant-level shift recovery extremes across all plants (S-3 to S-10).
    Calculates bottom percentile (e.g. 10th percentile for bad recovery) and
    top percentile (e.g. 90th percentile for best recovery) across all operational shifts,
    counting how many shifts in each plant fall into bottom 10% vs top 10%,
    with breakdown by Shift 1, Shift 2, and Shift 3.
    """
    import numpy as np
    ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]
    plant_ph = ",".join([f"'{p}'" for p in ALL_PLANTS])
    shift_pats = ["Shift 1", "Shift 2", "Shift 3", "Shift1", "Shift2", "Shift3"]
    shift_ph = " OR ".join([f"shift LIKE '%{p}%'" for p in shift_pats])

    date_from = str(date_from).strip() or "2025-04-01"
    date_to = str(date_to).strip() or "2026-04-30"
    regime = str(regime).strip() if regime else "ALL_VALID"
    try:
        pct_val = float(percentile) if not hasattr(percentile, "default") else 10.0
    except Exception:
        pct_val = 10.0

    with engine.connect() as conn:
        sql = f"""
            SELECT plant_id, date, shift,
                   hpl_base_br2_kg, available_bromine
            FROM plant_summary
            WHERE plant_id IN ({plant_ph})
              AND date BETWEEN '{date_from}' AND '{date_to}'
              AND available_bromine > 0 AND hpl_base_br2_kg > 0
              AND ({shift_ph})
            ORDER BY plant_id, date, shift
        """
        rows = [dict(r) for r in conn.execute(text(sql)).mappings().all()]

    if not rows:
        return {
            "status": "empty",
            "message": "No data available in the database for this request.",
            "date_from": date_from,
            "date_to": date_to,
            "p10_threshold": 0.0,
            "p90_threshold": 0.0,
            "plants": []
        }

    valid_shifts = []
    for r in rows:
        prod = float(r.get("hpl_base_br2_kg") or 0.0)
        avail = float(r.get("available_bromine") or 0.0)
        if avail <= 0:
            continue
        rec = (prod / avail) * 100.0
        sh = normalize_shift(r.get("shift", ""))
        if sh not in ("Shift 1", "Shift 2", "Shift 3"):
            continue

        # Physical boundary: Recovery between 0% and 100%
        if rec <= 0.0 or rec > 100.0:
            continue

        # Steady-state filter if requested
        if regime == "STEADY_STATE" and (prod < 100.0 or rec < 30.0):
            continue

        valid_shifts.append({
            "plant_id": r["plant_id"],
            "date": str(r["date"]),
            "shift": sh,
            "recovery": round(rec, 2),
            "production_kg": round(prod, 2),
            "available_kg": round(avail, 2)
        })

    if not valid_shifts:
        return {
            "status": "empty",
            "message": "No valid operational shift records found for the selected period.",
            "date_from": date_from,
            "date_to": date_to,
            "p10_threshold": 0.0,
            "p90_threshold": 0.0,
            "plants": []
        }

    all_recs = np.array([s["recovery"] for s in valid_shifts])
    p_bottom = float(np.percentile(all_recs, pct_val))
    p_top = float(np.percentile(all_recs, 100.0 - pct_val))

    # Aggregate plant metrics
    plant_groups = defaultdict(list)
    for s in valid_shifts:
        plant_groups[s["plant_id"]].append(s)

    plant_stats = []
    for p_id in ALL_PLANTS:
        shifts = plant_groups.get(p_id, [])
        total = len(shifts)
        if total == 0:
            plant_stats.append({
                "plant_id": p_id,
                "total_shifts": 0,
                "mean_recovery": 0.0,
                "worst_count": 0,
                "worst_pct": 0.0,
                "worst_by_shift": {"Shift 1": 0, "Shift 2": 0, "Shift 3": 0},
                "best_count": 0,
                "best_pct": 0.0,
                "best_by_shift": {"Shift 1": 0, "Shift 2": 0, "Shift 3": 0}
            })
            continue

        mean_rec = round(sum(s["recovery"] for s in shifts) / total, 2)

        worst_shifts = [s for s in shifts if s["recovery"] <= p_bottom]
        worst_count = len(worst_shifts)
        worst_pct = round((worst_count / total) * 100.0, 1)

        worst_by_shift = {"Shift 1": 0, "Shift 2": 0, "Shift 3": 0}
        for s in worst_shifts:
            worst_by_shift[s["shift"]] = worst_by_shift.get(s["shift"], 0) + 1

        best_shifts = [s for s in shifts if s["recovery"] >= p_top]
        best_count = len(best_shifts)
        best_pct = round((best_count / total) * 100.0, 1)

        best_by_shift = {"Shift 1": 0, "Shift 2": 0, "Shift 3": 0}
        for s in best_shifts:
            best_by_shift[s["shift"]] = best_by_shift.get(s["shift"], 0) + 1

        plant_stats.append({
            "plant_id": p_id,
            "total_shifts": total,
            "mean_recovery": mean_rec,
            "worst_count": worst_count,
            "worst_pct": worst_pct,
            "worst_by_shift": worst_by_shift,
            "best_count": best_count,
            "best_pct": best_pct,
            "best_by_shift": best_by_shift
        })

    # Fleet summary
    worst_plant_obj = max(plant_stats, key=lambda x: x["worst_count"]) if plant_stats else None
    best_plant_obj = max(plant_stats, key=lambda x: x["best_count"]) if plant_stats else None

    return {
        "status": "success",
        "date_from": date_from,
        "date_to": date_to,
        "regime": regime,
        "percentile_bottom": pct_val,
        "percentile_top": round(100.0 - pct_val, 1),
        "bottom_threshold": round(p_bottom, 2),
        "top_threshold": round(p_top, 2),
        "total_shifts_analyzed": len(valid_shifts),
        "summary": {
            "worst_plant": worst_plant_obj["plant_id"] if worst_plant_obj else "N/A",
            "worst_plant_count": worst_plant_obj["worst_count"] if worst_plant_obj else 0,
            "worst_plant_pct": worst_plant_obj["worst_pct"] if worst_plant_obj else 0.0,
            "best_plant": best_plant_obj["plant_id"] if best_plant_obj else "N/A",
            "best_plant_count": best_plant_obj["best_count"] if best_plant_obj else 0,
            "best_plant_pct": best_plant_obj["best_pct"] if best_plant_obj else 0.0,
            "bottom_threshold": round(p_bottom, 2),
            "top_threshold": round(p_top, 2),
            "total_worst_shifts": sum(p["worst_count"] for p in plant_stats),
            "total_best_shifts": sum(p["best_count"] for p in plant_stats)
        },
        "plants": plant_stats
    }
