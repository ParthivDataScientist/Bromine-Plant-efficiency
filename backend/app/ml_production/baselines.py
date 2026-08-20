"""
baselines.py — Statistical Baseline Models for Produced Bromine (kg)
Implements Global Mean, Plant-Specific Mean, Previous Shift, and 3-Shift Rolling Average baselines.
"""

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

def evaluate_baseline_models(train_df, test_df, target_col='hpl_base_br2_kg'):
    """
    Evaluates 4 statistical baselines on the untouched test partition.
    """
    y_train = train_df[target_col].values
    y_test = test_df[target_col].values
    
    # Baseline 1: Global Mean Production
    global_mean = float(y_train.mean())
    pred_global = np.full_like(y_test, global_mean)
    mae_global = mean_absolute_error(y_test, pred_global)
    rmse_global = np.sqrt(mean_squared_error(y_test, pred_global))
    r2_global = r2_score(y_test, pred_global)
    
    # Baseline 2: Plant-Specific Mean Production
    plant_means = train_df.groupby('plant_id')[target_col].mean().to_dict()
    pred_plant = test_df['plant_id'].map(plant_means).fillna(global_mean).values
    mae_plant = mean_absolute_error(y_test, pred_plant)
    rmse_plant = np.sqrt(mean_squared_error(y_test, pred_plant))
    r2_plant = r2_score(y_test, pred_plant)
    
    # Baseline 3: Previous Shift Production (Lag-1)
    if 'prev_shift_produced_br2' in test_df.columns:
        pred_prev = test_df['prev_shift_produced_br2'].fillna(test_df['plant_id'].map(plant_means)).fillna(global_mean).values
    else:
        pred_prev = pred_plant
    mae_prev = mean_absolute_error(y_test, pred_prev)
    rmse_prev = np.sqrt(mean_squared_error(y_test, pred_prev))
    r2_prev = r2_score(y_test, pred_prev)
    
    # Baseline 4: 3-Shift Rolling Average Production
    if 'rolling_3_shift_produced_br2' in test_df.columns:
        pred_roll3 = test_df['rolling_3_shift_produced_br2'].fillna(test_df['plant_id'].map(plant_means)).fillna(global_mean).values
    else:
        pred_roll3 = pred_plant
    mae_roll3 = mean_absolute_error(y_test, pred_roll3)
    rmse_roll3 = np.sqrt(mean_squared_error(y_test, pred_roll3))
    r2_roll3 = r2_score(y_test, pred_roll3)
    
    return [
        {
            "baseline_id": "GLOBAL_MEAN",
            "name": "Global Historical Mean",
            "description": f"Constant prediction of global training mean ({global_mean:.1f} kg)",
            "test_mae": round(float(mae_global), 2),
            "test_rmse": round(float(rmse_global), 2),
            "test_r2": round(float(r2_global), 4)
        },
        {
            "baseline_id": "PLANT_MEAN",
            "name": "Plant-Specific Historical Mean",
            "description": "Mean historical production of the specific operating plant",
            "test_mae": round(float(mae_plant), 2),
            "test_rmse": round(float(rmse_plant), 2),
            "test_r2": round(float(r2_plant), 4)
        },
        {
            "baseline_id": "PREVIOUS_SHIFT",
            "name": "Previous Shift Value (Lag-1)",
            "description": "Carries forward previous shift recorded production",
            "test_mae": round(float(mae_prev), 2),
            "test_rmse": round(float(rmse_prev), 2),
            "test_r2": round(float(r2_prev), 4)
        },
        {
            "baseline_id": "ROLLING_3_SHIFT",
            "name": "3-Shift Rolling Average",
            "description": "Average production of the preceding 3 shifts for that plant",
            "test_mae": round(float(mae_roll3), 2),
            "test_rmse": round(float(rmse_roll3), 2),
            "test_r2": round(float(r2_roll3), 4)
        }
    ]
