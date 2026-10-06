"""
diagnostics.py — Live Database-Backed Chemical Process Diagnostic Engine
========================================================================
Implements real-database analytics for the 8 Stripping Plants (S-3 to S-10):
 - Domain 1: Reaction Stoichiometry & Oxidation Deficits (Cl2 vs Bittern GPL & pH)
 - Domain 2: Stripping Tower Hydraulics & Flooding (Manometer ΔP & Blower Surge)
 - Domain 3: Absorber Column SO2 Chemistry & Vent Loss Prevention
 - Domain 4: Rotating Machinery Health & Pre-Trip Indicators (Vibration & Currents)
 - Fleet Health Scoring & Individual Plant Health Matrix (S-3 through S-10)
 - ML Prescriptive Setpoint Optimization (Predicted Recovery Improvement & Yield Gain)
 - AI Senior Process Engineer Guidance: WHAT TO DO (DOs) vs WHAT NOT TO DO (DON'Ts)
 - Incident Telemetry Time-Series Drilldown (15-min DCS resolution)
"""

from fastapi import APIRouter, Query
from typing import Optional, List, Dict, Any
from backend.app.database import engine
from sqlalchemy.sql import text
import numpy as np
import pandas as pd
from backend.app.routers.rca import clean_plant_summary_row, classify_cohorts, RCA_THRESHOLDS

router = APIRouter(prefix="/api/diagnostics", tags=["Diagnostics"])

ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]


from backend.app.services.diagnostics.incident_builder import (
    normalize_shift,
    safe_deviation_pct,
    build_concise_worst_batch,
    build_concise_best_batch,
)


@router.get("")
def get_diagnostics(
    plant: Optional[str] = Query("All"),
    date_from: Optional[str] = Query("2026-06-01"),
    date_to: Optional[str] = Query("2026-07-31"),
    regime: Optional[str] = Query("STEADY_STATE")
):
    """
    Evaluates real DCS sensor logs and shift mass balances to detect chemical
    and mechanical process anomalies across the 4 Process Engineering Domains.
    """
    regime = str(regime or "STEADY_STATE").strip()
    is_single_plant = bool(plant and plant != "All")
    target_plants = [plant.strip()] if is_single_plant else ALL_PLANTS

    d_from = str(date_from or "2026-06-01").strip()
    d_to = str(date_to or "2026-07-31").strip()
    if d_from > d_to:
        d_from, d_to = d_to, d_from

    with engine.connect() as conn:
        all_plants_ph = ", ".join([f"'{p}'" for p in ALL_PLANTS])
        target_ph = ", ".join([f"'{p}'" for p in target_plants])

        # 1. Query real shift summaries from plant_summary for all plants (to build health matrix)
        summary_sql = f"""
            SELECT 
                ps.plant_id, ps.date, ps.shift,
                ps.bittern_consumption, ps.bittern_gpl, ps.available_bromine,
                ps.chlorine_consumption, ps.acid_consumption, ps.so2_consumption,
                ps.process_water_consumption, ps.hpl_base_br2_kg, ps.effluent_loss
            FROM plant_summary ps
            WHERE ps.date BETWEEN '{d_from}' AND '{d_to}'
              AND ps.plant_id IN ({all_plants_ph})
            ORDER BY ps.date DESC, ps.shift DESC
        """
        summary_rows = [dict(r) for r in conn.execute(text(summary_sql)).mappings().all()]

        # 2. Query aggregated DCS 15-minute sensor parameters per shift from plant table
        dcs_sql = f"""
            SELECT 
                plant_id, date, shift,
                AVG(bittern_flow) as avg_bittern_flow,
                AVG(chlorine_flow) as avg_chlorine_flow,
                AVG(ph_1) as avg_ph1,
                AVG(ph_2) as avg_ph2,
                AVG(so2_flow) as avg_so2_flow,
                AVG(manometer_suction_pressure) as avg_suction,
                AVG(manometer_discharge_pressure) as avg_discharge,
                AVG(manometer_discharge_pressure - manometer_suction_pressure) as avg_delta_p,
                AVG(blower_rpm) as avg_blower_rpm,
                AVG(blower_current) as avg_blower_current,
                AVG(bittern_pump_rpm) as avg_pump_rpm,
                AVG(bittern_pump_current) as avg_pump_current,
                MAX(vibration_indicator) as max_vibration,
                AVG(vibration_indicator) as avg_vibration,
                AVG(circulation_pressure_ab1_top) as avg_ab1_top_pres,
                AVG(circulation_pressure_ab2_top) as avg_ab2_top_pres
            FROM plant
            WHERE date BETWEEN '{d_from}' AND '{d_to}'
              AND plant_id IN ({all_plants_ph})
            GROUP BY plant_id, date, shift
        """
        dcs_map = {}
        for r in conn.execute(text(dcs_sql)).mappings().all():
            norm_s = normalize_shift(r["shift"])
            key = (str(r["plant_id"]), str(r["date"]), norm_s)
            dcs_map[key] = dict(r)

        # 3. Clean rows with clean_plant_summary_row (Phase 1 & Phase 3.4 rules) and merge DCS continuous averages
        valid_records = []
        plant_all_records = {p: [] for p in ALL_PLANTS}
        plant_stats = {
            p: {
                "total_shifts": 0,
                "br2_produced": 0.0,
                "br2_avail": 0.0,
            } for p in ALL_PLANTS
        }

        for r in summary_rows:
            r["date"] = str(r["date"])
            r["shift"] = normalize_shift(r["shift"])
            r = clean_plant_summary_row(r)

            p_id = str(r["plant_id"]).strip()
            dcs = dcs_map.get((p_id, r["date"], r["shift"]), {})
            merged = {**r, **dcs}

            if p_id in plant_stats:
                plant_stats[p_id]["total_shifts"] += 1
                plant_stats[p_id]["br2_produced"] += float(r.get("hpl_base_br2_kg") or 0.0)
                plant_stats[p_id]["br2_avail"] += float(r.get("available_bromine") or 0.0)
                plant_all_records[p_id].append(merged)

            if regime == "ALL_RECORDS" or r.get("regime") == regime or (regime == "ALL_VALID" and r.get("regime") in ["STEADY_STATE", "CARRYOVER"]):
                valid_records.append(merged)

        # 4. Compute Statistical Operating Cohorts & Baselines per Plant (EXACT RCA Page Logic)
        nominal_rec_map = {}
        plant_benchmarks = {}

        for p in ALL_PLANTS:
            p_recs = plant_all_records.get(p, [])
            p_steady = [r for r in p_recs if r.get("regime") == "STEADY_STATE"]
            if not p_steady:
                p_steady = [r for r in p_recs if r.get("recovery_pct", 0) > 0]

            p_cohorts = classify_cohorts(p_steady) if p_steady else {}
            base_cohort = p_cohorts.get("baseline_cohort", [])
            worst_cohort = p_cohorts.get("worst_cohort", [])
            best_cohort = p_cohorts.get("best_cohort", [])

            # Exact RCA baseline benchmark = mean of 40th–60th percentile baseline cohort
            if base_cohort:
                p_base_rec = round(float(np.mean([r["recovery_pct"] for r in base_cohort])), 1)
            elif p_cohorts.get("mean_recovery"):
                p_base_rec = round(float(p_cohorts["mean_recovery"]), 1)
            else:
                p_base_rec = 52.5

            p_worst_cutoff = round(float(p_cohorts.get("p_worst", 48.0)), 1)
            p_best_cutoff = round(float(p_cohorts.get("p_best", 65.0)), 1)

            # Extract cohort-specific steady-state parameter averages for this specific plant
            def cohort_param_avg(cohort_list, key, fallback):
                vals = [float(r[key]) for r in cohort_list if r.get(key) is not None and not pd.isna(r[key]) and float(r[key]) > 0]
                return round(float(np.mean(vals)), 2) if vals else fallback

            ref_cohort = base_cohort if len(base_cohort) >= 3 else (p_steady if p_steady else p_recs)
            cl_mean = cohort_param_avg(ref_cohort, "avg_chlorine_flow", 128.0)
            ph1_mean = cohort_param_avg(ref_cohort, "avg_ph1", 2.10)
            b_mean = cohort_param_avg(ref_cohort, "avg_bittern_flow", 380.0)
            gpl_mean = cohort_param_avg(ref_cohort, "bittern_gpl", 0.520)
            dp_mean = cohort_param_avg(ref_cohort, "avg_delta_p", 115.0)
            so2_mean = cohort_param_avg(ref_cohort, "avg_so2_flow", 55.0)
            vib_mean = cohort_param_avg(ref_cohort, "avg_vibration", 1.85)
            curr_mean = cohort_param_avg(ref_cohort, "avg_blower_current", 56.0)
            rpm_mean = cohort_param_avg(ref_cohort, "avg_blower_rpm", 1420.0)

            best_cl = cohort_param_avg(best_cohort, "avg_chlorine_flow", cl_mean)
            best_ph1 = cohort_param_avg(best_cohort, "avg_ph1", ph1_mean)
            best_b = cohort_param_avg(best_cohort, "avg_bittern_flow", b_mean)
            best_gpl = cohort_param_avg(best_cohort, "bittern_gpl", gpl_mean)
            best_dp = cohort_param_avg(best_cohort, "avg_delta_p", dp_mean)
            best_so2 = cohort_param_avg(best_cohort, "avg_so2_flow", so2_mean)
            best_rec = round(float(np.mean([r["recovery_pct"] for r in best_cohort])), 1) if best_cohort else p_best_cutoff

            nominal_rec_map[p] = p_base_rec
            plant_benchmarks[p] = {
                "nominal_recovery": p_base_rec,
                "baseline_recovery": p_base_rec,
                "p_worst": p_worst_cutoff,
                "p_best": p_best_cutoff,
                "best_recovery": best_rec,
                "worst_count": len(worst_cohort),
                "baseline_count": len(base_cohort),
                "best_count": len(best_cohort),
                "total_count": len(p_steady),
                "cl_flow": cl_mean,
                "best_cl_flow": best_cl,
                "ph1": ph1_mean,
                "best_ph1": best_ph1,
                "b_flow": b_mean,
                "best_b_flow": best_b,
                "gpl": gpl_mean,
                "best_gpl": best_gpl,
                "delta_p": dp_mean,
                "best_delta_p": best_dp,
                "so2_flow": so2_mean,
                "best_so2_flow": best_so2,
                "vibration": vib_mean,
                "blower_curr": curr_mean,
                "blower_rpm": rpm_mean
            }

        # 5. Cohort Clausing: Clause Worst Batches (Bottom P10) and Best Batches (Top P90)
        worst_batches = []
        best_batches = []
        plant_incident_counts = {p: {"critical": 0, "warning": 0, "advisory": 0} for p in ALL_PLANTS}
        plant_loss_totals = {p: 0.0 for p in ALL_PLANTS}

        for rec in valid_records:
            p_id = str(rec["plant_id"]).strip()
            avail_kg = float(rec.get("available_bromine") or 0.0)
            prod_kg = float(rec.get("hpl_base_br2_kg") or 0.0)
            rec_pct = float(rec.get("recovery_pct") or 0.0)
            gpl = float(rec.get("bittern_gpl") or 0.0)
            b_flow = float(rec.get("avg_bittern_flow") or 0.0)
            delta_p = float(rec.get("avg_delta_p") or 0.0)
            vibration = float(rec.get("max_vibration") or 0.0)

            p_bm = plant_benchmarks.get(p_id, {})
            nom_rec = p_bm.get("baseline_recovery", 52.5)
            p_worst = p_bm.get("p_worst", 48.0)
            p_best = p_bm.get("p_best", 65.0)

            rec_drop = max(0.0, nom_rec - rec_pct)
            theoretical_cl_demand = (b_flow * gpl * 0.444) if (b_flow > 0 and gpl > 0) else 0.0
            theoretical_so2_demand = round(max(40.0, prod_kg * 0.401), 1)

            # Worst Batch Criteria: strictly bottom percentile P10
            is_worst = (rec_pct <= p_worst and rec_pct > 0)
            # Best Batch Criteria: strictly top percentile P90
            is_best = (rec_pct >= p_best and rec_pct > 0)

            if is_worst:
                wb = build_concise_worst_batch(rec, p_bm, theoretical_cl_demand, theoretical_so2_demand)
                worst_batches.append(wb)
                plant_incident_counts[p_id][wb["severity"]] += 1
                plant_loss_totals[p_id] += wb["bromine_loss_kg"]

            if is_best:
                bb = build_concise_best_batch(rec, p_bm, theoretical_cl_demand, theoretical_so2_demand)
                best_batches.append(bb)

        # Filter by plant if single plant is requested
        if is_single_plant:
            filtered_worst = [b for b in worst_batches if b["plant_id"] in target_plants]
            filtered_best = [b for b in best_batches if b["plant_id"] in target_plants]
            filtered_records = [r for r in valid_records if str(r["plant_id"]) in target_plants]
        else:
            filtered_worst = worst_batches
            filtered_best = best_batches
            filtered_records = valid_records

        # Sort worst: critical first, then highest bromine loss
        filtered_worst.sort(key=lambda x: (0 if x["severity"] == "critical" else 1, -x["bromine_loss_kg"]))
        # Sort best: highest recovery % first, then highest production kg
        filtered_best.sort(key=lambda x: (-x["recovery_pct"], -x["production_kg"]))

        # 6. Build Plant Health Matrix grounded in actual database recovery % and incidents
        plant_matrix = []
        for p in ALL_PLANTS:
            st = plant_stats[p]
            crit = plant_incident_counts[p]["critical"]
            warn = plant_incident_counts[p]["warning"]
            actual_rec = round(st["br2_produced"] / st["br2_avail"] * 100.0, 1) if st["br2_avail"] > 0 else 0.0

            p_incs = [i for i in worst_batches if i["plant_id"] == p]
            prim_vuln = p_incs[0]["title"] if p_incs else "Nominal Steady Operation"
            loss_mt = round(plant_loss_totals[p] / 1000.0, 2)

            status_label = "Optimal" if crit == 0 and warn <= 1 else ("Moderate Alert" if crit == 0 else "Critical Alert")
            bm = plant_benchmarks.get(p, {})

            plant_matrix.append({
                "plant_id": p,
                "recovery_pct": actual_rec,
                "nominal_recovery_pct": bm.get("baseline_recovery", 52.5),
                "baseline_recovery_pct": bm.get("baseline_recovery", 52.5),
                "worst_threshold_pct": bm.get("p_worst", 48.0),
                "best_threshold_pct": bm.get("p_best", 65.0),
                "status": status_label,
                "critical_count": crit,
                "warning_count": warn,
                "total_incidents": crit + warn,
                "bromine_loss_mt": loss_mt,
                "primary_vulnerability": prim_vuln,
                "total_shifts_analyzed": st["total_shifts"],
                "worst_shifts_count": bm.get("worst_count", 0),
                "baseline_shifts_count": bm.get("baseline_count", 0),
                "best_shifts_count": bm.get("best_count", 0)
            })

        # Summary KPIs for the selected scope
        total_bromine_loss_kg = sum(b["bromine_loss_kg"] for b in filtered_worst)
        total_critical = sum(1 for b in filtered_worst if b["severity"] == "critical")
        total_warning = sum(1 for b in filtered_worst if b["severity"] == "warning")

        tot_prod = sum(plant_stats[p]["br2_produced"] for p in target_plants)
        tot_avail = sum(plant_stats[p]["br2_avail"] for p in target_plants)
        scope_rec_pct = round(tot_prod / tot_avail * 100.0, 1) if tot_avail > 0 else 0.0

        p_scope_bm = plant_benchmarks.get(target_plants[0], {}) if is_single_plant else {}

        return {
            "status": "success",
            "regime": regime,
            "filter_context": {
                "date_from": date_from,
                "date_to": date_to,
                "plant": plant,
                "total_records_analyzed": len(filtered_records)
            },
            "fleet_summary": {
                "scope_title": f"Plant {plant} Diagnostic Scope" if is_single_plant else "Stripping Fleet Overview (8 Plants)",
                "average_recovery_pct": scope_rec_pct,
                "total_incidents_detected": len(filtered_worst),
                "worst_batches_count": len(filtered_worst),
                "best_batches_count": len(filtered_best),
                "critical_incidents": total_critical,
                "warning_incidents": total_warning,
                "total_bromine_loss_mt": round(total_bromine_loss_kg / 1000.0, 2),
                "plants_monitored_count": len(target_plants)
            },
            "cohort_summary": {
                "total_shifts_analyzed": len(filtered_records),
                "worst_count": len(filtered_worst),
                "best_count": len(filtered_best),
                "worst_cutoff": p_scope_bm.get("p_worst", 48.0),
                "best_cutoff": p_scope_bm.get("p_best", 65.0),
                "baseline_mean_recovery": p_scope_bm.get("baseline_recovery", 52.5)
            },
            "plant_health_matrix": plant_matrix,
            "incidents": filtered_worst[:200],
            "worst_batches": filtered_worst[:200],
            "best_batches": filtered_best[:200]
        }


@router.get("/incident-telemetry")
def get_incident_telemetry(
    plant_id: str = Query(..., description="Target plant ID (e.g. S-5)"),
    date: str = Query(..., description="Date of incident (YYYY-MM-DD)"),
    shift: Optional[str] = Query(None, description="Shift name (Shift 1, Shift 2, or Shift 3)")
):
    """
    Returns the real 15-minute continuous DCS sensor stream for the specific
    incident date and shift to render the Investigation Workbench micro-trend.
    """
    with engine.connect() as conn:
        shift_clause = ""
        if shift and shift != "All":
            norm_s = normalize_shift(shift)
            shift_clause = f"AND (shift = '{norm_s}' OR shift = '{norm_s.replace('Shift ', '')}')"

        query = f"""
            SELECT 
                time, shift,
                bittern_flow, chlorine_flow, ph_1, ph_2, so2_flow,
                manometer_discharge_pressure - manometer_suction_pressure as delta_p,
                blower_rpm, blower_current, vibration_indicator
            FROM plant
            WHERE plant_id = '{plant_id}'
              AND date = '{date}'
              {shift_clause}
            ORDER BY time ASC
        """
        rows = conn.execute(text(query)).mappings().all()

        points = []
        for r in rows:
            t_str = str(r["time"])
            time_hm = t_str[:5] if len(t_str) >= 5 else t_str
            points.append({
                "time": time_hm,
                "shift": normalize_shift(r["shift"]),
                "bittern_flow": round(float(r["bittern_flow"] or 0.0), 1),
                "chlorine_flow": round(float(r["chlorine_flow"] or 0.0), 1),
                "ph_1": round(float(r["ph_1"] or 0.0), 2),
                "ph_2": round(float(r["ph_2"] or 0.0), 2),
                "so2_flow": round(float(r["so2_flow"] or 0.0), 1),
                "delta_p": round(float(r["delta_p"] or 0.0), 1),
                "blower_current": round(float(r["blower_current"] or 0.0), 1),
                "vibration": round(float(r["vibration_indicator"] or 0.0), 2)
            })

        return {
            "status": "success",
            "plant_id": plant_id,
            "date": date,
            "shift": shift or "All",
            "interval_minutes": 15,
            "points_count": len(points),
            "points": points
        }
