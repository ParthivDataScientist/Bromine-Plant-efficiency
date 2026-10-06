"""
run_batch_scoring.py — Batch scoring script for recent production shifts.
"""

import sys
import os
import argparse
import pandas as pd

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
if os.path.join(ROOT_DIR, "src") not in sys.path:
    sys.path.insert(0, os.path.join(ROOT_DIR, "src"))

from bromine_efficiency.models.predict import predict_bromine_production
from bromine_efficiency.utils.logging import logger

def main():
    parser = argparse.ArgumentParser(description="Batch score plant operational shifts.")
    parser.add_argument("--plant", type=str, default="S-3")
    parser.add_argument("--gpl", type=float, default=0.30)
    parser.add_argument("--avail", type=float, default=1800.0)
    parser.add_argument("--vol", type=float, default=6000.0)
    args = parser.parse_args()

    payload = {
        "plant_id": args.plant,
        "bittern_gpl": args.gpl,
        "available_bromine": args.avail,
        "bittern_consumption": args.vol,
        "month": 5,
        "shift_num": 1
    }

    logger.info(f"Running batch score for Plant {args.plant}...")
    res = predict_bromine_production(payload)

    print("\n" + "=" * 50)
    print(f"BATCH SCORING RESULT ({args.plant})")
    print("=" * 50)
    print(f"Predicted Bromine:   {res['predicted_bromine_kg']} kg")
    print(f"Predicted Recovery:  {res['predicted_recovery_pct']}%")
    print(f"95% Confidence Band: [{res['confidence_interval_95']['lower_kg']} to {res['confidence_interval_95']['upper_kg']}] kg")
    print(f"Model Artifact:      {res['model_artifact']}")
    print("=" * 50 + "\n")

if __name__ == "__main__":
    main()
