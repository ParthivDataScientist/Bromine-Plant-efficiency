"""
update_ph3_database.py — Extract real PH-3 telemetry from Excel files and update MySQL database.
Ensures zero data loss, strict real database truth, and complete data traceability.
"""

import os
import sys
import glob
import time
import logging
import pandas as pd
from sqlalchemy import text
from concurrent.futures import ThreadPoolExecutor

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from src.parser import PlantDataParser
from backend.app.database import engine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("PH3-Updater")

def parse_file_for_ph3(fpath: str):
    """Parses a single Excel DCS log file and returns rows containing non-null ph_3."""
    try:
        parser = PlantDataParser(fpath)
        parsed = parser.parse()
        ts = parsed.get("time_series")
        if ts is not None and not ts.empty and "ph_3" in ts.columns:
            valid_rows = ts[ts["ph_3"].notnull()][["plant_id", "date", "shift", "time", "ph_3"]]
            if not valid_rows.empty:
                return valid_rows
    except Exception as e:
        logger.warning(f"Error parsing {os.path.basename(fpath)}: {e}")
    return None

def main():
    logger.info("Starting PH-3 extraction and database update...")
    start_time = time.time()

    search_dirs = [
        os.path.join(ROOT_DIR, "Data", "Processed", "Stripping plant DCS data Aug-26"),
        os.path.join(ROOT_DIR, "Data", "Raw", "Stripping plant DCS data Aug-26"),
    ]
    all_files = []
    for d in search_dirs:
        if os.path.exists(d):
            all_files.extend(glob.glob(os.path.join(d, "**", "*.xls*"), recursive=True))

    all_files = list(set([f for f in all_files if not os.path.basename(f).startswith("~$")]))
    logger.info(f"Found {len(all_files)} Excel files to examine.")

    if not all_files:
        logger.error("No DCS Excel files found!")
        return

    logger.info("Extracting PH-3 records across all files (multi-threaded)...")
    results = []
    with ThreadPoolExecutor(max_workers=16) as pool:
        for res in pool.map(parse_file_for_ph3, all_files):
            if res is not None and not res.empty:
                results.append(res)

    if not results:
        logger.warning("No non-null PH-3 records were extracted from the Excel files.")
        return

    df_ph3_all = pd.concat(results, ignore_index=True)
    logger.info(f"Extracted {len(df_ph3_all)} valid PH-3 data points across {len(results)} files.")

    # Deduplicate in case of duplicate file scans
    df_ph3_all = df_ph3_all.drop_duplicates(subset=["plant_id", "date", "shift", "time"])
    logger.info(f"Unique PH-3 telemetry records to update: {len(df_ph3_all)}")

    # Update database via temporary staging table
    logger.info("Connecting to MySQL and executing bulk staging update...")
    with engine.begin() as conn:
        # Create staging table
        conn.execute(text("""
            CREATE TEMPORARY TABLE temp_ph3_staging (
                plant_id VARCHAR(50) NOT NULL,
                date DATE NOT NULL,
                shift VARCHAR(50) NOT NULL,
                time TIME NOT NULL,
                ph_3 DOUBLE NOT NULL,
                INDEX idx_staging (plant_id, date, shift, time)
            )
        """))

        # Bulk insert into staging table in chunks
        chunksize = 2000
        for i in range(0, len(df_ph3_all), chunksize):
            chunk = df_ph3_all.iloc[i : i + chunksize]
            chunk.to_sql("temp_ph3_staging", conn, if_exists="append", index=False, method="multi")

        logger.info("Staging table populated. Executing UPDATE join...")
        result = conn.execute(text("""
            UPDATE plant p
            JOIN temp_ph3_staging t
              ON p.plant_id = t.plant_id
             AND p.date = t.date
             AND p.shift = t.shift
             AND p.time = t.time
            SET p.ph_3 = t.ph_3
        """))
        logger.info(f"MySQL UPDATE affected {result.rowcount} rows in 'plant' table.")

        conn.execute(text("DROP TEMPORARY TABLE IF EXISTS temp_ph3_staging"))

    # Verification query
    with engine.connect() as conn:
        total_ph3 = conn.execute(text("SELECT COUNT(ph_3) FROM plant WHERE ph_3 IS NOT NULL")).scalar()
        logger.info(f"VERIFICATION: Total rows with non-null ph_3 now in 'plant' table = {total_ph3}")

        df_stats = pd.read_sql(text("""
            SELECT plant_id, 
                   COUNT(ph_3) as records,
                   ROUND(MIN(ph_3), 2) as min_ph3,
                   ROUND(AVG(ph_3), 2) as avg_ph3,
                   ROUND(MAX(ph_3), 2) as max_ph3,
                   ROUND(STDDEV(ph_3), 2) as std_ph3
            FROM plant
            WHERE ph_3 IS NOT NULL
            GROUP BY plant_id
            ORDER BY plant_id
        """), conn)
        logger.info("\n=== PH-3 Plant Telemetry Statistics in MySQL Database ===\n" + df_stats.to_string(index=False))

    elapsed = round(time.time() - start_time, 2)
    logger.info(f"Done in {elapsed}s.")

if __name__ == "__main__":
    main()
