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

def fetch_period_summary(conn, date_from, date_to, plant_list, shift_pats):
    if not plant_list or not shift_pats:
        return {}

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

        # Filter out excess bromine anomalies (produced > available or available <= 0)
        if prod > avail or avail <= 0:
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

    daily_series = []
    for d in sorted(daily_dict.keys()):
        av = daily_dict[d]["avail"]
        pr = daily_dict[d]["prod"]
        rec = round(pr / av * 100, 2) if av > 0 else 0
        gpl_avg = round(daily_dict[d]["gpl_sum"] / daily_dict[d]["gpl_n"], 4) if daily_dict[d]["gpl_n"] > 0 else 0
        daily_series.append({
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
        })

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
    plants: Optional[str] = Query(None)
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

    with engine.connect() as conn:
        res_a = fetch_period_summary(conn, period_a_from, period_a_to, plant_list, shift_pats)
        res_b = fetch_period_summary(conn, period_b_from, period_b_to, plant_list, shift_pats)

        return {
            "period_a": res_a,
            "period_b": res_b,
            "meta": {
                "period_a_range": f"{period_a_from} to {period_a_to}",
                "period_b_range": f"{period_b_from} to {period_b_to}",
                "plants_selected": plant_list,
                "shifts_selected": shift_list,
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
