"""
ml_production_routes.py — FastAPI Router for Phase 3.3 Production ML Engine
Provides endpoints for training, Optuna tuning, benchmark comparisons, experiment logs,
segmented error evaluation, and the Shift Prediction Explorer.
"""

import json
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
import pandas as pd
from sqlalchemy import text

try:
    from app.database import engine
    from app.ml_production.dataset_builder import build_production_dataset, get_production_dataset_summary
    from app.ml_production.models import train_production_model, ensure_production_experiment_tables
    from app.ml_production.optuna_optimizer import run_production_optuna_study
    from app.ml_production.evaluation_engine import get_segmented_error_analysis
    from app.ml_production.physics_constraint import apply_physics_constraint
except ImportError:
    from backend.app.database import engine
    from backend.app.ml_production.dataset_builder import build_production_dataset, get_production_dataset_summary
    from backend.app.ml_production.models import train_production_model, ensure_production_experiment_tables
    from backend.app.ml_production.optuna_optimizer import run_production_optuna_study
    from backend.app.ml_production.evaluation_engine import get_segmented_error_analysis
    from backend.app.ml_production.physics_constraint import apply_physics_constraint

router = APIRouter(prefix="/api/ml-production", tags=["ml-production"])

class TrainRequest(BaseModel):
    model_name: str = "Random Forest"
    plant_scope: str = "ALL"
    use_optuna: bool = False
    optuna_trials: int = 30
    notes: Optional[str] = None

@router.get("/dataset/summary")
def get_dataset_summary():
    """Returns dataset summary metrics, missingness, and plant distributions."""
    try:
        return get_production_dataset_summary()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/dataset/rebuild")
def rebuild_dataset():
    """Rebuilds bromine_ml_production_dataset from plant_summary and 15-min sensor telemetry."""
    try:
        return build_production_dataset()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/train")
def train_model(req: TrainRequest):
    """Trains a model or launches an Optuna study for Produced Bromine (kg)."""
    try:
        if req.use_optuna:
            res = run_production_optuna_study(
                model_name=req.model_name,
                plant_scope=req.plant_scope,
                n_trials=req.optuna_trials
            )
        else:
            res = train_production_model(
                model_name=req.model_name,
                plant_scope=req.plant_scope,
                notes=req.notes or f"Manual training run for {req.model_name}"
            )
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/benchmark-all")
def benchmark_all_models():
    """Trains all 4 candidate models (RF, ExtraTrees, HistGB, XGBoost) and returns side-by-side comparison."""
    try:
        models = ["Random Forest", "Extra Trees", "HistGradientBoosting", "XGBoost"]
        results = []
        for m in models:
            res = train_production_model(model_name=m, plant_scope="ALL", notes=f"Automated benchmark run for {m}")
            results.append({
                "experiment_id": res["experiment_id"],
                "model_name": m,
                "train_mae": res["metrics"]["train"]["mae"],
                "val_mae": res["metrics"]["validation"]["mae"],
                "test_raw_mae": res["metrics"]["test_raw"]["mae"],
                "test_constrained_mae": res["metrics"]["test_constrained"]["mae"],
                "test_constrained_rmse": res["metrics"]["test_constrained"]["rmse"],
                "test_constrained_r2": res["metrics"]["test_constrained"]["r2"],
                "beats_baseline": res["beats_baseline"],
                "constrained_pct": res["physics_constraints"]["constrained_pct"]
            })
            
        return {
            "status": "success",
            "benchmark_results": results
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/experiments")
def get_experiments():
    """Returns list of completed Phase 3.3 production experiments."""
    try:
        ensure_production_experiment_tables()
        with engine.connect() as conn:
            df = pd.read_sql("SELECT * FROM `ml_production_experiments` ORDER BY `created_at` DESC LIMIT 50", conn)
            
        exps = []
        for _, r in df.iterrows():
            exps.append({
                "experiment_id": r['experiment_id'],
                "experiment_name": r['experiment_name'],
                "model_name": r['model_name'],
                "model_scope": r['model_scope'],
                "plant_id": r['plant_id'],
                "test_constrained_mae": r['test_constrained_mae'],
                "test_constrained_rmse": r['test_constrained_rmse'],
                "test_constrained_r2": r['test_constrained_r2'],
                "baseline_global_mae": r['baseline_global_mae'],
                "baseline_plant_mae": r['baseline_plant_mae'],
                "beats_baseline": bool(r['beats_baseline']),
                "constrained_pct": r['constrained_predictions_pct'],
                "training_time_ms": r['training_time_ms'],
                "created_at": str(r['created_at'])
            })
            
        return {"status": "success", "experiments": exps}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/experiments/{experiment_id}")
def get_experiment_details(experiment_id: str):
    """Returns detailed experiment metrics, feature importances, scatter points, and timeline."""
    try:
        with engine.connect() as conn:
            exp_row = conn.execute(text("SELECT * FROM `ml_production_experiments` WHERE `experiment_id` = :id"), {"id": experiment_id}).fetchone()
            
            if not exp_row:
                raise HTTPException(status_code=404, detail="Experiment not found")
                
            preds_df = pd.read_sql(text("""
                SELECT * FROM `ml_production_predictions`
                WHERE `experiment_id` = :id AND `split` = 'TEST'
                ORDER BY `date` ASC, `shift` ASC
            """), conn, params={"id": experiment_id})
            
        # Parse JSON fields
        hp = json.loads(exp_row.hyperparameters_json) if exp_row.hyperparameters_json else {}
        fi = json.loads(exp_row.feature_importances_json) if exp_row.feature_importances_json else {}
        
        # Segmented analysis
        seg_res = get_segmented_error_analysis(experiment_id)
        
        # Sample points for scatter and timeline
        scatter_points = []
        for _, r in preds_df.iterrows():
            scatter_points.append({
                "canonical_shift_id": r['canonical_shift_id'],
                "plant_id": r['plant_id'],
                "date": str(r['date']),
                "shift": r['shift'],
                "actual_produced_kg": r['actual_produced_kg'],
                "raw_ml_prediction_kg": r['raw_ml_prediction_kg'],
                "physics_constrained_prediction_kg": r['physics_constrained_prediction_kg'],
                "maximum_possible_kg": r['maximum_possible_kg'],
                "constraint_applied": bool(r['constraint_applied']),
                "actual_recovery_pct": r['actual_recovery_pct'],
                "predicted_recovery_pct": r['predicted_recovery_pct'],
                "confidence_lower_kg": r['confidence_lower_kg'],
                "confidence_upper_kg": r['confidence_upper_kg']
            })
            
        return {
            "status": "success",
            "experiment_id": exp_row.experiment_id,
            "experiment_name": exp_row.experiment_name,
            "model_name": exp_row.model_name,
            "model_scope": exp_row.model_scope,
            "plant_id": exp_row.plant_id,
            "metrics": {
                "cv": {"mae": exp_row.cv_val_mae, "rmse": exp_row.cv_val_rmse},
                "train": {"mae": exp_row.train_mae, "rmse": exp_row.train_rmse, "r2": exp_row.train_r2},
                "validation": {"mae": exp_row.val_mae, "rmse": exp_row.val_rmse, "r2": exp_row.val_r2},
                "test_raw": {"mae": exp_row.test_mae, "rmse": exp_row.test_rmse, "r2": exp_row.test_r2},
                "test_constrained": {"mae": exp_row.test_constrained_mae, "rmse": exp_row.test_constrained_rmse, "r2": exp_row.test_constrained_r2}
            },
            "baselines": {
                "global_mean_mae": exp_row.baseline_global_mae,
                "plant_mean_mae": exp_row.baseline_plant_mae,
                "beats_baseline": bool(exp_row.beats_baseline)
            },
            "physics_constraints": {
                "enabled": bool(exp_row.physics_constraint_enabled),
                "constrained_count": exp_row.constrained_predictions_count,
                "constrained_pct": exp_row.constrained_predictions_pct
            },
            "hyperparameters": hp,
            "feature_importances": fi,
            "segmented_errors": seg_res,
            "predictions_sample": scatter_points
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/explore-shift")
def explore_shift_prediction(
    plant_id: str = Query(...),
    date: str = Query(...),
    shift: str = Query(...)
):
    """Returns actual shift data, process conditions, ML prediction, physics limits, and derived recovery %."""
    try:
        with engine.connect() as conn:
            row = conn.execute(text("""
                SELECT * FROM `bromine_ml_production_dataset`
                WHERE `plant_id` = :plant_id AND `date` = :date AND `shift` LIKE :shift
                LIMIT 1
            """), {"plant_id": plant_id, "date": date, "shift": f"%{shift.replace(' ', '')}%"}).fetchone()
            
        if not row:
            raise HTTPException(status_code=404, detail="Shift record not found")
            
        avail = float(row.available_bromine or 0.0)
        cl2 = float(row.chlorine_consumption or 0.0)
        act_prod = float(row.hpl_base_br2_kg or 0.0)
        
        # Example prediction using physics limit
        cl2_limit = cl2 * 2.2538008
        max_possible = min(avail, cl2_limit) if avail > 0 and cl2 > 0 else avail
        
        act_rec = (act_prod / (avail + 1e-6)) * 100.0 if avail > 0 else 0.0
        
        return {
            "status": "success",
            "canonical_shift_id": row.canonical_shift_id,
            "plant_id": row.plant_id,
            "date": str(row.date),
            "shift": row.shift,
            "raw_materials": {
                "bittern_consumption_m3": float(row.bittern_consumption or 0.0),
                "bittern_gpl": float(row.bittern_gpl or 0.0),
                "available_bromine_kg": avail,
                "chlorine_consumption_kg": cl2,
                "acid_consumption_kg": float(row.acid_consumption or 0.0)
            },
            "process_conditions": {
                "bittern_flow_mean_m3h": float(row.bittern_flow_mean or 0.0),
                "chlorine_flow_mean_kgh": float(row.chlorine_flow_mean or 0.0),
                "bittern_temp_mean_c": float(row.bittern_temp_mean or 0.0),
                "ph_1_mean": float(row.ph_1_mean or 0.0),
                "ph_2_mean": float(row.ph_2_mean or 0.0),
                "blower_rpm_mean": float(row.blower_rpm_mean or 0.0)
            },
            "production_audit": {
                "actual_produced_kg": act_prod,
                "maximum_possible_kg": round(max_possible, 2),
                "actual_recovery_pct": round(act_rec, 2),
                "closure_status": row.closure_status,
                "is_carryover": bool(row.is_possible_inventory_carryover)
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
