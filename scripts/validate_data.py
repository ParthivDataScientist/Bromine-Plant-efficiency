"""
validate_data.py — CLI to audit and ingest raw plant files non-destructively.
"""

import sys
import os
import argparse
import json

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
if os.path.join(ROOT_DIR, "src") not in sys.path:
    sys.path.insert(0, os.path.join(ROOT_DIR, "src"))

from bromine_efficiency.ingestion.refresh_pipeline import IngestionPipeline
from bromine_efficiency.utils.logging import logger

def main():
    parser = argparse.ArgumentParser(description="Validate and ingest raw plant telemetry.")
    parser.add_argument("--commit", action="store_true", help="Commit records to database (default is dry-run validation)")
    parser.add_argument("--target", type=str, default=None, help="Target subdirectory within raw data folder")
    args = parser.parse_args()

    pipeline = IngestionPipeline()
    dry_run = not args.commit

    logger.info(f"Starting data validation {'(DRY RUN - Read Only)' if dry_run else '(COMMIT MODE)'}...")
    report = pipeline.run(target_folder=args.target, dry_run=dry_run)

    print("\n" + "=" * 60)
    print("DATA QUALITY AUDIT & REFRESH REPORT")
    print("=" * 60)
    print(json.dumps(report, indent=2))
    print("=" * 60)
    print("Source files in data/raw/ remain strictly untouched and immutable.\n")

if __name__ == "__main__":
    main()
