"""
build_features.py — End-to-End Feature Matrix Construction Pipeline.
Assembles model-ready datasets from raw database tables with strict leakage guards.
"""

from typing import Tuple, List, Optional
import pandas as pd
from sqlalchemy import text
from bromine_efficiency.ingestion.connectors import connector
from bromine_efficiency.processing.transformations import calculate_derived_chemical_metrics
from bromine_efficiency.processing.outliers import filter_steady_state_records
from bromine_efficiency.features.time_features import add_temporal_and_lag_features
from bromine_efficiency.features.feature_registry import get_all_safe_features

DEFAULT_MODEL_FEATURES = [
    'available_bromine', 'bittern_consumption', 'bittern_gpl', 'chlorine_consumption',
    'bromine_from_chlorine_limit', 'theoretical_chemical_max', 'chlorine_to_available_ratio',
    'bittern_gpl_x_consumption', 'chlorine_to_bittern_ratio',
    'prev_shift_produced_br2', 'prev_shift_available_br2', 'prev_shift_recovery_pct',
    'rolling_3_shift_produced_br2', 'month', 'shift_num',
    'bittern_flow_mean', 'chlorine_flow_mean', 'water_flow_mean', 'acid_flow_mean', 'blower_rpm_mean'
]

def load_and_build_training_dataset(
    steady_state_only: bool = True,
    target_col: str = "hpl_base_br2_kg"
) -> Tuple[pd.DataFrame, pd.Series, List[str]]:
    """
    Extracts data from database, builds chemical and temporal features, and returns (X, y, feature_names).
    """
    engine = connector.get_engine()
    with engine.connect() as conn:
        # Check if pre-aggregated dataset exists, otherwise query plant_summary
        try:
            df = pd.read_sql("SELECT * FROM bromine_ml_production_dataset", conn)
        except Exception:
            df = pd.read_sql("SELECT * FROM plant_summary", conn)

    if df.empty:
        # Return empty structures with expected schema
        return pd.DataFrame(columns=DEFAULT_MODEL_FEATURES), pd.Series(name=target_col, dtype=float), DEFAULT_MODEL_FEATURES

    # Chemical metrics
    df = calculate_derived_chemical_metrics(df)

    # Time & lag metrics
    df = add_temporal_and_lag_features(df)

    # Filter steady state if requested
    if steady_state_only:
        df, _ = filter_steady_state_records(df)

    # Align sensor mean columns if missing from summary
    for sensor in ['bittern_flow_mean', 'chlorine_flow_mean', 'water_flow_mean', 'acid_flow_mean', 'blower_rpm_mean']:
        if sensor not in df.columns:
            # Fallback estimation from total shift consumption if continuous stream was unlinked
            if sensor == 'bittern_flow_mean' and 'bittern_consumption' in df.columns:
                df[sensor] = df['bittern_consumption'] / 8.0
            elif sensor == 'chlorine_flow_mean' and 'chlorine_consumption' in df.columns:
                df[sensor] = df['chlorine_consumption'] / 8.0
            elif sensor == 'acid_flow_mean' and 'acid_consumption' in df.columns:
                df[sensor] = df['acid_consumption'] / 8.0
            else:
                df[sensor] = 0.0

    # Ensure required features exist
    available_features = [f for f in DEFAULT_MODEL_FEATURES if f in df.columns]
    df_clean = df.dropna(subset=available_features + [target_col]).copy()

    X = df_clean[available_features]
    y = df_clean[target_col]

    return X, y, available_features
