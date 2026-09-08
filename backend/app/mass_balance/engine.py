"""
engine.py — Mass Balance and Production Validation Calculation Engine
Processes shift records, computes stoichiometry and mass closure, and persists to MySQL.
"""

import numpy as np
import pandas as pd
from datetime import datetime
from sqlalchemy import text

try:
    from app.database import engine
    from app.mass_balance.chemistry import (
        safe_float,
        calculate_available_bromine,
        calculate_chlorine_stoichiometric_limit,
        calculate_theoretical_chemical_max,
        calculate_mass_balance_components
    )
except ImportError:
    from backend.app.database import engine
    from backend.app.mass_balance.chemistry import (
        safe_float,
        calculate_available_bromine,
        calculate_chlorine_stoichiometric_limit,
        calculate_theoretical_chemical_max,
        calculate_mass_balance_components
    )

CALCULATION_VERSION = "v1.0_phase3.2"

def ensure_mass_balance_table():
    """Creates the bromine_mass_balance table if not existing."""
    create_sql = """
    CREATE TABLE IF NOT EXISTS `bromine_mass_balance` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `canonical_shift_id` VARCHAR(100) UNIQUE NOT NULL,
        `plant_id` VARCHAR(50) NOT NULL,
        `shift_date` DATE NOT NULL,
        `shift` VARCHAR(50) NOT NULL,
        `source_plant_summary_id` INT,
        
        `bittern_input` DOUBLE,
        `bittern_input_unit` VARCHAR(20) DEFAULT 'm3',
        `bittern_gpl` DOUBLE,
        `bittern_gpl_unit` VARCHAR(20) DEFAULT 'g/L',
        
        `available_bromine_recorded` DOUBLE,
        `available_bromine_calculated` DOUBLE,
        `available_bromine_diff_pct` DOUBLE,
        
        `produced_bromine_recorded` DOUBLE,
        `produced_bromine_unit` VARCHAR(20) DEFAULT 'kg',
        
        `chlorine_input` DOUBLE,
        `chlorine_input_unit` VARCHAR(20) DEFAULT 'kg',
        `bromine_from_chlorine_limit` DOUBLE,
        `theoretical_chemical_max` DOUBLE,
        
        `effluent_loss_recorded` DOUBLE,
        `effluent_bromine_unit` VARCHAR(20) DEFAULT 'kg',
        
        `unaccounted_bromine` DOUBLE,
        `mass_balance_closure_pct` DOUBLE,
        `production_recovery_pct` DOUBLE,
        `effluent_loss_pct` DOUBLE,
        `unaccounted_loss_pct` DOUBLE,
        
        `is_mass_balance_valid` TINYINT DEFAULT 1,
        `is_high_recovery_anomaly` TINYINT DEFAULT 0,
        `is_possible_inventory_carryover` TINYINT DEFAULT 0,
        `closure_status` VARCHAR(50) DEFAULT 'GOOD_CLOSURE',
        `data_quality_status` VARCHAR(50) DEFAULT 'VALID',
        `validation_notes` TEXT,
        
        `calculation_version` VARCHAR(50) DEFAULT 'v1.0_phase3.2',
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_plant_date (`plant_id`, `shift_date`),
        INDEX idx_closure_status (`closure_status`),
        INDEX idx_high_rec (`is_high_recovery_anomaly`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    with engine.connect() as conn:
        conn.execute(text(create_sql))
        conn.commit()

def norm_shift_str(s):
    s = str(s).strip().replace(" ", "").replace("_", "")
    if "1" in s or "A" in s.upper():
        return "Shift 1"
    elif "2" in s or "B" in s.upper():
        return "Shift 2"
    elif "3" in s or "C" in s.upper():
        return "Shift 3"
    return "Shift 1"

def build_mass_balance_dataset():
    """Reads plant_summary, calculates complete mass balance, and updates MySQL table."""
    ensure_mass_balance_table()
    
    with engine.connect() as conn:
        df_raw = pd.read_sql("SELECT * FROM plant_summary ORDER BY plant_id, date, shift", conn)
        
    if len(df_raw) == 0:
        return {"status": "error", "message": "plant_summary is empty"}
        
    df_raw['shift_norm'] = df_raw['shift'].apply(norm_shift_str)
    df_raw['date_dt'] = pd.to_datetime(df_raw['date'])
    df_raw = df_raw.sort_values(by=['plant_id', 'date_dt', 'shift_norm']).reset_index(drop=True)
    
    # Compute lags for carryover detection per plant
    df_raw['prev_produced'] = df_raw.groupby('plant_id')['hpl_base_br2_kg'].shift(1)
    df_raw['prev_available'] = df_raw.groupby('plant_id')['available_bromine'].shift(1)
    df_raw['next_produced'] = df_raw.groupby('plant_id')['hpl_base_br2_kg'].shift(-1)
    df_raw['next_available'] = df_raw.groupby('plant_id')['available_bromine'].shift(-1)
    
    records_to_insert = []
    seen_canon_ids = {}
    
    for idx, row in df_raw.iterrows():
        p_id = str(row['plant_id'])
        s_date = str(row['date'])
        s_shift = str(row['shift_norm'])
        canon_id = f"{p_id}_{s_date}_{s_shift.replace(' ', '')}"
        # Check if canonical_shift_id already seen in this batch
        if canon_id in seen_canon_ids:
            seen_canon_ids[canon_id] += 1
            canon_id = f"{canon_id}_dup{seen_canon_ids[canon_id]}"
            is_dup = 1
        else:
            seen_canon_ids[canon_id] = 1
            is_dup = 0
        
        bittern_in = safe_float(row.get('bittern_consumption'), 0.0)
        bittern_gpl = safe_float(row.get('bittern_gpl'), 0.0)
        avail_rec = safe_float(row.get('available_bromine'), 0.0)
        avail_calc = calculate_available_bromine(bittern_in, bittern_gpl)
        
        diff_pct = 0.0
        if avail_rec > 0:
            diff_pct = safe_float((abs(avail_rec - avail_calc) / avail_rec) * 100.0, 0.0, 2)
            
        prod_rec = safe_float(row.get('hpl_base_br2_kg'), 0.0)
        cl2_in = safe_float(row.get('chlorine_consumption'), 0.0)
        br2_from_cl2 = calculate_chlorine_stoichiometric_limit(cl2_in)
        theo_max = calculate_theoretical_chemical_max(avail_rec, br2_from_cl2)
        
        eff_loss = safe_float(row.get('effluent_loss'), 0.0)
        
        # Mass balance math
        mb = calculate_mass_balance_components(avail_rec, prod_rec, eff_loss)
        
        # Validation checks
        notes = []
        is_valid = 1
        dq_status = 'VALID'
        
        if is_dup == 1:
            dq_status = 'DUPLICATE_SHIFT_RECORD'
            notes.append("Duplicate shift entry in plant_summary (multiple conflicting records).")
            
        if avail_rec <= 0:
            is_valid = 0
            dq_status = 'ZERO_OR_MISSING_FEED'
            notes.append("Available bromine is zero or negative.")
        elif prod_rec < 0:
            is_valid = 0
            dq_status = 'NEGATIVE_PRODUCTION'
            notes.append("Recorded produced bromine is negative.")
        elif mb['recovery_pct'] > 100.0:
            is_valid = 0
            dq_status = 'EXCESS_RECOVERY_ANOMALY'
            notes.append(f"Recorded recovery ({mb['recovery_pct']}%) exceeds theoretical 100%.")
            
        if cl2_in > 0 and prod_rec > br2_from_cl2:
            notes.append(f"Production ({prod_rec:.1f} kg) exceeds Cl2 stoichiometric limit ({br2_from_cl2:.1f} kg).")
            
        is_high_rec = 1 if mb['recovery_pct'] > 70.0 and is_valid == 1 else 0
        
        # Carryover pattern detection (Dip -> Spike -> Dip)
        is_carryover = 0
        prev_p = row.get('prev_produced')
        prev_a = row.get('prev_available')
        next_p = row.get('next_produced')
        next_a = row.get('next_available')
        
        if is_high_rec == 1 and prev_a and prev_a > 0 and next_a and next_a > 0:
            prev_rec = (prev_p / prev_a) * 100.0 if prev_p else 0
            next_rec = (next_p / next_a) * 100.0 if next_p else 0
            if prev_rec < 45.0 and next_rec < 55.0:
                is_carryover = 1
                notes.append(f"Classic carryover detected: Prev Shift={prev_rec:.1f}%, Current={mb['recovery_pct']}%, Next Shift={next_rec:.1f}%.")
                
        records_to_insert.append({
            "canonical_shift_id": canon_id,
            "plant_id": p_id,
            "shift_date": s_date,
            "shift": s_shift,
            "source_plant_summary_id": int(row['id']),
            "bittern_input": bittern_in,
            "bittern_input_unit": "m3",
            "bittern_gpl": bittern_gpl,
            "bittern_gpl_unit": "g/L",
            "available_bromine_recorded": avail_rec,
            "available_bromine_calculated": avail_calc,
            "available_bromine_diff_pct": diff_pct,
            "produced_bromine_recorded": prod_rec,
            "produced_bromine_unit": "kg",
            "chlorine_input": cl2_in,
            "chlorine_input_unit": "kg",
            "bromine_from_chlorine_limit": br2_from_cl2,
            "theoretical_chemical_max": theo_max,
            "effluent_loss_recorded": eff_loss,
            "effluent_bromine_unit": "kg",
            "unaccounted_bromine": mb['unaccounted_br2'],
            "mass_balance_closure_pct": mb['closure_pct'],
            "production_recovery_pct": mb['recovery_pct'],
            "effluent_loss_pct": mb['effluent_loss_pct'],
            "unaccounted_loss_pct": mb['unaccounted_loss_pct'],
            "is_mass_balance_valid": is_valid,
            "is_high_recovery_anomaly": is_high_rec,
            "is_possible_inventory_carryover": is_carryover,
            "closure_status": mb['closure_status'],
            "data_quality_status": dq_status,
            "validation_notes": " | ".join(notes) if notes else "Mass balance within expected physical limits.",
            "calculation_version": CALCULATION_VERSION
        })
        
    # Bulk Upsert
    df_insert = pd.DataFrame(records_to_insert)
    
    with engine.connect() as conn:
        conn.execute(text("TRUNCATE TABLE `bromine_mass_balance`"))
        df_insert.to_sql('bromine_mass_balance', conn, if_exists='append', index=False)
        conn.commit()
        
    return {
        "status": "success",
        "total_shifts": len(df_insert),
        "valid_shifts": int((df_insert['is_mass_balance_valid'] == 1).sum()),
        "good_closure_shifts": int((df_insert['closure_status'] == 'GOOD_CLOSURE').sum()),
        "under_closed_shifts": int((df_insert['closure_status'] == 'UNDER_CLOSED').sum()),
        "over_closed_shifts": int((df_insert['closure_status'] == 'OVER_CLOSED').sum()),
        "high_recovery_shifts": int((df_insert['is_high_recovery_anomaly'] == 1).sum()),
        "carryover_triplets": int((df_insert['is_possible_inventory_carryover'] == 1).sum()),
        "calculation_version": CALCULATION_VERSION
    }

def get_mass_balance_summary():
    """Returns high-level mass balance metrics and closure breakdown."""
    ensure_mass_balance_table()
    with engine.connect() as conn:
        df = pd.read_sql("SELECT * FROM `bromine_mass_balance`", conn)
        
    if len(df) == 0:
        build_mass_balance_dataset()
        with engine.connect() as conn:
            df = pd.read_sql("SELECT * FROM `bromine_mass_balance`", conn)
            
    valid = df[df['is_mass_balance_valid'] == 1]
    
    return {
        "total_shifts": int(len(df)),
        "valid_shifts": int(len(valid)),
        "invalid_shifts": int(len(df) - len(valid)),
        "mean_available_br2_kg": safe_float(valid['available_bromine_recorded'].mean()),
        "mean_produced_br2_kg": safe_float(valid['produced_bromine_recorded'].mean()),
        "mean_effluent_loss_kg": safe_float(valid['effluent_loss_recorded'].mean()),
        "mean_unaccounted_kg": safe_float(valid['unaccounted_bromine'].mean()),
        "mean_recovery_pct": safe_float(valid['production_recovery_pct'].mean()),
        "mean_effluent_loss_pct": safe_float(valid['effluent_loss_pct'].mean()),
        "mean_unaccounted_loss_pct": safe_float(valid['unaccounted_loss_pct'].mean()),
        "mean_closure_pct": safe_float(valid['mass_balance_closure_pct'].mean()),
        "good_closure_count": int((valid['closure_status'] == 'GOOD_CLOSURE').sum()),
        "under_closed_count": int((valid['closure_status'] == 'UNDER_CLOSED').sum()),
        "over_closed_count": int((valid['closure_status'] == 'OVER_CLOSED').sum()),
        "high_recovery_count": int((valid['is_high_recovery_anomaly'] == 1).sum()),
        "carryover_count": int((valid['is_possible_inventory_carryover'] == 1).sum()),
        "calculation_version": CALCULATION_VERSION
    }

def query_shift_mass_balance(
    plant_id=None,
    date_from=None,
    date_to=None,
    shift=None,
    closure_status=None,
    high_recovery_only=False,
    regime=None,
    limit=50,
    offset=0
):
    """Queries paginated shift mass balance records with dynamic filters."""
    where_clauses = ["1=1"]
    params = {}
    
    if plant_id and plant_id != "ALL":
        where_clauses.append("`plant_id` = :plant_id")
        params["plant_id"] = plant_id
    if date_from:
        where_clauses.append("`shift_date` >= :date_from")
        params["date_from"] = date_from
    if date_to:
        where_clauses.append("`shift_date` <= :date_to")
        params["date_to"] = date_to
    if shift and shift != "ALL":
        where_clauses.append("`shift` = :shift")
        params["shift"] = norm_shift_str(shift)
    if closure_status and closure_status != "ALL":
        where_clauses.append("`closure_status` = :closure_status")
        params["closure_status"] = closure_status
    if high_recovery_only:
        where_clauses.append("`is_high_recovery_anomaly` = 1")

    if regime:
        regime_str = str(regime).strip().upper()
        if regime_str == "STEADY_STATE":
            where_clauses.append("`is_high_recovery_anomaly` = 0 AND `production_recovery_pct` >= 30.0 AND `production_recovery_pct` <= 70.0")
        elif regime_str == "CARRYOVER":
            where_clauses.append("(`is_possible_inventory_carryover` = 1 OR `production_recovery_pct` > 70.0)")
        elif regime_str == "ALL_VALID":
            where_clauses.append("`is_high_recovery_anomaly` = 0")
        
    where_str = " AND ".join(where_clauses)
    
    count_sql = f"SELECT COUNT(*) FROM `bromine_mass_balance` WHERE {where_str}"
    data_sql = f"""
        SELECT * FROM `bromine_mass_balance`
        WHERE {where_str}
        ORDER BY `shift_date` DESC, `plant_id` ASC, `shift` ASC
        LIMIT :limit OFFSET :offset
    """
    params["limit"] = int(limit)
    params["offset"] = int(offset)
    
    with engine.connect() as conn:
        total_count = conn.execute(text(count_sql), params).scalar()
        rows = conn.execute(text(data_sql), params).fetchall()
        
    records = []
    for r in rows:
        records.append({
            "id": r.id,
            "canonical_shift_id": r.canonical_shift_id,
            "plant_id": r.plant_id,
            "shift_date": str(r.shift_date),
            "shift": r.shift,
            "source_plant_summary_id": r.source_plant_summary_id,
            "bittern_input": safe_float(r.bittern_input),
            "bittern_gpl": safe_float(r.bittern_gpl),
            "available_bromine_recorded": safe_float(r.available_bromine_recorded),
            "available_bromine_calculated": safe_float(r.available_bromine_calculated),
            "produced_bromine_recorded": safe_float(r.produced_bromine_recorded),
            "chlorine_input": safe_float(r.chlorine_input),
            "bromine_from_chlorine_limit": safe_float(r.bromine_from_chlorine_limit),
            "theoretical_chemical_max": safe_float(r.theoretical_chemical_max),
            "effluent_loss_recorded": safe_float(r.effluent_loss_recorded),
            "unaccounted_bromine": safe_float(r.unaccounted_bromine),
            "mass_balance_closure_pct": safe_float(r.mass_balance_closure_pct),
            "production_recovery_pct": safe_float(r.production_recovery_pct),
            "effluent_loss_pct": safe_float(r.effluent_loss_pct),
            "unaccounted_loss_pct": safe_float(r.unaccounted_loss_pct),
            "closure_status": r.closure_status,
            "data_quality_status": r.data_quality_status,
            "is_mass_balance_valid": bool(r.is_mass_balance_valid),
            "is_high_recovery_anomaly": bool(r.is_high_recovery_anomaly),
            "is_possible_inventory_carryover": bool(r.is_possible_inventory_carryover),
            "validation_notes": r.validation_notes
        })
        
    return {
        "total_count": int(total_count),
        "returned_count": len(records),
        "limit": int(limit),
        "offset": int(offset),
        "records": records
    }

def get_shift_detail_flow(plant_id, date, shift):
    """Retrieves full traceable flow data for a specific plant + date + shift including 3-shift window."""
    ensure_mass_balance_table()
    shift_norm = norm_shift_str(shift)
    
    with engine.connect() as conn:
        curr = conn.execute(text("""
            SELECT * FROM `bromine_mass_balance`
            WHERE `plant_id` = :plant_id AND `shift_date` = :date AND `shift` = :shift
            LIMIT 1
        """), {"plant_id": plant_id, "date": date, "shift": shift_norm}).fetchone()
        
        # Surrounding shifts for this plant
        surround = conn.execute(text("""
            SELECT * FROM `bromine_mass_balance`
            WHERE `plant_id` = :plant_id
            ORDER BY `shift_date` ASC, `shift` ASC
        """), {"plant_id": plant_id}).fetchall()
        
    if not curr:
        return {"status": "error", "message": "Shift not found"}
        
    # Find prev and next in chronological order
    all_shifts = list(surround)
    curr_idx = -1
    for i, s in enumerate(all_shifts):
        if s.canonical_shift_id == curr.canonical_shift_id:
            curr_idx = i
            break
            
    prev_shift = all_shifts[curr_idx - 1] if curr_idx > 0 else None
    next_shift = all_shifts[curr_idx + 1] if curr_idx >= 0 and curr_idx < len(all_shifts) - 1 else None
    
    def format_shift_node(s):
        if not s:
            return None
        return {
            "canonical_shift_id": s.canonical_shift_id,
            "plant_id": s.plant_id,
            "shift_date": str(s.shift_date),
            "shift": s.shift,
            "available_bromine": safe_float(s.available_bromine_recorded),
            "produced_bromine": safe_float(s.produced_bromine_recorded),
            "effluent_loss": safe_float(s.effluent_loss_recorded),
            "unaccounted": safe_float(s.unaccounted_bromine),
            "recovery_pct": safe_float(s.production_recovery_pct),
            "closure_pct": safe_float(s.mass_balance_closure_pct),
            "closure_status": s.closure_status,
            "is_high_recovery": bool(s.is_high_recovery_anomaly),
            "is_carryover": bool(s.is_possible_inventory_carryover)
        }
        
    return {
        "current": {
            "id": curr.id,
            "canonical_shift_id": curr.canonical_shift_id,
            "plant_id": curr.plant_id,
            "shift_date": str(curr.shift_date),
            "shift": curr.shift,
            "source_plant_summary_id": curr.source_plant_summary_id,
            "inputs": {
                "bittern_input_m3": safe_float(curr.bittern_input),
                "bittern_gpl": safe_float(curr.bittern_gpl),
                "available_bromine_recorded_kg": safe_float(curr.available_bromine_recorded),
                "available_bromine_calculated_kg": safe_float(curr.available_bromine_calculated),
                "formula_used": "Bittern Input (m3) * GPL (g/L) = kg Br2 equivalent",
                "chlorine_input_kg": safe_float(curr.chlorine_input),
                "bromine_from_chlorine_limit_kg": safe_float(curr.bromine_from_chlorine_limit),
                "chlorine_formula_used": "Cl2 Input (kg) * (159.808 / 70.906) = kg Br2 stoichiometric limit",
                "theoretical_chemical_max_kg": safe_float(curr.theoretical_chemical_max)
            },
            "outputs": {
                "produced_bromine_kg": safe_float(curr.produced_bromine_recorded),
                "produced_recovery_pct": safe_float(curr.production_recovery_pct),
                "effluent_loss_kg": safe_float(curr.effluent_loss_recorded),
                "effluent_loss_pct": safe_float(curr.effluent_loss_pct),
                "unaccounted_bromine_kg": safe_float(curr.unaccounted_bromine),
                "unaccounted_loss_pct": safe_float(curr.unaccounted_loss_pct),
                "mass_balance_closure_pct": safe_float(curr.mass_balance_closure_pct)
            },
            "validation": {
                "is_mass_balance_valid": bool(curr.is_mass_balance_valid),
                "closure_status": curr.closure_status,
                "data_quality_status": curr.data_quality_status,
                "is_high_recovery_anomaly": bool(curr.is_high_recovery_anomaly),
                "is_possible_inventory_carryover": bool(curr.is_possible_inventory_carryover),
                "validation_notes": curr.validation_notes,
                "calculation_version": curr.calculation_version
            }
        },
        "three_shift_window": {
            "previous_shift": format_shift_node(prev_shift),
            "current_shift": format_shift_node(curr),
            "next_shift": format_shift_node(next_shift)
        }
    }
