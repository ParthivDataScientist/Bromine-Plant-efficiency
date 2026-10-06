"""
backend.app.services.rca.data_service — MySQL data access layer for Root Cause Analysis.
Responsible for fetching, normalizing, and joining plant_summary with sensor time-series averages.
"""

from typing import Optional, List, Dict, Any, Tuple
import pandas as pd
from sqlalchemy.sql import text
from backend.app.services.rca.constants import ALL_PLANTS, ALL_SHIFTS

def normalize_shift(s: Any) -> str:
    """Standardizes shift strings into 'Shift 1', 'Shift 2', or 'Shift 3'."""
    s_str = str(s or "").strip()
    for n in ("1", "2", "3"):
        if s_str.lower().replace(" ", "") in (f"shift{n}", n):
            return f"Shift {n}"
    return s_str or "Shift 1"

def clean_plant_summary_row(r: dict) -> dict:
    """Applies consistency rules, tagging operating regimes and converting mass quantities to Metric Tonnes (MT)."""
    prod = float(r.get("hpl_base_br2_kg") or 0.0)
    if prod < 0:
        prod = 0.0
    r["hpl_base_br2_kg"] = prod

    av = float(r.get("available_bromine") or 0.0)
    if av < 0:
        av = 0.0
    r["available_bromine"] = av

    bittern_feed = float(r.get("bittern_consumption") or 0.0)
    cl_c = float(r.get("chlorine_consumption") or 0.0)

    # Check anomaly conditions
    is_excess = (prod > av) or (av <= 0 and prod > 0)
    is_extreme_spike = (prod > 4000.0) or (cl_c > 10000.0) or (bittern_feed > 25000.0)
    r["is_excess_anomaly"] = is_excess or is_extreme_spike

    rec = round((prod / av * 100.0), 2) if av > 0 else 0.0
    r["recovery_pct"] = rec
    r["loss_kg"] = max(0.0, av - prod) if not is_excess else 0.0

    # Tag Operating Regime
    if is_extreme_spike or (prod > av and av > 0) or prod < 0:
        r["regime"] = "DATA_ANOMALY"
    elif prod < 50.0 and bittern_feed < 500.0:
        r["regime"] = "STARTUP_SHUTDOWN"
    elif rec > 70.0:
        r["regime"] = "CARRYOVER"
    else:
        r["regime"] = "STEADY_STATE"

    # MT conversions
    r["available_bromine_mt"] = round(av / 1000.0, 3)
    r["bromine_produced_mt"] = round(prod / 1000.0, 3)
    r["loss_mt"] = round(r["loss_kg"] / 1000.0, 3)
    r["effluent_loss_mt"] = round(float(r.get("effluent_loss") or 0.0) / 1000.0, 3)
    r["bittern_consumption_mt"] = round(bittern_feed / 1000.0, 3)
    r["chlorine_consumption_mt"] = round(cl_c / 1000.0, 3)
    r["acid_consumption_mt"] = round(float(r.get("acid_consumption") or 0.0) / 1000.0, 3)
    r["so2_consumption_mt"] = round(float(r.get("so2_consumption") or 0.0) / 1000.0, 3)
    r["sulphur_consumption_mt"] = round(float(r.get("sulphur_consumption") or 0.0) / 1000.0, 3)
    r["process_water_consumption"] = round(float(r.get("process_water_consumption") or 0.0), 2)
    r["so2_water_consumption"] = round(float(r.get("so2_water_consumption") or 0.0), 2)
    r["hpl_outlet_consumption"] = round(float(r.get("hpl_outlet_consumption") or 0.0), 2)

    # Specific consumptions per MT Bromine (sanitized to realistic chemical envelopes)
    mt_prod = prod / 1000.0
    if mt_prod >= 0.05:
        ac_c = float(r.get("acid_consumption") or 0.0)
        so2_c = float(r.get("so2_consumption") or 0.0)
        sul_c = float(r.get("sulphur_consumption") or 0.0)

        sc_cl = cl_c / mt_prod
        sc_ac = ac_c / mt_prod
        sc_so2 = so2_c / mt_prod
        sc_sul = sul_c / mt_prod

        r["specific_chlorine"] = round(sc_cl, 2) if (0 < sc_cl <= 4000.0) else None
        r["specific_acid"] = round(sc_ac, 2) if (0 < sc_ac <= 4000.0) else None
        r["specific_so2"] = round(sc_so2, 2) if (0 < sc_so2 <= 1000.0) else None
        r["specific_sulphur"] = round(sc_sul, 2) if (0 < sc_sul <= 1000.0) else None
    else:
        r["specific_chlorine"] = None
        r["specific_acid"] = None
        r["specific_so2"] = None
        r["specific_sulphur"] = None
    return r

def fetch_sensor_averages_for_shifts(conn, plant_list: List[str], date_from: str, date_to: str, shift_pats: List[str]) -> Dict[Tuple[str, str, str], Dict[str, Any]]:
    """Fetches and aggregates shift-level averages from high-frequency plant table."""
    if not plant_list or not shift_pats:
        return {}
    plant_ph = ",".join([f"'{p}'" for p in plant_list])
    shift_ph = ",".join([f"'{s}'" for s in shift_pats])
    sql = f"""
        SELECT plant_id, date, shift,
               COUNT(*) as total_mins,
               SUM(CASE WHEN COALESCE(bittern_flow, 0) > 0 AND COALESCE(chlorine_flow, 0) > 0 THEN 1 ELSE 0 END) as running_mins,
               AVG(bittern_flow) as bittern_flow,
               AVG(bittern_pres) as bittern_pres,
               AVG(chlorine_flow) as chlorine_flow,
               AVG(chlorine_pres) as chlorine_pres,
               AVG(water_flow) as water_flow,
               AVG(water_pres) as water_pres,
               AVG(so2_flow) as so2_flow,
               AVG(so2_pres) as so2_pres,
               AVG(acid_flow) as acid_flow,
               AVG(air_pressure) as air_pressure,
               AVG(ph_1) as ph_1,
               AVG(ph_2) as ph_2,
               AVG(ph_3) as ph_3,
               AVG(bittern_temp) as bittern_temp,
               AVG(circulation_pressure_ab1_top) as ab1_top_pres,
               AVG(circulation_pressure_ab1_mid) as ab1_mid_pres,
               AVG(circulation_pressure_ab1_botm) as ab1_botm_pres,
               AVG(circulation_pressure_ab2_top) as ab2_top_pres,
               AVG(circulation_pressure_ab2_mid) as ab2_mid_pres,
               AVG(circulation_pressure_ab2_botm) as ab2_botm_pres,
               AVG(manometer_suction_pressure) as suction_pres,
               AVG(manometer_discharge_pressure) as discharge_pres,
               AVG(manometer_ducting_pressure) as ducting_pres,
               AVG(blower_rpm) as blower_rpm,
               AVG(blower_current) as blower_current,
               AVG(bittern_pump_rpm) as pump_rpm,
               AVG(bittern_pump_current) as pump_current,
               AVG(vibration_indicator) as vibration
        FROM plant
        WHERE plant_id IN ({plant_ph})
          AND date BETWEEN '{date_from}' AND '{date_to}'
          AND shift IN ({shift_ph})
        GROUP BY plant_id, date, shift
    """
    rows = conn.execute(text(sql)).mappings().all()
    result = {}
    for r in rows:
        norm_sh = normalize_shift(r["shift"])
        key = (str(r["plant_id"]), str(r["date"]), norm_sh)
        result[key] = dict(r)
    return result

def query_dataset(conn, date_from: str, date_to: str, plants: Optional[str], shifts: Optional[str], regime: Optional[str] = "STEADY_STATE", gpl: Optional[str] = None):
    """Loads and joins plant_summary and sensor averages for the requested filters and operating regime."""
    if not isinstance(date_from, str) or not date_from:
        date_from = "2025-04-01"
    if not isinstance(date_to, str) or not date_to:
        date_to = "2026-06-30"

    plant_list = [p.strip() for p in plants.split(",") if p.strip()] if (plants and isinstance(plants, str) and plants.strip()) else ALL_PLANTS
    if not plant_list or plant_list == ["All"]:
        plant_list = ALL_PLANTS

    shift_list = [normalize_shift(s.strip()) for s in shifts.split(",") if s.strip()] if (shifts and isinstance(shifts, str) and shifts.strip()) else ALL_SHIFTS
    if not shift_list or shift_list == ["All"]:
        shift_list = ALL_SHIFTS

    shift_pats = []
    for sh in shift_list:
        num = sh.replace("Shift ", "").strip()
        shift_pats.extend([f"Shift{num}", f"Shift {num}"])

    # Fallback to database range if no rows
    chk_sql = f"SELECT COUNT(*) FROM plant_summary WHERE date BETWEEN '{date_from}' AND '{date_to}'"
    count = conn.execute(text(chk_sql)).scalar()
    if not count or count == 0:
        min_max = conn.execute(text("SELECT MIN(date) as min_d, MAX(date) as max_d FROM plant_summary")).mappings().first()
        if min_max and min_max["min_d"]:
            date_from = str(min_max["min_d"])
            date_to = str(min_max["max_d"])

    sensors = fetch_sensor_averages_for_shifts(conn, plant_list, date_from, date_to, shift_pats)

    plant_ph = ",".join([f"'{p}'" for p in plant_list])
    shift_ph = ",".join([f"'{s}'" for s in shift_pats])
    sql = f"""
        SELECT id, plant_id, date, shift,
               bittern_gpl, available_bromine, effluent_loss,
               hpl_base_br2_kg,
               bittern_consumption, chlorine_consumption,
               so2_consumption, sulphur_consumption,
               process_water_consumption, so2_water_consumption,
               acid_consumption, hpl_outlet_consumption,
               supervisor, operator
        FROM plant_summary
        WHERE plant_id IN ({plant_ph})
          AND date BETWEEN '{date_from}' AND '{date_to}'
          AND shift IN ({shift_ph})
        ORDER BY date ASC, plant_id ASC, shift ASC
    """
    raw_rows = [dict(r) for r in conn.execute(text(sql)).mappings().all()]
    records = []
    for r in raw_rows:
        r["date"] = str(r["date"])
        r["shift"] = normalize_shift(r["shift"])
        r = clean_plant_summary_row(r)

        # Operating Regime Filtering
        if regime == "STEADY_STATE":
            if r.get("regime") != "STEADY_STATE":
                continue
        elif regime == "ALL_VALID":
            if r.get("regime") not in ("STEADY_STATE", "CARRYOVER"):
                continue
        elif regime == "CARRYOVER":
            if r.get("regime") != "CARRYOVER":
                continue
        elif regime == "STARTUP_SHUTDOWN":
            if r.get("regime") != "STARTUP_SHUTDOWN":
                continue
        elif regime == "ANOMALY":
            if r.get("regime") != "DATA_ANOMALY":
                continue

        # Global GPL Category Filtering (0.2, 0.3, 0.4, 0.5, 0.6, 0.7)
        if gpl and str(gpl).strip() and str(gpl).strip().lower() not in ("all", "none"):
            try:
                target_gpl = round(float(str(gpl).strip()), 1)
                row_gpl = r.get("bittern_gpl")
                if row_gpl is None or pd.isna(row_gpl):
                    continue
                if round(float(row_gpl), 1) != target_gpl:
                    continue
            except Exception:
                pass

        # Merge sensor averages
        sensor_data = sensors.get((r["plant_id"], r["date"], r["shift"]), {})
        for k, v in sensor_data.items():
            if k not in r:
                r[k] = round(float(v), 3) if (v is not None and not pd.isna(v)) else None
        records.append(r)

    return records, plant_list, shift_list, date_from, date_to
