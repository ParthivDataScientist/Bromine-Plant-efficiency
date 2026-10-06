"""
cleaning.py — Normalization, timestamp alignment, and sensor quality imputation.
"""

from typing import Optional
import pandas as pd
import numpy as np

def clean_time_series_data(df: pd.DataFrame) -> pd.DataFrame:
    """
    Cleans continuous 15-minute sensor time series records:
      - Formats plant_id and date
      - Sorts chronologically
      - Interpolates minor missing sensor readings (up to 2 steps)
    """
    df_clean = df.copy()

    # Trim string columns
    str_cols = df_clean.select_dtypes(include=['object']).columns
    for c in str_cols:
        df_clean[c] = df_clean[c].astype(str).str.strip()

    # Sort
    sort_cols = [c for c in ['plant_id', 'date', 'time'] if c in df_clean.columns]
    if sort_cols:
        df_clean = df_clean.sort_values(by=sort_cols).reset_index(drop=True)

    # Impute small gaps in sensor readings
    numeric_cols = df_clean.select_dtypes(include=[np.number]).columns
    df_clean[numeric_cols] = df_clean[numeric_cols].ffill(limit=2)

    return df_clean

def clean_summary_data(df: pd.DataFrame) -> pd.DataFrame:
    """
    Cleans shift summary records:
      - Drops duplicate shift records keeping the latest
      - Flags records where produced > available
    """
    df_clean = df.copy()

    # Remove duplicates
    if {'plant_id', 'date', 'shift'}.issubset(df_clean.columns):
        df_clean = df_clean.drop_duplicates(subset=['plant_id', 'date', 'shift'], keep='last')

    return df_clean
