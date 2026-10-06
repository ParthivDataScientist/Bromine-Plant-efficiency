"""
time_features.py — Time-aware lag features and temporal cyclical encoding without data leakage.
"""

import pandas as pd
import numpy as np
from bromine_efficiency.utils.dates import get_operational_season

def add_temporal_and_lag_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Computes lag features per plant strictly ordered chronologically:
      - Previous shift production (N-1)
      - Previous shift available (N-1)
      - Rolling 3-shift moving average
      - Seasonal category and cyclic shift encoding
    """
    df_out = df.copy()

    # Ensure chronological sorting
    sort_cols = [c for c in ['date', 'shift_num'] if c in df_out.columns]
    if 'plant_id' in df_out.columns and sort_cols:
        df_out = df_out.sort_values(by=['plant_id'] + sort_cols).reset_index(drop=True)

        # Lags partitioned per plant to prevent cross-plant leakage
        if 'hpl_base_br2_kg' in df_out.columns:
            df_out['prev_shift_produced_br2'] = df_out.groupby('plant_id')['hpl_base_br2_kg'].shift(1)
            df_out['rolling_3_shift_produced_br2'] = df_out.groupby('plant_id')['hpl_base_br2_kg'].transform(
                lambda s: s.shift(1).rolling(window=3, min_periods=1).mean()
            )

        if 'available_bromine' in df_out.columns:
            df_out['prev_shift_available_br2'] = df_out.groupby('plant_id')['available_bromine'].shift(1)

        if 'recovery_pct' in df_out.columns:
            df_out['prev_shift_recovery_pct'] = df_out.groupby('plant_id')['recovery_pct'].shift(1)

    # Date-based features
    if 'date' in df_out.columns:
        dt_series = pd.to_datetime(df_out['date'], errors='coerce')
        if 'month' not in df_out.columns:
            df_out['month'] = dt_series.dt.month.fillna(5).astype(int)
        if 'quarter' not in df_out.columns:
            df_out['quarter'] = dt_series.dt.quarter.fillna(2).astype(int)
        df_out['season'] = df_out['month'].apply(get_operational_season)

    # Shift mapping
    if 'shift' in df_out.columns and 'shift_num' not in df_out.columns:
        shift_map = {"Shift 1": 1, "Shift 2": 2, "Shift 3": 3}
        df_out['shift_num'] = df_out['shift'].map(shift_map).fillna(1).astype(int)

    return df_out
