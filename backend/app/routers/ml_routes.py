from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

try:
    from app.ml.data_pipeline import get_dataset_summary, rebuild_ml_dataset, get_features_list
    from app.ml.experiments import (
        run_experiment,
        train_all_benchmark_models,
        get_experiments_history,
        get_experiment_details,
        get_model_comparison_data
    )
    from app.ml.drift_analysis import get_drift_analysis
    from app.ml.threshold_experiments import run_threshold_sensitivity_experiments
    from app.ml.plant_models import run_plant_wise_investigation
    from app.ml.optuna_tuner import run_optuna_study, get_optuna_studies_list, get_optuna_study_details
except ImportError:
    from backend.app.ml.data_pipeline import get_dataset_summary, rebuild_ml_dataset, get_features_list
    from backend.app.ml.experiments import (
        run_experiment,
        train_all_benchmark_models,
        get_experiments_history,
        get_experiment_details,
        get_model_comparison_data
    )
    from backend.app.ml.drift_analysis import get_drift_analysis
    from backend.app.ml.threshold_experiments import run_threshold_sensitivity_experiments
    from backend.app.ml.plant_models import run_plant_wise_investigation
    from backend.app.ml.optuna_tuner import run_optuna_study, get_optuna_studies_list, get_optuna_study_details

router = APIRouter(prefix="/api/ml", tags=["Machine Learning"])

# Request models
class ExperimentRequest(BaseModel):
    model_name: str = "XGBoost"
    feature_set_name: str = "set_d"
    training_strategy: str = "normal"
    recovery_threshold: float = 70.0
    prediction_scenario: str = "FULL_SHIFT"
    plant_scope: str = "ALL"
    custom_features: Optional[List[str]] = None
    notes: Optional[str] = ""

class ThresholdExperimentRequest(BaseModel):
    model_name: str = "Random Forest"
    feature_set_name: str = "set_d"

class PlantModelRequest(BaseModel):
    model_name: str = "Random Forest"
    feature_set_name: str = "set_d"
    recovery_threshold: float = 70.0

class OptunaTuneRequest(BaseModel):
    model_name: str = "XGBoost"
    feature_set_name: str = "set_d"
    recovery_threshold: float = 70.0
    prediction_scenario: str = "FULL_SHIFT"
    plant_scope: str = "ALL"
    n_trials: int = 30


@router.get("/dataset-summary")
def dataset_summary():
    """Retrieve shift counts, quality validation metrics, target statistics, and pipeline health."""
    try:
        return get_dataset_summary()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/dataset/rebuild")
def dataset_rebuild():
    """Rebuild the bromine_ml_dataset table from raw shift summaries, 15-min process intervals, and weather."""
    try:
        return rebuild_ml_dataset()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/features")
def list_features():
    """Retrieve catalog of candidate features with categories, types, and summary statistics."""
    try:
        return {"features": get_features_list(), "total": len(get_features_list())}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/drift-analysis")
def drift_analysis(recovery_threshold: float = Query(70.0, description="Recovery upper threshold")):
    """Compute Target and Feature distribution drift metrics across Train, Val, and Test splits."""
    try:
        return get_drift_analysis(recovery_threshold=recovery_threshold)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/threshold-experiments")
def threshold_experiments(req: ThresholdExperimentRequest):
    """Run threshold sensitivity experiments comparing Recovery <= 100%, 90%, 80%, 70%."""
    try:
        return run_threshold_sensitivity_experiments(
            model_name=req.model_name,
            feature_set_name=req.feature_set_name
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/plant-models")
def plant_models(req: PlantModelRequest):
    """Benchmark Global, Global+Plant Indicator, and Individual Plant models."""
    try:
        return run_plant_wise_investigation(
            model_name=req.model_name,
            feature_set_name=req.feature_set_name,
            recovery_threshold=req.recovery_threshold
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/optuna/tune")
def optuna_tune(req: OptunaTuneRequest):
    """Execute Optuna Bayesian Hyperparameter Optimization study with TimeSeriesSplit CV."""
    try:
        return run_optuna_study(
            model_name=req.model_name,
            feature_set_name=req.feature_set_name,
            recovery_threshold=req.recovery_threshold,
            prediction_scenario=req.prediction_scenario,
            plant_scope=req.plant_scope,
            n_trials=req.n_trials
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/optuna/studies")
def optuna_studies():
    """Retrieve list of Optuna optimization studies."""
    try:
        return {"studies": get_optuna_studies_list()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/optuna/studies/{study_id}")
def optuna_study_details(study_id: str):
    """Retrieve trial details and parameters for a specific Optuna study."""
    details = get_optuna_study_details(study_id)
    if not details:
        raise HTTPException(status_code=404, detail="Study not found")
    return details


@router.post("/experiments")
def create_experiment(req: ExperimentRequest):
    """Train and evaluate a specific ML model experiment on real historical plant data."""
    try:
        return run_experiment(
            model_name=req.model_name,
            feature_set_name=req.feature_set_name,
            training_strategy=req.training_strategy,
            custom_features=req.custom_features,
            notes=req.notes
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/experiments/train-all")
def train_all_models():
    """Train and benchmark all 4 candidate regression models in sequence."""
    try:
        return train_all_benchmark_models()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/experiments")
def list_experiments():
    """Retrieve all historical experiment runs from the registry."""
    try:
        return {"experiments": get_experiments_history()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/experiments/{experiment_id}")
def experiment_details(experiment_id: str):
    """Retrieve experiment details including test predictions and feature importances."""
    details = get_experiment_details(experiment_id)
    if not details:
        raise HTTPException(status_code=404, detail="Experiment not found")
    return details


@router.get("/experiments/{experiment_id}/predictions")
def experiment_predictions(experiment_id: str):
    """Retrieve test set actual vs predicted values for scatter plots and residual analysis."""
    details = get_experiment_details(experiment_id)
    if not details:
        raise HTTPException(status_code=404, detail="Experiment not found")
    return {"test_predictions": details["test_predictions"]}


@router.get("/experiments/{experiment_id}/feature-importance")
def experiment_feature_importance(experiment_id: str):
    """Retrieve ranked feature importances for an experiment."""
    details = get_experiment_details(experiment_id)
    if not details:
        raise HTTPException(status_code=404, detail="Experiment not found")
    return {"feature_importances": details["feature_importances"]}


@router.get("/model-comparison")
def model_comparison():
    """Retrieve comparative metrics across candidate benchmark models."""
    try:
        return get_model_comparison_data()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
