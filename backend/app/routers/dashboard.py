"""
dashboard.py — FastAPI router for /api/dashboard endpoint
"""

from fastapi import APIRouter, Query
from typing import Optional, List
from collections import defaultdict
from sqlalchemy.sql import text
from backend.app.database import engine

router = APIRouter(prefix="/api", tags=["Dashboard"])

def normalize_shift(s: str) -> str:
    s = str(s).strip()
    for n in ("1", "2", "3"):
        if s.lower().replace(" ", "") == f"shift{n}":
            return f"Shift {n}"
    return s

def format_period(d_str: str, granularity: str) -> str:
    if granularity == "month":
        parts = str(d_str).split("-")
        if len(parts) >= 2:
            m_idx = int(parts[1])
            m_names = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
            name = m_names[m_idx] if 1 <= m_idx <= 12 else parts[1]
            return f"{name} {parts[0]}"
    return str(d_str)

def compute_availability_per_shift(conn, plant_ids, date_from, date_to, shift_pats):
    if not plant_ids or not shift_pats:
        return {}
    plant_ph = ",".join([f"'{p}'" for p in plant_ids])
    shift_ph = " OR ".join([f"shift LIKE '%{p}%'" for p in shift_pats])
    sql = f"""
        SELECT plant_id, date, shift,
               COUNT(*) as total_mins,
               SUM(CASE WHEN COALESCE(bittern_flow, 0) > 0 AND COALESCE(chlorine_flow, 0) > 0 THEN 1 ELSE 0 END) as running_mins,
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
               AVG(circulation_pressure_ab1_top) as avg_ab1_top_pres,
               AVG(circulation_pressure_ab1_mid) as avg_ab1_mid_pres,
               AVG(circulation_pressure_ab1_botm) as avg_ab1_botm_pres,
               AVG(circulation_pressure_ab2_top) as avg_ab2_top_pres,
               AVG(circulation_pressure_ab2_mid) as avg_ab2_mid_pres,
               AVG(circulation_pressure_ab2_botm) as avg_ab2_botm_pres,
               AVG(manometer_suction_pressure) as avg_suction_pres,
               AVG(manometer_discharge_pressure) as avg_discharge_pres,
               AVG(manometer_ducting_pressure) as avg_ducting_pres,
               AVG(blower_rpm) as avg_blower_rpm,
               AVG(blower_current) as avg_blower_current,
               AVG(bittern_pump_rpm) as avg_bittern_pump_rpm,
               AVG(bittern_pump_current) as avg_bittern_pump_current,
               AVG(vibration_indicator) as avg_vibration
        FROM plant
        WHERE date BETWEEN '{date_from}' AND '{date_to}'
          AND plant_id IN ({plant_ph})
          AND ({shift_ph})
        GROUP BY plant_id, date, shift
    """
    rows = conn.execute(text(sql)).mappings().all()

    result = {}
    for r in rows:
        norm_sh = normalize_shift(r["shift"])
        total = r["total_mins"] or 0
        running = int(r["running_mins"] or 0)
        status = "STOPPED" if running == 0 else ("STARTUP" if running < (total * 0.5) else "RUNNING")

        result[(r["plant_id"], str(r["date"]), norm_sh)] = {
            "running_mins": running,
            "total_mins": total,
            "status": status,
            "bittern_flow": r.get("avg_bittern_flow"),
            "bittern_pres": r.get("avg_bittern_pres"),
            "chlorine_flow": r.get("avg_chlorine_flow"),
            "chlorine_pres": r.get("avg_chlorine_pres"),
            "water_flow": r.get("avg_water_flow"),
            "water_pres": r.get("avg_water_pres"),
            "so2_flow": r.get("avg_so2_flow"),
            "so2_pres": r.get("avg_so2_pres"),
            "acid_flow": r.get("avg_acid_flow"),
            "air_pressure": r.get("avg_air_pressure"),
            "ph_1": r.get("avg_ph_1"),
            "ph_2": r.get("avg_ph_2"),
            "ph_3": r.get("avg_ph_3"),
            "bittern_temp": r.get("avg_bittern_temp"),
            "ab1_top_pres": r.get("avg_ab1_top_pres"),
            "ab1_mid_pres": r.get("avg_ab1_mid_pres"),
            "ab1_botm_pres": r.get("avg_ab1_botm_pres"),
            "ab2_top_pres": r.get("avg_ab2_top_pres"),
            "ab2_mid_pres": r.get("avg_ab2_mid_pres"),
            "ab2_botm_pres": r.get("avg_ab2_botm_pres"),
            "suction_pres": r.get("avg_suction_pres"),
            "discharge_pres": r.get("avg_discharge_pres"),
            "ducting_pres": r.get("avg_ducting_pres"),
            "blower_rpm": r.get("avg_blower_rpm"),
            "blower_current": r.get("avg_blower_current"),
            "pump_rpm": r.get("avg_bittern_pump_rpm"),
            "pump_current": r.get("avg_bittern_pump_current"),
            "vibration": r.get("avg_vibration")
        }
    return result

@router.get("/dashboard")
def get_dashboard_data(
    date_from: str = Query("2025-04-01"),
    date_to: str = Query("2026-03-31"),
    months: Optional[str] = Query(None),
    shifts: Optional[str] = Query(None),
    plants: Optional[str] = Query(None),
    status: Optional[str] = Query("All"),
    granularity: str = Query("day"),
    regime: Optional[str] = Query("STEADY_STATE")
):
    date_from = date_from if isinstance(date_from, str) else "2025-04-01"
    date_to = date_to if isinstance(date_to, str) else "2026-03-31"
    status = status if isinstance(status, str) else "All"
    granularity = granularity if isinstance(granularity, str) else "day"
    regime = str(regime or "STEADY_STATE").strip()

    ALL_PLANTS = ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"]
    ALL_SHIFTS = ["Shift 1", "Shift 2", "Shift 3"]

    plant_list = [p.strip() for p in plants.split(",") if p.strip()] if (isinstance(plants, str) and plants.strip()) else ALL_PLANTS
    if not plant_list or plant_list == ["All"]:
        plant_list = ALL_PLANTS

    shift_list = [normalize_shift(s.strip()) for s in shifts.split(",") if s.strip()] if (isinstance(shifts, str) and shifts.strip()) else ALL_SHIFTS
    if not shift_list or shift_list == ["All"]:
        shift_list = ALL_SHIFTS

    month_list = [int(m.strip()) for m in months.split(",") if m.strip().isdigit()] if (isinstance(months, str) and months.strip()) else []

    shift_pats = []
    for sh in shift_list:
        num = sh.replace("Shift ", "").strip()
        shift_pats.extend([f"Shift{num}", f"Shift {num}"])

    with engine.connect() as conn:
        print(f"[ENGINE CHECK] URL: {engine.url}", flush=True)
        # Check if specified date range has matching data; if empty, expand to available database date range
        chk_sql = f"SELECT COUNT(*) as c FROM plant_summary WHERE date BETWEEN '{date_from}' AND '{date_to}'"
        row_count = conn.execute(text(chk_sql)).scalar()
        if not row_count or row_count == 0:
            min_max = conn.execute(text("SELECT MIN(date) as min_d, MAX(date) as max_d FROM plant_summary")).mappings().first()
            if min_max and min_max["min_d"]:
                date_from = str(min_max["min_d"])
                date_to = str(min_max["max_d"])

        avail_map = compute_availability_per_shift(conn, plant_list, date_from, date_to, shift_pats)

        if status and status != "All":
            avail_map = {k: v for k, v in avail_map.items() if v["status"] == status}

        valid_keys = set(avail_map.keys())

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

        for r in raw_rows:
            r["date"] = str(r["date"])
            r["shift"] = normalize_shift(r["shift"])

        if month_list:
            raw_rows = [r for r in raw_rows if int(r["date"].split("-")[1]) in month_list]

        if status and status != "All":
            raw_rows = [r for r in raw_rows if (r["plant_id"], r["date"], r["shift"]) in valid_keys]

        summary_rows = raw_rows

        # Clean summary rows: tag operating regimes and filter according to requested regime
        cleaned_rows = []
        for r in summary_rows:
            prod = float(r.get("hpl_base_br2_kg") or 0.0)
            if prod < 0:
                prod = 0.0
            r["hpl_base_br2_kg"] = prod

            av = float(r.get("available_bromine") or 0.0)
            if av < 0:
                av = 0.0
            r["available_bromine"] = av

            # Tag Operating Regime
            rec = (prod / av * 100.0) if av > 0 else 0.0
            if rec > 100.0 or rec < 0.0 or av <= 0:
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

            cleaned_rows.append(r)

        summary_rows = cleaned_rows

        # Also filter avail_map from plant table to only include valid non-anomaly shifts
        valid_summary_keys = set((r["plant_id"], r["date"], r["shift"]) for r in summary_rows)
        avail_map = {k: v for k, v in avail_map.items() if k in valid_summary_keys}

        total_avail = sum(r["available_bromine"] or 0 for r in summary_rows)
        total_prod  = sum(r["hpl_base_br2_kg"] or 0 for r in summary_rows)
        total_effl  = sum(r["effluent_loss"] or 0 for r in summary_rows)
        total_cl    = sum(r["chlorine_consumption"] or 0 for r in summary_rows)
        total_water = sum(r["process_water_consumption"] or 0 for r in summary_rows)
        total_acid  = sum(r["acid_consumption"] or 0 for r in summary_rows)
        total_so2   = sum(r["so2_consumption"] or 0 for r in summary_rows)
        total_bitt  = sum(r["bittern_consumption"] or 0 for r in summary_rows)

        overall_recovery = (total_prod / total_avail * 100) if total_avail > 0 else 0
        bromine_loss = max(0.0, total_avail - total_prod)
        print(f"[DASHBOARD LOG] Total Avail: {total_avail:,.2f}, Total Prod: {total_prod:,.2f}, Recovery: {overall_recovery:.2f}%", flush=True)

        gpl_vals = [r["bittern_gpl"] for r in summary_rows if r["bittern_gpl"] and r["bittern_gpl"] > 0]
        avg_gpl = sum(gpl_vals) / len(gpl_vals) if gpl_vals else 0

        total_run = sum(v["running_mins"] for v in avail_map.values())
        total_tot = sum(v["total_mins"] for v in avail_map.values())
        plant_avail_pct = (total_run / total_tot * 100) if total_tot > 0 else 0

        spec_cl    = (total_cl    / total_prod) if total_prod > 0 else 0
        spec_bitt  = (total_bitt  / total_prod) if total_prod > 0 else 0
        spec_so2   = (total_so2   / total_prod) if total_prod > 0 else 0
        spec_water = (total_water / total_prod) if total_prod > 0 else 0
        spec_acid  = (total_acid  / total_prod) if total_prod > 0 else 0

        kpi = {
            "available_bromine_kg": round(total_avail, 2),
            "bromine_produced_kg": round(total_prod, 2),
            "recovery_efficiency_pct": round(overall_recovery, 2),
            "bromine_loss_kg": round(bromine_loss, 2),
            "plant_availability_pct": round(plant_avail_pct, 2),
            "bittern_consumption_kg": round(total_bitt, 2),
            "avg_bittern_gpl": round(avg_gpl, 4),
        }

        def get_period_key(d_str):
            return d_str[:7] if granularity == "month" else d_str

        daily = defaultdict(lambda: {"avail": 0, "prod": 0, "bittern": 0, "cl": 0, "acid": 0, "so2": 0, "water": 0, "days": set(), "gpl_sum": 0.0, "gpl_n": 0})
        for r in summary_rows:
            pkey = get_period_key(r["date"])
            daily[pkey]["avail"]   += r["available_bromine"] or 0
            daily[pkey]["prod"]    += r["hpl_base_br2_kg"] or 0
            daily[pkey]["bittern"] += r["bittern_consumption"] or 0
            daily[pkey]["cl"]      += r["chlorine_consumption"] or 0
            daily[pkey]["acid"]    += r["acid_consumption"] or 0
            daily[pkey]["so2"]     += r["so2_consumption"] or 0
            daily[pkey]["water"]   += r["process_water_consumption"] or 0
            daily[pkey]["days"].add(r["date"])
            gpl_val = r.get("bittern_gpl")
            if gpl_val and gpl_val > 0:
                daily[pkey]["gpl_sum"] += gpl_val
                daily[pkey]["gpl_n"] += 1

        period_run_mins = defaultdict(int)
        for (pid, dt, sh), av in avail_map.items():
            pkey = get_period_key(dt)
            period_run_mins[pkey] += av["running_mins"]

        num_plants = len(plant_list) if plant_list else 1

        periods_sorted = sorted(daily.keys())
        s1_dates = [format_period(p, granularity) for p in periods_sorted]
        s1_avail = [round(daily[p]["avail"], 2) for p in periods_sorted]
        s1_prod  = [round(daily[p]["prod"],  2) for p in periods_sorted]
        s1_bittern = [round(daily[p]["bittern"], 2) for p in periods_sorted]
        s1_cl    = [round(daily[p]["cl"], 1) for p in periods_sorted]
        s1_acid  = [round(daily[p]["acid"], 1) for p in periods_sorted]
        s1_so2   = [round(daily[p]["so2"], 1) for p in periods_sorted]
        s1_water = [round(daily[p]["water"], 1) for p in periods_sorted]

        s1_gpl = [
            round(daily[p]["gpl_sum"] / daily[p]["gpl_n"], 3) if daily[p]["gpl_n"] > 0 else 0.0
            for p in periods_sorted
        ]

        # ── Collect time-series sensor averages from plant table ──
        sensor_fields = [
            "bittern_flow", "bittern_pres", "chlorine_flow", "chlorine_pres",
            "water_flow", "water_pres", "so2_flow", "so2_pres", "acid_flow",
            "air_pressure", "ph_1", "ph_2", "ph_3", "bittern_temp",
            "ab1_top_pres", "ab1_mid_pres", "ab1_botm_pres",
            "ab2_top_pres", "ab2_mid_pres", "ab2_botm_pres",
            "suction_pres", "discharge_pres", "ducting_pres",
            "blower_rpm", "blower_current", "pump_rpm", "pump_current", "vibration"
        ]
        daily_sensors = defaultdict(lambda: {f: [] for f in sensor_fields})
        for (pid, dt, sh), av in avail_map.items():
            pkey = get_period_key(dt)
            for f in sensor_fields:
                val = av.get(f)
                if val is not None and not (isinstance(val, float) and (val != val)):
                    daily_sensors[pkey][f].append(float(val))

        def get_sensor_series(field):
            res = []
            for p in periods_sorted:
                arr = daily_sensors[p][field]
                res.append(round(sum(arr) / len(arr), 3) if arr else 0.0)
            return res

        s1_running_hours = []
        for p in periods_sorted:
            n_days = len(daily[p]["days"]) if granularity == "month" else 1
            avg_hrs = period_run_mins[p] / (num_plants * n_days * 60) if (num_plants * n_days) > 0 else 0
            s1_running_hours.append(round(min(24.0, avg_hrs), 2))

        s1_recovery = [
            round(daily[p]["prod"] / daily[p]["avail"] * 100, 2) if daily[p]["avail"] > 0 else 0
            for p in periods_sorted
        ]

        waterfall = {
            "available": round(total_avail, 2),
            "recovered": round(total_prod, 2),
            "effluent":  round(total_effl, 2),
            "remaining": round(max(0, total_avail - total_prod - total_effl), 2),
        }

        daily_gpl = defaultdict(list)
        for r in summary_rows:
            if r["bittern_gpl"] and r["bittern_gpl"] > 0:
                pkey = get_period_key(r["date"])
                daily_gpl[pkey].append(r["bittern_gpl"])

        s2_gpl_dates  = s1_dates
        s2_gpl_values = [
            round(sum(daily_gpl[p]) / len(daily_gpl[p]), 4) if daily_gpl[p] else None
            for p in periods_sorted
        ]

        scatter_data = []
        for r in summary_rows:
            if r["bittern_gpl"] and r["bittern_gpl"] > 0:
                prod = round(r["hpl_base_br2_kg"] or 0, 2)
                rec = round(prod / r["available_bromine"] * 100, 2) if (r["available_bromine"] or 0) > 0 else 0
                scatter_data.append({
                    "x": round(r["bittern_gpl"], 4),
                    "y": prod,
                    "recovery": rec,
                    "plant": r["plant_id"],
                    "date": r["date"],
                    "shift": r["shift"],
                })

        resource_efficiency = {
            "specific_chlorine": round(spec_cl, 4),
            "specific_bittern":  round(spec_bitt, 4),
            "specific_so2":      round(spec_so2, 4),
            "specific_water":    round(spec_water, 4),
            "specific_acid":     round(spec_acid, 4),
        }

        sh_data = defaultdict(lambda: {"avail": 0, "prod": 0, "run_min": 0, "tot_min": 0})
        for r in summary_rows:
            sh = r["shift"]
            sh_data[sh]["avail"] += r["available_bromine"] or 0
            sh_data[sh]["prod"]  += r["hpl_base_br2_kg"] or 0

        for (pid, date, sh), av in avail_map.items():
            sh_data[sh]["run_min"] += av["running_mins"]
            sh_data[sh]["tot_min"] += av["total_mins"]

        shift_perf = {}
        for sh in ALL_SHIFTS:
            d = sh_data.get(sh, {})
            avail_v = d.get("avail", 0)
            prod_v  = d.get("prod",  0)
            run_m   = d.get("run_min", 0)
            tot_m   = d.get("tot_min", 0)
            shutdown_hrs = round((tot_m - run_m) / 60, 2) if tot_m > 0 else 0
            shift_perf[sh] = {
                "recovery_pct":     round(prod_v / avail_v * 100, 2) if avail_v > 0 else 0,
                "production_kg":    round(prod_v, 2),
                "availability_pct": round(run_m / tot_m * 100, 2) if tot_m > 0 else 0,
                "shutdown_hrs":     shutdown_hrs,
            }

        p_data = defaultdict(lambda: {
            "avail": 0, "prod": 0, "run_min": 0, "tot_min": 0,
            "gpl_sum": 0, "gpl_n": 0, "bittern": 0
        })
        for r in summary_rows:
            p = r["plant_id"]
            p_data[p]["avail"] += r["available_bromine"] or 0
            p_data[p]["prod"]  += r["hpl_base_br2_kg"] or 0
            p_data[p]["bittern"] += r["bittern_consumption"] or 0
            if r["bittern_gpl"] and r["bittern_gpl"] > 0:
                p_data[p]["gpl_sum"] += r["bittern_gpl"]
                p_data[p]["gpl_n"]   += 1

        for (pid, date, sh), av in avail_map.items():
            p_data[pid]["run_min"] += av["running_mins"]
            p_data[pid]["tot_min"] += av["total_mins"]

        plant_table = []
        for p in plant_list:
            d = p_data.get(p, {})
            avail_v = d.get("avail", 0)
            prod_v  = d.get("prod", 0)
            run_m   = d.get("run_min", 0)
            tot_m   = d.get("tot_min", 0)
            plant_table.append({
                "plant_id":               p,
                "recovery_pct":           round(prod_v / avail_v * 100, 2) if avail_v > 0 else 0,
                "production_kg":          round(prod_v, 2),
                "availability_pct":       round(run_m / tot_m * 100, 2) if tot_m > 0 else 0,
                "bittern_consumption_kg": round(d.get("bittern", 0), 2),
                "avg_bittern_gpl":        round(d.get("gpl_sum", 0) / d.get("gpl_n", 1), 4) if d.get("gpl_n", 0) > 0 else 0,
                "shutdown_hrs":           round((tot_m - run_m) / 60, 2) if tot_m > 0 else 0,
            })

        plant_table.sort(key=lambda x: x["recovery_pct"], reverse=True)

        # ── Comprehensive Pearson Correlation Matrix across all Process & Sensor Drivers ──
        all_drivers_def = [
            # Process & Yield KPIs
            ("Recovery (%)", s1_recovery, "Key Process KPIs"),
            ("Produced Br₂", [(v / 1000) if v else 0 for v in s1_prod], "Key Process KPIs"),
            ("Available Br₂", [(v / 1000) if v else 0 for v in s1_avail], "Key Process KPIs"),
            ("Bittern GPL", s1_gpl, "Key Process KPIs"),
            ("Running Hours", s1_running_hours, "Key Process KPIs"),

            # Pressures & Column Dynamics
            ("Bittern Pressure", get_sensor_series("bittern_pres"), "Pressures & Columns"),
            ("Chlorine Pressure", get_sensor_series("chlorine_pres"), "Pressures & Columns"),
            ("Water Pressure", get_sensor_series("water_pres"), "Pressures & Columns"),
            ("SO₂ Pressure", get_sensor_series("so2_pres"), "Pressures & Columns"),
            ("Air Pressure", get_sensor_series("air_pressure"), "Pressures & Columns"),
            ("AB1 Top Pres.", get_sensor_series("ab1_top_pres"), "Pressures & Columns"),
            ("AB1 Mid Pres.", get_sensor_series("ab1_mid_pres"), "Pressures & Columns"),
            ("AB1 Botm Pres.", get_sensor_series("ab1_botm_pres"), "Pressures & Columns"),
            ("AB2 Top Pres.", get_sensor_series("ab2_top_pres"), "Pressures & Columns"),
            ("AB2 Mid Pres.", get_sensor_series("ab2_mid_pres"), "Pressures & Columns"),
            ("AB2 Botm Pres.", get_sensor_series("ab2_botm_pres"), "Pressures & Columns"),
            ("Suction Pres.", get_sensor_series("suction_pres"), "Pressures & Columns"),
            ("Discharge Pres.", get_sensor_series("discharge_pres"), "Pressures & Columns"),
            ("Ducting Pres.", get_sensor_series("ducting_pres"), "Pressures & Columns"),

            # pH & Chemistry
            ("pH 1 (Stripping)", get_sensor_series("ph_1"), "pH & Chemistry"),
            ("pH 2 (Effluent)", get_sensor_series("ph_2"), "pH & Chemistry"),
            ("pH 3 (Neutralizer)", get_sensor_series("ph_3"), "pH & Chemistry"),
            ("Bittern Temp", get_sensor_series("bittern_temp"), "pH & Chemistry"),

            # Chemical Consumptions & Flows
            ("Chlorine Cons.", s1_cl, "Flows & Consumptions"),
            ("Acid Cons.", s1_acid, "Flows & Consumptions"),
            ("SO₂ Cons.", s1_so2, "Flows & Consumptions"),
            ("Process Water", s1_water, "Flows & Consumptions"),
            ("Bittern Feed", [(v / 1000) if v else 0 for v in s1_bittern], "Flows & Consumptions"),
            ("Bittern Flow", get_sensor_series("bittern_flow"), "Flows & Consumptions"),
            ("Chlorine Flow", get_sensor_series("chlorine_flow"), "Flows & Consumptions"),
            ("Acid Flow", get_sensor_series("acid_flow"), "Flows & Consumptions"),
            ("SO₂ Flow", get_sensor_series("so2_flow"), "Flows & Consumptions"),
            ("Water Flow", get_sensor_series("water_flow"), "Flows & Consumptions"),

            # Mechanical & Electrical
            ("Blower RPM", get_sensor_series("blower_rpm"), "Mechanical & Electrical"),
            ("Blower Current", get_sensor_series("blower_current"), "Mechanical & Electrical"),
            ("Pump RPM", get_sensor_series("pump_rpm"), "Mechanical & Electrical"),
            ("Pump Current", get_sensor_series("pump_current"), "Mechanical & Electrical"),
            ("Vibration", get_sensor_series("vibration"), "Mechanical & Electrical"),
        ]

        def compute_pearson_r(v1, v2):
            pairs = [(float(x), float(y)) for x, y in zip(v1, v2) if x is not None and y is not None]
            if len(pairs) < 3:
                return 0.0
            xs = [p[0] for p in pairs]
            ys = [p[1] for p in pairs]
            n = len(xs)
            mx = sum(xs) / n
            my = sum(ys) / n
            vx = sum((x - mx) ** 2 for x in xs)
            vy = sum((y - my) ** 2 for y in ys)
            if vx <= 0 or vy <= 0:
                return 0.0
            cov = sum((x - mx) * (y - my) for x, y in pairs)
            return round(cov / ((vx * vy) ** 0.5), 3)

        driver_names = [d[0] for d in all_drivers_def]
        categories_dict = defaultdict(list)
        for name, vec, cat in all_drivers_def:
            categories_dict[cat].append(name)

        # Anchor Recovery (%) and Produced Br₂ into every subsystem category
        for cat in categories_dict:
            if "Recovery (%)" not in categories_dict[cat]:
                categories_dict[cat].insert(0, "Recovery (%)")
            if "Produced Br₂" not in categories_dict[cat]:
                categories_dict[cat].insert(1, "Produced Br₂")

        corr_matrix = []
        for name_i, vec_i, cat_i in all_drivers_def:
            row = []
            for name_j, vec_j, cat_j in all_drivers_def:
                if name_i == name_j:
                    row.append(1.0)
                else:
                    r_val = compute_pearson_r(vec_i, vec_j)
                    row.append(r_val)
            corr_matrix.append(row)

        # Calculate top correlations against Recovery Efficiency %
        rec_idx = 0
        recovery_driver_ranking = []
        for idx, (name, vec, cat) in enumerate(all_drivers_def):
            if name != "Recovery (%)":
                r_val = corr_matrix[rec_idx][idx]
                recovery_driver_ranking.append({
                    "driver": name,
                    "category": cat,
                    "r": r_val,
                    "abs_r": abs(r_val),
                    "impact": "Positive" if r_val >= 0 else "Inverse"
                })
        recovery_driver_ranking.sort(key=lambda x: x["abs_r"], reverse=True)

        return {
            "kpi": kpi,
            "section1": {
                "dates": s1_dates,
                "available_bromine": s1_avail,
                "produced_bromine": s1_prod,
                "bittern_feed": s1_bittern,
                "chlorine_consumption": s1_cl,
                "acid_consumption": s1_acid,
                "so2_consumption": s1_so2,
                "water_consumption": s1_water,
                "bittern_gpl": s1_gpl,
                "running_hours": s1_running_hours,
                "recovery_pct": s1_recovery,
                "ph_1": get_sensor_series("ph_1"),
                "ph_2": get_sensor_series("ph_2"),
                "ph_3": get_sensor_series("ph_3"),
                "waterfall": waterfall,
            },
            "section2": {
                "dates": s2_gpl_dates,
                "gpl_values": s2_gpl_values,
                "scatter": scatter_data,
            },
            "section3": resource_efficiency,
            "section4": shift_perf,
            "section5": plant_table,
            "section6": [],
            "correlation_matrix": {
                "drivers": driver_names,
                "categories": dict(categories_dict),
                "matrix": corr_matrix,
                "recovery_ranking": recovery_driver_ranking,
                "sample_size": len(s1_dates)
            },
            "meta": {
                "total_records": len(summary_rows),
                "date_from": date_from,
                "date_to": date_to,
                "plants_selected": plant_list,
                "shifts_selected": shift_list,
            }
        }
