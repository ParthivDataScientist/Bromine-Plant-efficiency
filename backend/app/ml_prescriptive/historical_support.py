"""
historical_support.py — k-Nearest Neighbors Historical Data Support Engine
Measures how similar a proposed operating parameter combination is to historical steady-state shifts.
"""

import numpy as np
import pandas as pd
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import MinMaxScaler
from sqlalchemy import text
try:
    from app.database import engine
    from app.ml_prescriptive.feature_classifier import get_controllable_features
except ImportError:
    from backend.app.database import engine
    from backend.app.ml_prescriptive.feature_classifier import get_controllable_features

def evaluate_historical_support(plant_id, proposed_params, k=5):
    """
    Computes normalized Euclidean distance to the k nearest historical steady-state operating shifts in that plant.
    """
    controllable = get_controllable_features()
    
    with engine.connect() as conn:
        df = pd.read_sql(text("""
            SELECT 
                d.canonical_shift_id, d.plant_id, d.date, d.shift,
                d.chlorine_flow_mean, d.bittern_flow_mean, d.water_flow_mean,
                d.acid_flow_mean, d.blower_rpm_mean, d.hpl_base_br2_kg
            FROM `bromine_ml_production_dataset` d
            JOIN `ml_data_quality_audit` q ON d.canonical_shift_id = q.canonical_shift_id
            WHERE q.operating_regime = 'STEADY_STATE' AND d.plant_id = :p
        """), conn, params={"p": plant_id})
        
    if len(df) < k:
        return {
            "support_class": "UNKNOWN",
            "mean_distance": 1.0,
            "nearest_shifts": []
        }
        
    df_clean = df.dropna(subset=controllable + ['hpl_base_br2_kg']).copy().reset_index(drop=True)
    X_hist = df_clean[controllable].values
    
    scaler = MinMaxScaler()
    X_norm = scaler.fit_transform(X_hist)
    
    # Vectorize proposed parameters in matching order
    prop_vec = np.array([[float(proposed_params.get(c, 0.0)) for c in controllable]])
    prop_norm = scaler.transform(prop_vec)
    
    nbrs = NearestNeighbors(n_neighbors=min(k, len(df_clean)), metric='euclidean')
    nbrs.fit(X_norm)
    
    distances, indices = nbrs.kneighbors(prop_norm)
    
    mean_dist = round(float(np.mean(distances[0])), 4)
    min_dist = round(float(distances[0][0]), 4)
    
    if mean_dist < 0.20:
        support_class = "HIGH_HISTORICAL_SUPPORT"
        support_desc = "Combination is very close to frequently observed successful plant operating conditions."
    elif mean_dist <= 0.40:
        support_class = "MEDIUM_HISTORICAL_SUPPORT"
        support_desc = "Combination is within historical operating envelope, with moderate operational similarity."
    else:
        support_class = "LOW_HISTORICAL_SUPPORT"
        support_desc = "Combination is near the boundary or rarely operated historically. Engineering review required."
        
    nearest_shifts = []
    for idx, d_val in zip(indices[0], distances[0]):
        row = df_clean.iloc[idx]
        nearest_shifts.append({
            "canonical_shift_id": row['canonical_shift_id'],
            "date": str(row['date']),
            "shift": row['shift'],
            "chlorine_flow": round(float(row['chlorine_flow_mean']), 1),
            "bittern_flow": round(float(row['bittern_flow_mean']), 1),
            "water_flow": round(float(row['water_flow_mean']), 1),
            "acid_flow": round(float(row['acid_flow_mean']), 1),
            "actual_produced_kg": round(float(row['hpl_base_br2_kg']), 1),
            "normalized_distance": round(float(d_val), 3)
        })
        
    return {
        "support_class": support_class,
        "support_description": support_desc,
        "mean_k_distance": mean_dist,
        "min_distance": min_dist,
        "nearest_shifts": nearest_shifts
    }
