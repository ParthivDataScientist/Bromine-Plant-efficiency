"""
outliers.py — Outlier and Anomaly Tagging (Rule 10: Never silently drop or hide data problems).
"""

from typing import List, Tuple
import pandas as pd
import numpy as np

def tag_iqr_outliers(
    df: pd.DataFrame,
    columns: List[str],
    factor: float = 2.5
) -> pd.DataFrame:
    """
    Computes Interquartile Range (IQR) bounds and tags outliers with boolean flags.
    Preserves all rows in compliance with data transparency rules.
    """
    df_tagged = df.copy()
    if 'is_statistical_outlier' not in df_tagged.columns:
        df_tagged['is_statistical_outlier'] = False
        df_tagged['outlier_reasons'] = ""

    for col in columns:
        if col not in df_tagged.columns:
            continue
        series = df_tagged[col].dropna()
        if len(series) < 10:
            continue

        q25 = series.quantile(0.25)
        q75 = series.quantile(0.75)
        iqr = q75 - q25
        lower = q25 - factor * iqr
        upper = q75 + factor * iqr

        outlier_mask = (df_tagged[col] < lower) | (df_tagged[col] > upper)
        df_tagged['is_statistical_outlier'] = df_tagged['is_statistical_outlier'] | outlier_mask

        # Append reason
        for idx in df_tagged[outlier_mask].index:
            existing = str(df_tagged.at[idx, 'outlier_reasons'])
            reason = f"{col} out of IQR [{lower:.1f}, {upper:.1f}]"
            df_tagged.at[idx, 'outlier_reasons'] = f"{existing}; {reason}" if existing else reason

    return df_tagged

def filter_steady_state_records(df: pd.DataFrame) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Separates verified STEADY_STATE records from TRANSIENT / ABNORMAL records.
    Returns (steady_state_df, flagged_df).
    """
    is_abnormal = pd.Series(False, index=df.index)

    # Exclude recovery > 100% or zero available bromine
    if 'recovery_pct' in df.columns:
        is_abnormal = is_abnormal | (df['recovery_pct'] > 100.0) | (df['recovery_pct'] <= 0.0) | df['recovery_pct'].isnull()

    if 'available_bromine' in df.columns:
        is_abnormal = is_abnormal | (df['available_bromine'] <= 0)

    steady = df[~is_abnormal].copy()
    flagged = df[is_abnormal].copy()
    return steady, flagged
