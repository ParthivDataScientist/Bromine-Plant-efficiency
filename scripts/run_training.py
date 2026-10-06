"""
run_training.py — CLI to execute reproducible model training and validation.
"""

import sys
import os
import argparse

# Add project root to sys.path
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
if os.path.join(ROOT_DIR, "src") not in sys.path:
    sys.path.insert(0, os.path.join(ROOT_DIR, "src"))

from bromine_efficiency.models.train import train_production_model
from bromine_efficiency.utils.logging import logger

def main():
    parser = argparse.ArgumentParser(description="Train and validate Bromine efficiency models.")
    parser.add_argument("--model", type=str, default="random_forest", choices=["random_forest", "baseline_linear"])
    parser.add_argument("--version", type=str, default="v2.1")
    parser.add_argument("--splits", type=int, default=3)
    args = parser.parse_args()

    logger.info(f"Initiating training run for {args.model} ({args.version})...")
    result = train_production_model(model_type=args.model, version=args.version, n_splits=args.splits)

    print("\n" + "=" * 60)
    print("TRAINING RUN SUMMARY")
    print("=" * 60)
    print(f"Status:          {result['status']}")
    if result["status"] == "SUCCESS":
        print(f"Model Artifact:  {result['artifact_path']}")
        print(f"Approval Status: {result['approval_status']}")
        print(f"R2 Score:        {result['overall_metrics']['r2']}")
        print(f"RMSE (kg):       {result['overall_metrics']['rmse_kg']}")
        print(f"MAE (kg):        {result['overall_metrics']['mae_kg']}")
    else:
        print(f"Message:         {result.get('message')}")
    print("=" * 60 + "\n")

if __name__ == "__main__":
    main()
