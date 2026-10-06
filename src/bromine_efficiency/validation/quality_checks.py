"""
quality_checks.py — Data Quality, Completeness, and Physics Boundary Verification.
"""

from typing import Dict, Any, List
import pandas as pd
import numpy as np

def check_data_quality(df: pd.DataFrame, table_type: str = "summary") -> Dict[str, Any]:
    """
    Evaluates missingness, impossible negative values, anomaly boundaries, and duplicates.
    """
    total_rows = len(df)
    if total_rows == 0:
        return {
            "total_rows": 0,
            "missingness": {},
            "impossible_values_count": 0,
            "duplicate_records_count": 0,
            "status": "EMPTY"
        }

    # 1. Missingness
    missingness = {col: float(df[col].isnull().mean() * 100.0) for col in df.columns}

    # 2. Duplicate Check
    dup_cols = ['plant_id', 'date', 'shift']
    if 'time' in df.columns:
        dup_cols.append('time')
    
    existing_dup_cols = [c for c in dup_cols if c in df.columns]
    duplicate_count = int(df.duplicated(subset=existing_dup_cols).sum()) if existing_dup_cols else 0

    # 3. Impossible Value Detection
    impossible_count = 0
    anomalous_records = []

    # Check recovery > 100% or produced > available
    if 'hpl_base_br2_kg' in df.columns and 'available_bromine' in df.columns:
        invalid_rec = df[df['hpl_base_br2_kg'] > df['available_bromine']]
        if len(invalid_rec) > 0:
            impossible_count += len(invalid_rec)
            anomalous_records.append(f"{len(invalid_rec)} shifts with Produced Br2 > Available Br2 (>100% recovery)")

    # Check negative flows or pressures
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    for col in numeric_cols:
        if 'flow' in col or 'gpl' in col or 'consumption' in col:
            neg_count = int((df[col] < 0).sum())
            if neg_count > 0:
                impossible_count += neg_count
                anomalous_records.append(f"{neg_count} negative entries in '{col}'")

    return {
        "total_rows": total_rows,
        "duplicate_records_count": duplicate_count,
        "impossible_values_count": impossible_count,
        "anomalies_detected": anomalous_records,
        "missingness_pct": missingness,
        "overall_health_score": max(0.0, 100.0 - (duplicate_count * 2.0) - (impossible_count * 1.5))
    }
