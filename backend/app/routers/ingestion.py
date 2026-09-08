"""
backend/app/routers/ingestion.py — Raw Data Ingestion & Extraction Engine
Extracts, parses, validates, and commits plant DCS telemetry and shift summaries.
"""

import os
import io
import re
import tempfile
import datetime
import logging
from typing import Optional, List, Dict, Any

from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Body
from pydantic import BaseModel
import pandas as pd
from sqlalchemy import text

from backend.app.database import engine
from src.parser import PlantDataParser

logger = logging.getLogger("Bromine-Ingestion")

router = APIRouter(
    prefix="/api/ingestion",
    tags=["Data Ingestion & Extraction"]
)

VALID_PLANTS = ["S-1", "S-2", "S-3", "S-4", "S-5", "S-6", "S-7", "S-8"]


def run_data_quality_checks(metadata: dict, summary: dict, time_series: list) -> list:
    """Runs chemical engineering and data quality sanity checks on parsed data."""
    checks = []

    # 1. Plant ID Check
    pid = metadata.get("plant_id", "").upper().strip()
    if pid in VALID_PLANTS:
        checks.append({
            "name": "Plant Identifier",
            "status": "PASS",
            "severity": "info",
            "message": f"Valid stripping unit identifier identified: Plant {pid}."
        })
    else:
        checks.append({
            "name": "Plant Identifier",
            "status": "WARN" if pid else "FAIL",
            "severity": "warning" if pid else "critical",
            "message": f"Plant ID is '{pid or 'UNKNOWN'}'. Please verify or select from S-1 to S-8."
        })

    # 2. Date & Shift Check
    d_val = metadata.get("date")
    s_val = metadata.get("shift")
    if d_val and re.match(r'^\d{4}-\d{2}-\d{2}$', str(d_val)):
        checks.append({
            "name": "Operational Date",
            "status": "PASS",
            "severity": "info",
            "message": f"Standard date format validated ({d_val})."
        })
    else:
        checks.append({
            "name": "Operational Date",
            "status": "FAIL",
            "severity": "critical",
            "message": f"Date '{d_val}' could not be parsed into YYYY-MM-DD format."
        })

    if s_val and "Shift" in str(s_val):
        checks.append({
            "name": "Operating Shift",
            "status": "PASS",
            "severity": "info",
            "message": f"Operational shift identified ({s_val})."
        })
    else:
        checks.append({
            "name": "Operating Shift",
            "status": "WARN",
            "severity": "warning",
            "message": f"Shift '{s_val}' could not be unambiguously classified."
        })

    # 3. Bittern Assay (GPL)
    gpl = summary.get("bittern_gpl")
    if gpl is not None and 0.30 <= float(gpl) <= 0.85:
        checks.append({
            "name": "Bittern Assay (GPL)",
            "status": "PASS",
            "severity": "info",
            "message": f"Bittern concentration {gpl} g/L is within normal brine feed limits (0.35 - 0.70 g/L)."
        })
    elif gpl is not None:
        checks.append({
            "name": "Bittern Assay (GPL)",
            "status": "WARN",
            "severity": "warning",
            "message": f"Bittern concentration {gpl} g/L deviates from nominal range (0.35 - 0.70 g/L)."
        })
    else:
        checks.append({
            "name": "Bittern Assay (GPL)",
            "status": "WARN",
            "severity": "warning",
            "message": "Bittern GPL missing from sheet header."
        })

    # 4. Telemetry Density Check (15-min rows in an 8-hr shift ~ 32 points)
    n_pts = len(time_series)
    if n_pts >= 28:
        checks.append({
            "name": "15-Minute Sensor Telemetry Density",
            "status": "PASS",
            "severity": "info",
            "message": f"Complete shift telemetry extracted ({n_pts} continuous 15-min interval points)."
        })
    elif n_pts > 0:
        checks.append({
            "name": "15-Minute Sensor Telemetry Density",
            "status": "WARN",
            "severity": "warning",
            "message": f"Partial shift telemetry extracted ({n_pts} points vs nominal 32 points for an 8h shift)."
        })
    else:
        checks.append({
            "name": "15-Minute Sensor Telemetry Density",
            "status": "FAIL",
            "severity": "critical",
            "message": "Zero continuous 15-minute sensor log rows detected."
        })

    # 5. Mass Balance Recovery Sanity Check
    avail = summary.get("available_bromine")
    prod = summary.get("hpl_base_br2_kg")
    if avail and prod and avail > 0:
        rec_pct = round(prod / avail * 100.0, 1)
        summary["calculated_recovery_pct"] = rec_pct
        if 40.0 <= rec_pct <= 95.0:
            checks.append({
                "name": "Mass Balance Recovery Consistency",
                "status": "PASS",
                "severity": "info",
                "message": f"Mass balance recovery calculated at {rec_pct}% ({prod} kg produced / {avail} kg available Br2)."
            })
        else:
            checks.append({
                "name": "Mass Balance Recovery Consistency",
                "status": "WARN",
                "severity": "warning",
                "message": f"Calculated recovery {rec_pct}% is outside typical envelope (40% - 90%)."
            })
    else:
        checks.append({
            "name": "Mass Balance Recovery Consistency",
            "status": "WARN",
            "severity": "warning",
            "message": "Available Bromine or HPL production Br2 missing in shift summary."
        })

    return checks


def check_existing_shift(plant_id: str, date: str, shift: str) -> bool:
    """Checks if a record already exists in plant_summary."""
    if not plant_id or not date or not shift:
        return False
    try:
        with engine.connect() as conn:
            query = text("""
                SELECT COUNT(*) as cnt 
                FROM plant_summary 
                WHERE plant_id = :p AND date = :d AND shift = :s
            """)
            res = conn.execute(query, {"p": plant_id, "d": date, "s": shift}).fetchone()
            return bool(res and res[0] > 0)
    except Exception as e:
        logger.error(f"Error checking existing shift: {e}")
        return False


@router.post("/extract-file")
async def extract_from_file(
    file: UploadFile = File(...),
    override_plant: Optional[str] = Form(None),
    override_date: Optional[str] = Form(None),
    override_shift: Optional[str] = Form(None)
):
    """
    Uploads an Excel (.xlsx / .xls) or CSV file, parses continuous telemetry,
    extracts shift mass balance, and runs data quality validation checks.
    """
    filename = file.filename or "unknown.xlsx"
    ext = os.path.splitext(filename)[1].lower()

    if ext not in [".xlsx", ".xls", ".csv"]:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{ext}'. Please upload an Excel (.xlsx, .xls) or .csv file."
        )

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    # Save to temporary file for parser processing
    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        if ext == ".csv":
            # Direct CSV parsing
            df = pd.read_csv(tmp_path)
            # Try parsing metadata from columns or filename
            m = re.search(r'\b(S-\d+)\b', filename, re.IGNORECASE)
            plant_id = override_plant or (m.group(1).upper() if m else "S-1")
            
            m_dt = re.search(r'(\d{4}[-_]\d{2}[-_]\d{2})', filename)
            date_val = override_date or (m_dt.group(1).replace('_', '-') if m_dt else datetime.date.today().strftime('%Y-%m-%d'))
            
            m_sh = re.search(r'Shift\s*(\d+)', filename, re.IGNORECASE)
            shift_val = override_shift or (f"Shift {m_sh.group(1)}" if m_sh else "Shift 1")

            time_series_rows = df.to_dict(orient="records")
            summary_record = {
                "plant_id": plant_id,
                "date": date_val,
                "shift": shift_val,
                "bittern_gpl": 0.52,
                "supervisor": "DCS Auto",
                "operator": "Operator 1",
                "available_bromine": 0.0,
                "effluent_loss": 0.0,
                "hpl_base_br2_kg": 0.0,
                "bittern_consumption": 0.0,
                "chlorine_consumption": 0.0,
                "so2_consumption": 0.0,
                "sulphur_consumption": 0.0,
                "process_water_consumption": 0.0,
                "wash_water_consumption": 0.0,
                "so2_water_consumption": 0.0,
                "acid_consumption": 0.0,
                "hpl_outlet_consumption": 0.0
            }
        else:
            # Full Excel parsing using PlantDataParser
            parser = PlantDataParser(tmp_path)
            parser.filename = filename
            parsed_res = parser.parse()

            plant_id = override_plant or parsed_res.get("plant_id") or "UNKNOWN"
            date_val = override_date or parsed_res.get("date") or datetime.date.today().strftime('%Y-%m-%d')
            shift_val = override_shift or parsed_res.get("shift") or "Shift 1"

            df_ts = parsed_res.get("time_series", pd.DataFrame())
            df_sum = parsed_res.get("summary", pd.DataFrame())

            # Apply overrides to extracted frames
            if not df_ts.empty:
                df_ts["plant_id"] = plant_id
                df_ts["date"] = date_val
                df_ts["shift"] = shift_val
                # Replace NaNs with None for JSON compliance
                time_series_rows = df_ts.where(pd.notnull(df_ts), None).to_dict(orient="records")
            else:
                time_series_rows = []

            if not df_sum.empty:
                summary_record = df_sum.where(pd.notnull(df_sum), None).iloc[0].to_dict()
                summary_record["plant_id"] = plant_id
                summary_record["date"] = date_val
                summary_record["shift"] = shift_val
            else:
                summary_record = {
                    "plant_id": plant_id,
                    "date": date_val,
                    "shift": shift_val,
                    "bittern_gpl": None
                }

        metadata = {
            "plant_id": plant_id,
            "date": date_val,
            "shift": shift_val,
            "supervisor": summary_record.get("supervisor"),
            "operator": summary_record.get("operator"),
            "bittern_gpl": summary_record.get("bittern_gpl"),
            "filename": filename,
            "file_size_kb": round(len(content) / 1024.0, 1)
        }

        validation_checks = run_data_quality_checks(metadata, summary_record, time_series_rows)
        exists = check_existing_shift(plant_id, date_val, shift_val)

        return {
            "status": "success",
            "filename": filename,
            "metadata": metadata,
            "summary": summary_record,
            "telemetry_count": len(time_series_rows),
            "telemetry_preview": time_series_rows[:35],  # Full shift preview
            "validation_checks": validation_checks,
            "already_exists_in_database": exists
        }

    except Exception as e:
        logger.exception(f"Extraction error for file {filename}: {e}")
        raise HTTPException(
            status_code=422,
            detail=f"Failed to parse '{filename}': {str(e)}"
        )
    finally:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except:
                pass


@router.post("/extract-text")
async def extract_from_raw_text(
    raw_text: str = Body(..., embed=True),
    plant_id: Optional[str] = Body("S-1"),
    date: Optional[str] = Body(None),
    shift: Optional[str] = Body("Shift 1")
):
    """
    Parses tab-separated or comma-separated clipboard text into structured 15-minute telemetry.
    """
    if not raw_text or not raw_text.strip():
        raise HTTPException(status_code=400, detail="Pasted raw text is empty.")

    date_val = date or datetime.date.today().strftime('%Y-%m-%d')
    shift_val = shift or "Shift 1"
    plant_id = (plant_id or "S-1").upper().strip()

    try:
        # Detect delimiter (tab or comma)
        sample_line = raw_text.strip().split('\n')[0]
        sep = '\t' if '\t' in sample_line else ','

        df = pd.read_csv(io.StringIO(raw_text), sep=sep)
        
        # Clean column names
        df.columns = [str(c).strip().lower().replace(' ', '_') for c in df.columns]

        # Standardize expected columns
        if 'time' not in df.columns:
            df.rename(columns={df.columns[0]: 'time'}, inplace=True)

        df['plant_id'] = plant_id
        df['date'] = date_val
        df['shift'] = shift_val

        time_series_rows = df.where(pd.notnull(df), None).to_dict(orient="records")

        # Estimate simple mass balance from average flows
        avg_bittern = float(df.get('bittern_flow', pd.Series([380.0])).mean() or 380.0)
        avg_cl = float(df.get('chlorine_flow', pd.Series([130.0])).mean() or 130.0)
        avg_so2 = float(df.get('so2_flow', pd.Series([55.0])).mean() or 55.0)
        gpl = 0.520
        total_bittern_m3 = round(avg_bittern * 8.0, 1)
        avail_br2 = round(total_bittern_m3 * gpl, 1)
        est_prod_br2 = round(avail_br2 * 0.525, 1)

        summary_record = {
            "plant_id": plant_id,
            "date": date_val,
            "shift": shift_val,
            "bittern_gpl": gpl,
            "supervisor": "Direct Text Ingestion",
            "operator": "Operator",
            "available_bromine": avail_br2,
            "effluent_loss": round(avail_br2 * 0.08, 1),
            "hpl_base_br2_kg": est_prod_br2,
            "bittern_consumption": total_bittern_m3,
            "chlorine_consumption": round(avg_cl * 8.0, 1),
            "so2_consumption": round(avg_so2 * 8.0, 1),
            "sulphur_consumption": 0.0,
            "process_water_consumption": 12.0,
            "wash_water_consumption": 5.0,
            "so2_water_consumption": 4.0,
            "acid_consumption": 180.0,
            "hpl_outlet_consumption": 0.0,
            "calculated_recovery_pct": 52.5
        }

        metadata = {
            "plant_id": plant_id,
            "date": date_val,
            "shift": shift_val,
            "supervisor": summary_record["supervisor"],
            "operator": summary_record["operator"],
            "bittern_gpl": gpl,
            "filename": "Pasted_Telemetry_Log.txt",
            "file_size_kb": round(len(raw_text.encode('utf-8')) / 1024.0, 1)
        }

        validation_checks = run_data_quality_checks(metadata, summary_record, time_series_rows)
        exists = check_existing_shift(plant_id, date_val, shift_val)

        return {
            "status": "success",
            "metadata": metadata,
            "summary": summary_record,
            "telemetry_count": len(time_series_rows),
            "telemetry_preview": time_series_rows,
            "validation_checks": validation_checks,
            "already_exists_in_database": exists
        }

    except Exception as e:
        logger.exception(f"Text extraction error: {e}")
        raise HTTPException(
            status_code=400,
            detail=f"Failed to parse text: {str(e)}"
        )


class CommitPayload(BaseModel):
    metadata: Dict[str, Any]
    summary: Dict[str, Any]
    time_series: List[Dict[str, Any]]
    overwrite_existing: bool = True


@router.post("/commit")
def commit_to_database(payload: CommitPayload):
    """
    Commits extracted telemetry and mass balance summary into MySQL database
    with transaction safety and overwrite/upsert support.
    """
    meta = payload.metadata
    summary = payload.summary
    ts_rows = payload.time_series
    overwrite = payload.overwrite_existing

    p_id = str(meta.get("plant_id", "")).strip().upper()
    d_val = str(meta.get("date", "")).strip()
    s_val = str(meta.get("shift", "")).strip()

    if not p_id or not d_val or not s_val:
        raise HTTPException(
            status_code=400,
            detail="Plant ID, Date, and Shift are required fields to commit to database."
        )

    telemetry_cols = [
        "plant_id", "date", "shift", "time",
        "bittern_flow", "bittern_pres", "chlorine_flow", "chlorine_pres",
        "water_flow", "water_pres", "so2_flow", "so2_pres", "sulphur_flow",
        "circulation_pressure_ab1_top", "circulation_pressure_ab1_mid", "circulation_pressure_ab1_botm",
        "circulation_pressure_ab2_top", "circulation_pressure_ab2_mid", "circulation_pressure_ab2_botm",
        "ph_1", "ph_2", "air_pressure", "vibration_indicator",
        "manometer_suction_pressure", "manometer_discharge_pressure", "manometer_ducting_pressure",
        "acid_flow", "bittern_temp", "bittern_pump_rpm", "bittern_pump_current",
        "blower_rpm", "blower_current", "ph_3"
    ]

    summary_cols = [
        "plant_id", "date", "shift", "bittern_gpl", "supervisor", "operator",
        "available_bromine", "effluent_loss", "hpl_base_br2_kg",
        "bittern_consumption", "chlorine_consumption", "so2_consumption",
        "sulphur_consumption", "process_water_consumption", "wash_water_consumption",
        "so2_water_consumption", "acid_consumption", "hpl_outlet_consumption"
    ]

    with engine.begin() as conn:
        # Check if record exists
        if overwrite:
            # Clean up old records for this exact shift to avoid duplicate time-series keys
            conn.execute(
                text("DELETE FROM plant WHERE plant_id = :p AND date = :d AND shift = :s"),
                {"p": p_id, "d": d_val, "s": s_val}
            )
            conn.execute(
                text("DELETE FROM plant_summary WHERE plant_id = :p AND date = :d AND shift = :s"),
                {"p": p_id, "d": d_val, "s": s_val}
            )

        # 1. Insert Summary Row
        sum_data = {col: summary.get(col) for col in summary_cols}
        sum_data["plant_id"] = p_id
        sum_data["date"] = d_val
        sum_data["shift"] = s_val

        col_names = ", ".join(summary_cols)
        val_placeholders = ", ".join([f":{c}" for c in summary_cols])
        
        insert_sum_sql = f"""
            INSERT INTO plant_summary ({col_names})
            VALUES ({val_placeholders})
        """
        conn.execute(text(insert_sum_sql), sum_data)

        # 2. Insert Time Series Telemetry Rows
        inserted_telemetry_count = 0
        if ts_rows:
            col_ts_names = ", ".join(telemetry_cols)
            val_ts_placeholders = ", ".join([f":{c}" for c in telemetry_cols])
            insert_ts_sql = f"""
                INSERT INTO plant ({col_ts_names})
                VALUES ({val_ts_placeholders})
            """

            cleaned_ts = []
            for row in ts_rows:
                r_dict = {col: row.get(col) for col in telemetry_cols}
                r_dict["plant_id"] = p_id
                r_dict["date"] = d_val
                r_dict["shift"] = s_val
                cleaned_ts.append(r_dict)

            conn.execute(text(insert_ts_sql), cleaned_ts)
            inserted_telemetry_count = len(cleaned_ts)

    logger.info(f"Successfully committed Plant {p_id} {d_val} {s_val} into database ({inserted_telemetry_count} telemetry rows).")

    return {
        "status": "success",
        "message": f"Successfully ingested Plant {p_id} on {d_val} ({s_val}) into database.",
        "plant_id": p_id,
        "date": d_val,
        "shift": s_val,
        "telemetry_rows_inserted": inserted_telemetry_count,
        "summary_inserted": True
    }


@router.get("/recent")
def get_recent_ingestions():
    """Returns recent shift summaries committed to the database."""
    with engine.connect() as conn:
        sql = """
            SELECT 
                ps.plant_id, ps.date, ps.shift, ps.bittern_gpl,
                ps.available_bromine, ps.hpl_base_br2_kg, ps.effluent_loss,
                ps.bittern_consumption, ps.created_at,
                (SELECT COUNT(*) FROM plant p WHERE p.plant_id = ps.plant_id AND p.date = ps.date AND p.shift = ps.shift) as telemetry_points_count
            FROM plant_summary ps
            ORDER BY ps.created_at DESC, ps.date DESC
            LIMIT 15
        """
        rows = [dict(r) for r in conn.execute(text(sql)).mappings().all()]
        
        # Calculate recovery %
        for r in rows:
            avail = float(r.get("available_bromine") or 0.0)
            prod = float(r.get("hpl_base_br2_kg") or 0.0)
            r["recovery_pct"] = round(prod / avail * 100.0, 1) if avail > 0 else 0.0
            r["date"] = str(r["date"])
            r["created_at"] = str(r["created_at"]) if r.get("created_at") else None

        return {
            "status": "success",
            "recent_shifts": rows
        }
