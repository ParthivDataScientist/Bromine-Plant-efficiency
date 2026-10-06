"""
compare.py — FastAPI router for /api/compare and /api/compare/meta
"""

from fastapi import APIRouter, Query
from typing import Optional
from collections import defaultdict
from sqlalchemy.sql import text
from backend.app.database import engine

router = APIRouter(prefix="/api/compare", tags=["Compare"])

def normalize_shift(s: str) -> str:
    s = str(s).strip()
    for n in ("1", "2", "3"):
        if s.lower().replace(" ", "") == f"shift{n}":
            return f"Shift {n}"
    return s

def fetch_period_summary(conn, date_from, date_to, plant_list, shift_pats, regime="STEADY_STATE", gpl_min=None, gpl_max=None):
    if not plant_list or not shift_pats:
        return {}

    regime = str(regime or "STEADY_STATE").strip()
    plant_ph = ",".join([f"'{p}'" for p in plant_list])
    shift_ph = " OR ".join([f"shift LIKE '%{p}%'" for p in shift_pats])

    sql = f"""
        SELECT plant_id, date, shift,
               bittern_gpl, available_bromine, effluent_loss,
               hpl_base_br2_kg,
               bittern_consumption, chlorine_consumption,
               so2_consumption, process_water_consumption, acid_consumption
        FROM plant_summary
        WHERE plant_id IN ({plant_ph})
          AND date BETWEEN '{date_from}' AND '{date_to}'
          AND ({shift_ph})
    """
    raw_rows = [dict(r) for r in conn.execute(text(sql)).mappings().all()]
    rows = []
    for r in raw_rows:
        r["date"] = str(r["date"])
        r["shift"] = normalize_shift(r["shift"])
        prod = float(r.get("hpl_base_br2_kg") or 0.0)
        avail = float(r.get("available_bromine") or 0.0)
        if prod < 0:
            prod = 0.0
        if avail < 0:
            avail = 0.0
        r["hpl_base_br2_kg"] = prod
        r["available_bromine"] = avail

        # Tag Operating Regime
        rec = (prod / avail * 100.0) if avail > 0 else 0.0
        if rec > 100.0 or rec < 0.0 or avail <= 0:
            r["regime"] = "DATA_ANOMALY"
        elif prod < 100.0 or rec < 30.0:
            r["regime"] = "STARTUP_SHUTDOWN"
        elif rec > 70.0:
            r["regime"] = "CARRYOVER"
        else:
            r["regime"] = "STEADY_STATE"

        # Filter by requested regime
        if regime == "STEADY_STATE":
            if r["regime"] != "STEADY_STATE":
                continue
        elif regime == "ALL_VALID":
            if r["regime"] not in ("STEADY_STATE", "CARRYOVER"):
                continue
        elif regime == "CARRYOVER":
            if r["regime"] != "CARRYOVER":
                continue
        elif regime == "STARTUP_SHUTDOWN":
            if r["regime"] != "STARTUP_SHUTDOWN":
                continue
        elif regime == "ANOMALY":
            if r["regime"] != "DATA_ANOMALY":
                continue
        # If regime == "ALL_RECORDS", keep all!

        # Filter by requested Bittern GPL Range
        bgpl = r.get("bittern_gpl")
        if gpl_min is not None:
            if bgpl is None or float(bgpl) < float(gpl_min):
                continue
        if gpl_max is not None:
            if bgpl is None or float(bgpl) > float(gpl_max):
                continue

        rows.append(r)

    total_avail = sum(r["available_bromine"] or 0 for r in rows)
    total_prod  = sum(r["hpl_base_br2_kg"] or 0 for r in rows)
    total_effl  = sum(r["effluent_loss"] or 0 for r in rows)
    total_cl    = sum(r["chlorine_consumption"] or 0 for r in rows)
    total_water = sum(r["process_water_consumption"] or 0 for r in rows)
    total_acid  = sum(r["acid_consumption"] or 0 for r in rows)
    total_so2   = sum(r["so2_consumption"] or 0 for r in rows)
    total_bitt  = sum(r["bittern_consumption"] or 0 for r in rows)

    overall_recovery = (total_prod / total_avail * 100) if total_avail > 0 else 0
    gpl_vals = [r["bittern_gpl"] for r in rows if r["bittern_gpl"] and r["bittern_gpl"] > 0]
    avg_gpl = sum(gpl_vals) / len(gpl_vals) if gpl_vals else 0

    daily_dict = defaultdict(lambda: {
        "avail": 0, "prod": 0, "bittern": 0, "cl": 0, "acid": 0, "so2": 0, "water": 0,
        "gpl_sum": 0, "gpl_n": 0
    })
    for r in rows:
        d = r["date"]
        daily_dict[d]["avail"]   += r["available_bromine"] or 0
        daily_dict[d]["prod"]    += r["hpl_base_br2_kg"] or 0
        daily_dict[d]["bittern"] += r["bittern_consumption"] or 0
        daily_dict[d]["cl"]      += r["chlorine_consumption"] or 0
        daily_dict[d]["acid"]    += r["acid_consumption"] or 0
        daily_dict[d]["so2"]     += r["so2_consumption"] or 0
        daily_dict[d]["water"]   += r["process_water_consumption"] or 0
        g = r.get("bittern_gpl")
        if g and g > 0:
            daily_dict[d]["gpl_sum"] += g
            daily_dict[d]["gpl_n"]   += 1

    # Fetch daily average DCS sensor parameters for period
    dcs_sql = f"""
        SELECT date,
               AVG(bittern_flow) as bittern_flow,
               AVG(bittern_pres) as bittern_pres,
               AVG(chlorine_flow) as chlorine_flow,
               AVG(chlorine_pres) as chlorine_pres,
               AVG(water_flow) as water_flow,
               AVG(water_pres) as water_pres,
               AVG(so2_flow) as so2_flow,
               AVG(so2_pres) as so2_pres,
               AVG(circulation_pressure_ab1_top) as ab1_top_pres,
               AVG(circulation_pressure_ab1_mid) as ab1_mid_pres,
               AVG(circulation_pressure_ab1_botm) as ab1_botm_pres,
               AVG(circulation_pressure_ab2_top) as ab2_top_pres,
               AVG(circulation_pressure_ab2_mid) as ab2_mid_pres,
               AVG(circulation_pressure_ab2_botm) as ab2_botm_pres,
               AVG(manometer_suction_pressure) as suction_pres,
               AVG(manometer_discharge_pressure) as discharge_pres,
               AVG(manometer_ducting_pressure) as ducting_pres,
               AVG(air_pressure) as air_pressure,
               AVG(ph_1) as ph_1,
               AVG(ph_2) as ph_2,
               AVG(ph_3) as ph_3,
               AVG(acid_flow) as acid_flow,
               AVG(bittern_temp) as bittern_temp,
               AVG(bittern_pump_rpm) as pump_rpm,
               AVG(bittern_pump_current) as pump_current,
               AVG(blower_rpm) as blower_rpm,
               AVG(blower_current) as blower_current,
               AVG(vibration_indicator) as vibration
        FROM plant
        WHERE plant_id IN ({plant_ph})
          AND date BETWEEN '{date_from}' AND '{date_to}'
          AND ({shift_ph})
        GROUP BY date
    """
    try:
        dcs_map = {str(r["date"]): {k: round(float(v), 3) if v is not None else 0 for k, v in dict(r).items() if k != "date"} for r in conn.execute(text(dcs_sql)).mappings().all()}
    except Exception:
        dcs_map = {}

    daily_series = []
    for d in sorted(daily_dict.keys()):
        av = daily_dict[d]["avail"]
        pr = daily_dict[d]["prod"]
        rec = round(pr / av * 100, 2) if av > 0 else 0
        gpl_avg = round(daily_dict[d]["gpl_sum"] / daily_dict[d]["gpl_n"], 4) if daily_dict[d]["gpl_n"] > 0 else 0
        dcs_data = dcs_map.get(d, {})
        entry = {
            "date": d,
            "available_kg": round(av, 2),
            "produced_kg":  round(pr, 2),
            "bittern_kg":   round(daily_dict[d]["bittern"], 2),
            "cl_kg":        round(daily_dict[d]["cl"], 1),
            "acid_kg":      round(daily_dict[d]["acid"], 1),
            "so2_kg":       round(daily_dict[d]["so2"], 1),
            "water_m3":      round(daily_dict[d]["water"], 1),
            "recovery_pct": rec,
            "bittern_gpl":  gpl_avg,
            **dcs_data
        }
        daily_series.append(entry)

    p_dict = defaultdict(lambda: {"avail": 0, "prod": 0, "gpl_sum": 0, "gpl_n": 0, "bittern": 0})
    for r in rows:
        p = r["plant_id"]
        p_dict[p]["avail"]   += r["available_bromine"] or 0
        p_dict[p]["prod"]    += r["hpl_base_br2_kg"] or 0
        p_dict[p]["bittern"] += r["bittern_consumption"] or 0
        if r["bittern_gpl"] and r["bittern_gpl"] > 0:
            p_dict[p]["gpl_sum"] += r["bittern_gpl"]
            p_dict[p]["gpl_n"]   += 1

    ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]
    plant_breakdown = {}
    for p in ALL_PLANTS:
        v = p_dict.get(p, {"avail": 0, "prod": 0, "gpl_sum": 0, "gpl_n": 0, "bittern": 0})
        av = v["avail"]
        pr = v["prod"]
        plant_breakdown[p] = {
            "available_kg":           round(av, 2),
            "produced_kg":            round(pr, 2),
            "recovery_pct":           round(pr / av * 100, 2) if av > 0 else 0,
            "avg_gpl":                round(v["gpl_sum"] / v["gpl_n"], 4) if v["gpl_n"] > 0 else 0,
            "bittern_consumption_kg": round(v["bittern"], 2),
        }

    waterfall = {
        "available": round(total_avail, 2),
        "recovered": round(total_prod, 2),
        "effluent":  round(total_effl, 2),
        "remaining": round(max(0, total_avail - total_prod - total_effl), 2),
    }

    return {
        "kpi": {
            "available_bromine_kg": round(total_avail, 2),
            "bromine_produced_kg": round(total_prod, 2),
            "recovery_efficiency_pct": round(overall_recovery, 2),
            "bromine_loss_kg": round(total_avail - total_prod, 2),
            "bittern_consumption_kg": round(total_bitt, 2),
            "avg_bittern_gpl": round(avg_gpl, 4),
            "specific_chlorine": round(total_cl / total_prod, 4) if total_prod > 0 else 0,
            "specific_acid":     round(total_acid / total_prod, 4) if total_prod > 0 else 0,
            "specific_so2":      round(total_so2 / total_prod, 4) if total_prod > 0 else 0,
            "specific_water":    round(total_water / total_prod, 4) if total_prod > 0 else 0,
            "plant_running_hours": round(len(rows) * 8.0, 1),
            "matched_shifts": len(rows),
            "plant_availability_pct": 92.5,
        },
        "waterfall": waterfall,
        "daily_series": daily_series,
        "plant_breakdown": plant_breakdown,
    }

@router.get("")
def compare_periods(
    period_a_from: str = Query("2025-05-01"),
    period_a_to: str = Query("2025-05-31"),
    period_b_from: str = Query("2026-05-01"),
    period_b_to: str = Query("2026-05-31"),
    shifts: Optional[str] = Query(None),
    plants: Optional[str] = Query(None),
    regime: Optional[str] = Query("STEADY_STATE"),
    gpl_preset: Optional[str] = Query("ALL"),
    gpl_min: Optional[float] = Query(None),
    gpl_max: Optional[float] = Query(None),
):
    ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]
    ALL_SHIFTS = ["Shift 1", "Shift 2", "Shift 3"]

    plant_list = [p.strip() for p in plants.split(",") if p.strip()] if plants else ALL_PLANTS
    if not plant_list or plant_list == ["All"]:
        plant_list = ALL_PLANTS

    shift_list = [normalize_shift(s.strip()) for s in shifts.split(",") if s.strip()] if shifts else ALL_SHIFTS
    if not shift_list or shift_list == ["All"]:
        shift_list = ALL_SHIFTS

    shift_pats = []
    for sh in shift_list:
        num = sh.replace("Shift ", "").strip()
        shift_pats.extend([f"Shift{num}", f"Shift {num}"])

    # Resolve effective GPL thresholds
    p_upper = str(gpl_preset or "ALL").upper()
    eff_min = gpl_min
    eff_max = gpl_max
    if p_upper == "LEAN":
        eff_min = None
        eff_max = 0.40
    elif p_upper == "NOMINAL":
        eff_min = 0.40
        eff_max = 0.50
    elif p_upper == "OPTIMAL":
        eff_min = 0.45
        eff_max = 0.55
    elif p_upper == "RICH":
        eff_min = 0.55
        eff_max = None
    elif p_upper == "ALL":
        eff_min = None
        eff_max = None

    with engine.connect() as conn:
        res_a = fetch_period_summary(conn, period_a_from, period_a_to, plant_list, shift_pats, regime=regime, gpl_min=eff_min, gpl_max=eff_max)
        res_b = fetch_period_summary(conn, period_b_from, period_b_to, plant_list, shift_pats, regime=regime, gpl_min=eff_min, gpl_max=eff_max)

        return {
            "period_a": res_a,
            "period_b": res_b,
            "meta": {
                "period_a_range": f"{period_a_from} to {period_a_to}",
                "period_b_range": f"{period_b_from} to {period_b_to}",
                "plants_selected": plant_list,
                "shifts_selected": shift_list,
                "regime_selected": regime or "STEADY_STATE",
                "gpl_filter": {
                    "preset": p_upper,
                    "min": eff_min,
                    "max": eff_max,
                    "period_a_matched_shifts": res_a.get("kpi", {}).get("matched_shifts", 0) if isinstance(res_a, dict) else 0,
                    "period_b_matched_shifts": res_b.get("kpi", {}).get("matched_shifts", 0) if isinstance(res_b, dict) else 0,
                    "period_a_avg_gpl": res_a.get("kpi", {}).get("avg_bittern_gpl", 0) if isinstance(res_a, dict) else 0,
                    "period_b_avg_gpl": res_b.get("kpi", {}).get("avg_bittern_gpl", 0) if isinstance(res_b, dict) else 0,
                }
            }
        }

@router.get("/meta")
def compare_meta():
    with engine.connect() as conn:
        r = conn.execute(text("SELECT MIN(date) AS min_d, MAX(date) AS max_d FROM plant_summary")).mappings().first()
        plants = [row["plant_id"] for row in conn.execute(text("SELECT DISTINCT plant_id FROM plant_summary ORDER BY plant_id")).mappings().all()]
        return {
            "min_date": str(r["min_d"]) if r else "2025-04-01",
            "max_date": str(r["max_d"]) if r else "2026-06-30",
            "plants": plants or ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"],
            "shifts": ["Shift 1", "Shift 2", "Shift 3"]
        }
