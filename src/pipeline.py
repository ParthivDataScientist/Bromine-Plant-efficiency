import os
import glob
import shutil
import logging
from concurrent.futures import ThreadPoolExecutor, as_completed
from src.database import DatabaseManager
from src.parser import PlantDataParser

logger = logging.getLogger("Bromine-Pipeline")

import os
import glob
import shutil
import logging
import pandas as pd
from concurrent.futures import ThreadPoolExecutor, as_completed
from sqlalchemy import text
from src.database import DatabaseManager
from src.parser import PlantDataParser

logger = logging.getLogger("Bromine-Pipeline")

class DataPipeline:
    """Orchestrates high-performance bulk files ingestion, database writes, and asynchronous file archiving."""

    def __init__(self, db_manager: DatabaseManager, raw_dir: str, processed_dir: str, max_workers: int = 32, batch_size: int = 150):
        self.db_manager = db_manager
        self.raw_dir = raw_dir
        self.processed_dir = processed_dir
        self.max_workers = max_workers
        self.batch_size = batch_size

    def _parse_file(self, fpath: str):
        rel_path = os.path.relpath(fpath, self.raw_dir)
        try:
            parser = PlantDataParser(fpath)
            data = parser.parse()
            return True, fpath, rel_path, data, None
        except Exception as e:
            return False, fpath, rel_path, None, str(e)

    def _fast_move_file(self, src: str, dst: str):
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        try:
            if os.path.exists(dst):
                os.remove(dst)
            os.replace(src, dst)
        except Exception:
            try:
                shutil.move(src, dst)
            except Exception:
                pass

    def run(self):
        """Executes the data pipeline in hyper-fast parallel batch mode."""
        self.db_manager.initialize_database()

        # Direct shallow scan of plant folders for maximum speed on network shares
        logger.info(f"Scanning {self.raw_dir} for raw Excel files...")
        raw_files = []
        for root, _, filenames in os.walk(self.raw_dir):
            for fname in filenames:
                if fname.lower().endswith(('.xls', '.xlsx')):
                    raw_files.append(os.path.join(root, fname))

        total_files = len(raw_files)
        if total_files == 0:
            logger.info("No raw files found to process. Database is up to date.")
            return

        logger.info(f"Found {total_files} files to process. Starting hyper-fast batch ingestion ({self.max_workers} threads, batch size {self.batch_size})...")

        all_ts_cols = [
            'plant_id', 'date', 'shift', 'time', 'bittern_flow', 'bittern_pres', 'chlorine_flow',
            'chlorine_pres', 'water_flow', 'water_pres', 'so2_flow', 'so2_pres', 'sulphur_flow',
            'circulation_pressure_ab1_top', 'circulation_pressure_ab1_mid', 'circulation_pressure_ab1_botm',
            'circulation_pressure_ab2_top', 'circulation_pressure_ab2_mid', 'circulation_pressure_ab2_botm',
            'ph_1', 'ph_2', 'air_pressure', 'vibration_indicator', 'manometer_suction_pressure',
            'manometer_discharge_pressure', 'manometer_ducting_pressure', 'acid_flow', 'bittern_temp',
            'bittern_pump_rpm', 'bittern_pump_current', 'blower_rpm', 'blower_current', 'ph_3'
        ]

        processed_count = 0
        fail_count = 0
        mover_executor = ThreadPoolExecutor(max_workers=32)

        for chunk_start in range(0, total_files, self.batch_size):
            chunk_files = raw_files[chunk_start:chunk_start + self.batch_size]

            parsed_results = []
            with ThreadPoolExecutor(max_workers=self.max_workers) as parse_pool:
                futures = [parse_pool.submit(self._parse_file, f) for f in chunk_files]
                for f in as_completed(futures):
                    parsed_results.append(f.result())

            valid_items = [res for res in parsed_results if res[0]]
            fails = [res for res in parsed_results if not res[0]]
            fail_count += len(fails)

            for f in fails:
                logger.error(f"Failed to parse {f[2]}: {f[4]}")

            if not valid_items:
                continue

            ts_dfs = []
            sum_dfs = []
            clear_tuples = set()
            success_files = []

            for _, fpath, rel_path, data, _ in valid_items:
                clear_tuples.add((data['plant_id'], str(data['date']), str(data['shift'])))
                if not data['time_series'].empty:
                    ts_dfs.append(data['time_series'])
                if not data['summary'].empty:
                    sum_dfs.append(data['summary'])
                dest_fpath = os.path.join(self.processed_dir, rel_path)
                success_files.append((fpath, dest_fpath))

            # Bulk Database Operations
            try:
                with self.db_manager.get_connection() as conn:
                    for plant_id, dt_str, sh_str in clear_tuples:
                        self.db_manager.clear_existing_records(conn, plant_id, dt_str, sh_str)

                    if ts_dfs:
                        combined_ts = pd.concat([df for df in ts_dfs if not df.empty], ignore_index=True)
                        for col in all_ts_cols:
                            if col not in combined_ts.columns:
                                combined_ts[col] = None
                        combined_ts = combined_ts[all_ts_cols]
                        combined_ts.to_sql('plant', conn, if_exists='append', index=False, method='multi', chunksize=3000)

                    if sum_dfs:
                        combined_sum = pd.concat([df for df in sum_dfs if not df.empty], ignore_index=True)
                        combined_sum.to_sql('plant_summary', conn, if_exists='append', index=False, method='multi', chunksize=1000)

                # Async Archiving
                for fpath, dest_fpath in success_files:
                    mover_executor.submit(self._fast_move_file, fpath, dest_fpath)

                processed_count += len(valid_items)
                logger.info(f"⚡ [{processed_count}/{total_files}] Bulk Ingested & Archived {len(valid_items)} files.")
                sys.stdout.flush()

            except Exception as e:
                logger.error(f"Error during bulk DB transaction: {e}", exc_info=True)

        mover_executor.shutdown(wait=True)
        logger.info(f"🎉 Pipeline Ingestion Complete. Success: {processed_count}, Failed: {fail_count} out of {total_files} files.")


