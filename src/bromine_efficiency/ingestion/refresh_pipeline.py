"""
refresh_pipeline.py — Non-Destructive Ingestion and Data Quality Pipeline
Scans data/raw/ immutably, validates entries, updates MySQL/SQLite, and produces data quality reports.
"""

import os
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
import pandas as pd
from sqlalchemy import text

from bromine_efficiency.utils.config import get_settings
from bromine_efficiency.utils.logging import logger
from bromine_efficiency.ingestion.connectors import connector
from bromine_efficiency.ingestion.loaders import DCSFileLoader

class IngestionPipeline:
    """Orchestrates non-destructive data ingestion and quality reporting."""

    def __init__(self, raw_dir: Optional[str] = None, processed_dir: Optional[str] = None):
        self.settings = get_settings()
        self.raw_dir = raw_dir or os.path.join(self.settings.root_dir, "data", "raw")
        # Support fallback to capitalized Data/Raw if lowercase does not exist yet
        if not os.path.exists(self.raw_dir):
            cap_dir = os.path.join(self.settings.root_dir, "Data", "Raw")
            if os.path.exists(cap_dir):
                self.raw_dir = cap_dir

        self.processed_dir = processed_dir or os.path.join(self.settings.root_dir, "data", "processed")
        os.makedirs(self.processed_dir, exist_ok=True)

    def scan_raw_files(self) -> List[str]:
        """Finds all raw Excel files without altering or moving any file."""
        found_files = []
        if not os.path.exists(self.raw_dir):
            logger.warning(f"Raw directory does not exist: {self.raw_dir}")
            return found_files

        for root, dirs, files in os.walk(self.raw_dir):
            for file in files:
                if file.lower().endswith(('.xlsx', '.xls')) and not file.startswith('~$'):
                    found_files.append(os.path.join(root, file))
        return sorted(found_files)

    def run(self, target_folder: Optional[str] = None, dry_run: bool = False) -> Dict[str, Any]:
        """
        Executes ingestion on raw files, strictly keeping source files immutable.
        """
        engine = connector.get_engine()
        connector.initialize_schema(engine)

        files = self.scan_raw_files()
        if target_folder:
            files = [f for f in files if target_folder.lower() in f.lower()]

        report = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "total_files_found": len(files),
            "files_processed": 0,
            "files_rejected": 0,
            "ts_rows_ingested": 0,
            "summary_rows_ingested": 0,
            "rejections": []
        }

        logger.info(f"Starting non-destructive ingestion. Found {len(files)} raw files.")

        for fpath in files:
            try:
                loader = DCSFileLoader(fpath)
                data = loader.load()

                plant_id = data["plant_id"]
                dt = data["date"]
                shift = data["shift"]
                df_ts: pd.DataFrame = data["time_series"]
                summary: Dict[str, Any] = data["summary"]

                if not dry_run:
                    with engine.begin() as conn:
                        # Clear existing shift records to prevent duplicates idempotently
                        conn.execute(
                            text("DELETE FROM plant WHERE plant_id = :p AND date = :d AND shift = :s"),
                            {"p": plant_id, "d": dt, "s": shift}
                        )
                        conn.execute(
                            text("DELETE FROM plant_summary WHERE plant_id = :p AND date = :d AND shift = :s"),
                            {"p": plant_id, "d": dt, "s": shift}
                        )

                        # Insert time series
                        if not df_ts.empty:
                            df_ts.to_sql("plant", conn, if_exists="append", index=False)
                            report["ts_rows_ingested"] += len(df_ts)

                        # Insert summary
                        df_sum = pd.DataFrame([summary])
                        df_sum.to_sql("plant_summary", conn, if_exists="append", index=False)
                        report["summary_rows_ingested"] += 1

                report["files_processed"] += 1

            except Exception as e:
                report["files_rejected"] += 1
                report["rejections"].append({"file": os.path.basename(fpath), "error": str(e)})
                logger.error(f"Error ingesting file {fpath}: {e}")

        logger.info(
            f"Ingestion complete: {report['files_processed']} processed, "
            f"{report['files_rejected']} rejected. Source files preserved unchanged."
        )
        return report
