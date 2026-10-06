# 📓 Bromine Plant Analytics & Machine Learning Notebooks

This directory contains research, exploratory data analysis (EDA), and reproducible modeling experiments for the industrial Bromine extraction stripping plants.

---

## Notebook Progression

| Notebook | Focus & Objective | Key Deliverables |
| :--- | :--- | :--- |
| [`01_data_understanding.ipynb`](01_data_understanding.ipynb) | Plant fleet architecture, Single vs Dual Circular towers, and stoichiometric chemistry. | P&ID domain understanding, reaction stoichiometry, mass balance principles. |
| [`02_data_quality_eda.ipynb`](02_data_quality_eda.ipynb) | Telemetry missingness, sensor distributions, and anomaly filtering. | Anomaly detection, exclusion of $>100\%$ recovery data, sensor correlation matrices. |
| [`03_feature_experiments.ipynb`](03_feature_experiments.ipynb) | Temporal stage feature definitions, lag variables, and leakage prevention. | Stage boundaries (`PRE_SHIFT` vs `LIVE_15M`), rolling statistics, seasonal factors. |
| [`04_model_experiments.ipynb`](04_model_experiments.ipynb) | Model benchmarking: Baseline, Random Forest, XGBoost, and SHAP attributions. | TimeSeriesSplit cross-validation, $R^2$, RMSE, and feature importance rankings. |

---

## Operating Instructions

1. **Activate Environment**:
   ```bash
   .venv\Scripts\activate   # Windows
   source .venv/bin/activate # Linux / macOS
   ```

2. **Run Jupyter / VSCode**:
   Open any of the notebooks and execute cells sequentially. All production models, transformations, and loaders are imported directly from the modular package `bromine_efficiency`:
   ```python
   from bromine_efficiency.ingestion.connectors import connector
   from bromine_efficiency.features.build_features import load_and_build_training_dataset
   from bromine_efficiency.models.predict import predict_bromine_production
   ```
