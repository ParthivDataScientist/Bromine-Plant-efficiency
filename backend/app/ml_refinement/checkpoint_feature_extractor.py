"""
checkpoint_feature_extractor.py — Dynamic Early-Shift Telemetry Slicing
Extracts sensor telemetry strictly up to specific early-shift checkpoints (15m, 30m, 60m, 120m).
"""

import pandas as pd
from sqlalchemy import text
try:
    from app.database import engine
except ImportError:
    from backend.app.database import engine

def extract_checkpoint_telemetry(checkpoint_minutes=60):
    """
    Aggregates sensor data from `plant` strictly up to checkpoint_minutes:
      - 15m: first 1 interval (index 0, 1)
      - 30m: first 2 intervals (indices 0, 1, 2)
      - 60m: first 4 intervals (indices 0 to 4)
      - 120m: first 8 intervals (indices 0 to 8)
    """
    max_intervals = max(1, checkpoint_minutes // 15)
    
    with engine.connect() as conn:
        df = pd.read_sql("""
            SELECT plant_id, date, shift, time, bittern_flow, chlorine_flow, bittern_temp, ph_1, blower_rpm
            FROM plant
            ORDER BY plant_id, date, shift, id ASC
        """, conn)
        
    # Group by plant, date, shift and take only first N intervals
    df_sliced = df.groupby(['plant_id', 'date', 'shift']).head(max_intervals + 1)
    
    df_agg = df_sliced.groupby(['plant_id', 'date', 'shift']).agg(
        bittern_flow_mean=('bittern_flow', 'mean'),
        chlorine_flow_mean=('chlorine_flow', 'mean'),
        bittern_temp_mean=('bittern_temp', 'mean'),
        ph_1_mean=('ph_1', 'mean'),
        blower_rpm_mean=('blower_rpm', 'mean')
    ).reset_index()
    
    # Rename columns to reflect checkpoint
    suffix = f"_{checkpoint_minutes}m"
    df_agg = df_agg.rename(columns={
        'bittern_flow_mean': f'bittern_flow_mean{suffix}',
        'chlorine_flow_mean': f'chlorine_flow_mean{suffix}',
        'bittern_temp_mean': f'bittern_temp_mean{suffix}',
        'ph_1_mean': f'ph_1_mean{suffix}',
        'blower_rpm_mean': f'blower_rpm_mean{suffix}'
    })
    
    return df_agg
