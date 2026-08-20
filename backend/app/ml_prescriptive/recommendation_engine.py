"""
recommendation_engine.py — Sensitivity Curves, 2D Landscapes & Recommendation Payloads
Builds 1D model response curves and 2D optimization response grids based on real model predictions.
"""

import numpy as np
import pandas as pd
from sqlalchemy import text

try:
    from app.ml_prescriptive.optimization_engine import get_trained_prescriptive_model, MODEL_FEATURE_COLS
    from app.ml_prescriptive.operating_range_builder import get_plant_ranges
    from app.ml_production.physics_constraint import STOICH_CL2_TO_BR2
except ImportError:
    from backend.app.ml_prescriptive.optimization_engine import get_trained_prescriptive_model, MODEL_FEATURE_COLS
    from backend.app.ml_prescriptive.operating_range_builder import get_plant_ranges
    from backend.app.ml_production.physics_constraint import STOICH_CL2_TO_BR2

def get_1d_sensitivity_curve(plant_id, parameter_name, context_data, fixed_controllables, points_count=20):
    """
    Generates 1D model response curve varying one controllable parameter across its plant range.
    """
    model = get_trained_prescriptive_model()
    plant_ranges = {r['parameter_name']: r for r in get_plant_ranges(plant_id)}
    r_info = plant_ranges.get(parameter_name, {})
    
    p_min = r_info.get('normal_min', 100.0)
    p_max = r_info.get('normal_max', 250.0)
    param_vals = np.linspace(p_min, p_max, points_count)
    
    ctx = context_data or {}
    avail = float(ctx.get('available_bromine', 1800.0))
    bit_in = float(ctx.get('bittern_consumption', 6000.0))
    gpl = float(ctx.get('bittern_gpl', 0.30))
    cl2_in = float(ctx.get('chlorine_consumption', 1200.0))
    prev_p = float(ctx.get('prev_shift_produced_br2', 850.0))
    prev_a = float(ctx.get('prev_shift_available_br2', 1700.0))
    prev_rec = (prev_p / (prev_a + 1e-6)) * 100.0
    roll3 = float(ctx.get('rolling_3_shift_produced_br2', 880.0))
    month = int(ctx.get('month', 5))
    shift_num = int(ctx.get('shift_num', 1))
    
    fc = fixed_controllables or {}
    base_bit = float(fc.get('bittern_flow_mean', 840.0))
    base_cl = float(fc.get('chlorine_flow_mean', 150.0))
    base_w = float(fc.get('water_flow_mean', 1200.0))
    base_acid = float(fc.get('acid_flow_mean', 700.0))
    base_blower = float(fc.get('blower_rpm_mean', 740.0))
    
    curve_points = []
    for val in param_vals:
        c_bit = val if parameter_name == 'bittern_flow_mean' else base_bit
        c_cl = val if parameter_name == 'chlorine_flow_mean' else base_cl
        c_w = val if parameter_name == 'water_flow_mean' else base_w
        c_acid = val if parameter_name == 'acid_flow_mean' else base_acid
        c_blower = val if parameter_name == 'blower_rpm_mean' else base_blower
        
        cand_cl2_limit = (c_cl * 8.0) * STOICH_CL2_TO_BR2
        cand_theo_max = min(avail, cand_cl2_limit)
        
        row = np.array([[
            avail, bit_in, gpl, c_cl * 8.0, cand_cl2_limit, cand_theo_max,
            (c_cl * 8.0) / (avail + 1e-6), gpl * bit_in, (c_cl * 8.0) / (bit_in + 1e-6),
            prev_p, prev_a, prev_rec, roll3, month, shift_num,
            c_bit, c_cl, c_w, c_acid, c_blower
        ]])
        pred = float(model.predict(row)[0])
        pred_const = round(min(max(0.0, pred), cand_theo_max), 1)
        curve_points.append({"parameter_value": round(float(val), 2), "predicted_produced_kg": pred_const})
        
    return {
        "parameter_name": parameter_name,
        "plant_id": plant_id,
        "normal_range": [p_min, p_max],
        "curve": curve_points
    }

def get_2d_response_landscape(plant_id, param_x="chlorine_flow_mean", param_y="bittern_flow_mean", context_data=None, grid_size=10):
    """
    Generates 2D response landscape grid for top 2 controllable parameters.
    """
    model = get_trained_prescriptive_model()
    plant_ranges = {r['parameter_name']: r for r in get_plant_ranges(plant_id)}
    
    rx = plant_ranges.get(param_x, {})
    ry = plant_ranges.get(param_y, {})
    
    x_vals = np.linspace(rx.get('normal_min', 90.0), rx.get('normal_max', 250.0), grid_size)
    y_vals = np.linspace(ry.get('normal_min', 520.0), ry.get('normal_max', 900.0), grid_size)
    
    ctx = context_data or {}
    avail = float(ctx.get('available_bromine', 1800.0))
    bit_in = float(ctx.get('bittern_consumption', 6000.0))
    gpl = float(ctx.get('bittern_gpl', 0.30))
    prev_p = float(ctx.get('prev_shift_produced_br2', 850.0))
    prev_a = float(ctx.get('prev_shift_available_br2', 1700.0))
    prev_rec = (prev_p / (prev_a + 1e-6)) * 100.0
    roll3 = float(ctx.get('rolling_3_shift_produced_br2', 880.0))
    month = int(ctx.get('month', 5))
    shift_num = int(ctx.get('shift_num', 1))
    
    grid = []
    for y_val in y_vals:
        row_cells = []
        for x_val in x_vals:
            c_cl = x_val if param_x == 'chlorine_flow_mean' else 150.0
            c_bit = y_val if param_y == 'bittern_flow_mean' else 840.0
            cand_cl2_limit = (c_cl * 8.0) * STOICH_CL2_TO_BR2
            cand_theo_max = min(avail, cand_cl2_limit)
            
            row_arr = np.array([[
                avail, bit_in, gpl, c_cl * 8.0, cand_cl2_limit, cand_theo_max,
                (c_cl * 8.0) / (avail + 1e-6), gpl * bit_in, (c_cl * 8.0) / (bit_in + 1e-6),
                prev_p, prev_a, prev_rec, roll3, month, shift_num,
                c_bit, c_cl, 1200.0, 700.0, 740.0
            ]])
            p_val = float(model.predict(row_arr)[0])
            p_const = round(min(max(0.0, p_val), cand_theo_max), 1)
            row_cells.append(p_const)
        grid.append(row_cells)
        
    return {
        "param_x": param_x,
        "param_y": param_y,
        "x_values": [round(float(v), 1) for v in x_vals],
        "y_values": [round(float(v), 1) for v in y_vals],
        "z_grid": grid
    }
