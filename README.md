# 🧪 Industrial Bromine Plant Efficiency & AI Analytics Platform

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React_18-61DAFB.svg?style=flat&logo=react)](https://reactjs.org/)
[![TailwindCSS](https://img.shields.io/badge/Styling-TailwindCSS-38B2AC.svg?style=flat&logo=tailwind-css)](https://tailwindcss.com/)
[![Machine Learning](https://img.shields.io/badge/ML-Scikit--Learn_%7C_XGBoost_%7C_SHAP-F7931E.svg?style=flat&logo=scikit-learn)](https://scikit-learn.org/)
[![Google Gemini](https://img.shields.io/badge/AI-Google_Gemini_Flash-8E75B2.svg?style=flat&logo=google)](https://ai.google.dev/)

An enterprise-grade industrial analytics, machine learning, and AI-driven Root Cause Analysis (RCA) platform designed for **multistage Bromine ($Br_2$) extraction plants** (Plants S-3 through S-10).

The platform integrates chemical reaction stoichiometry, column hydraulics, physics-informed machine learning, and generative AI to diagnose yield losses, optimize chemical consumption, and prescribe golden operating setpoints.

---

## 📌 Key Capabilities

### 1. 📊 Plant Performance & Yield Diagnostics
* **Live Fleet Tracking:** Monitor real-time Bromine Recovery (%), Daily & Shift-wise Bromine Production (MT), Bittern Feed Volume ($m^3$), and Bittern GPL ($g/L$).
* **Consumption Tracking:** Automated calculation of **Chlorine Consumption per MT $Br_2$** and **Acid Consumption per MT $Br_2$** against historical and stoichiometric targets.
* **Operating Regime Segregation:** Multi-regime filtering across *Steady State*, *Transient / Startup*, and *High / Low GPL* conditions.

### 2. 🔍 Industrial Root Cause Analysis (RCA) Engine
* **Cohort Benchmarking:** Categorizes plant operations into **Worst Batches (Deficit)**, **Baseline Batches**, and **Golden Best Batches**, visualizing parameter distributions side-by-side with formatted data labels.
* **Physics-Informed Anomaly Detection:** Pinpoints column dry-out, channel flooding, chlorine slippage, reaction pH shifts, and thermal condenser limits.
* **Dual-Tier AI Diagnostic Engine:**
  * **Tier 1 (Gemini 2.0 Flash / 1.5 Flash):** Generates shift-by-shift diagnostic synthesis, identifying mechanical and chemical failure mechanisms.
  * **Tier 2 (Deterministic Engineering Fallback):** Real-time stoichiometric rule engine that delivers instant root-cause reports even in offline/air-gapped industrial environments.

### 3. 🤖 Machine Learning & SHAP Interpretability
* **Model Ensembles:** Trained on historical telemetry using Random Forest, Extra Trees, Gradient Boosting, XGBoost, LightGBM, and CatBoost.
* **SHAP Explainability:** Utilizes `shap.TreeExplainer` on validation cohorts to calculate mean absolute game-theoretic feature attributions ($|\phi_j|$), uncovering the primary drivers of yield efficiency.
* **Automated Hyperparameter Tuning:** Optuna Bayesian optimization for hyperparameters with temporal cross-validation.
* **Multi-Plant Transfer & Isolation:** Global models with one-hot plant encoding alongside plant-specific fine-tuned estimators.

### 4. 🎯 Prescriptive Advisory & Parameter Optimizer
* **Unified Yield & Recipe Predictor:** Predicts Bromine Production (MT) and recommends optimal DCS operating setpoints (Bittern Feed Rate, Chlorine Flow, Acid Flow, Reaction pH, Column Differential Pressures) in a single workflow.
* **Boundary & Safety Constraints:** Ensures all recommended recipes strictly comply with physical plant envelopes and equipment operating limits.

### 5. ⚖️ Stoichiometric Mass Balance & Physics Engine
* **Halogen Displacement Dynamics:** $\text{Cl}_2 + 2\text{Br}^- \rightarrow 2\text{Cl}^- + \text{Br}_2$
* **Packed Tower Hydraulics:** Monitors differential pressure ($\Delta P$) across stripping columns AB-1 and AB-2 to detect foaming or flooding.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend Framework** | Python 3.10+, FastAPI, Uvicorn, Pydantic |
| **Data & ORM** | SQLAlchemy, SQLite, Pandas, NumPy |
| **Machine Learning** | Scikit-Learn, XGBoost, LightGBM, CatBoost, SHAP, Optuna |
| **Generative AI** | Google Generative AI (`google-generativeai`), Gemini 2.0 Flash / 1.5 Flash |
| **Frontend UI** | React 18, Vite, TailwindCSS, Headless UI, FontAwesome |
| **Data Visualization** | Chart.js 4, `react-chartjs-2`, `chartjs-plugin-datalabels` |

---

## 📂 Repository Structure

```text
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI application entrypoint
│   │   ├── database.py                 # Database connection & session factory
│   │   ├── schemas.py                  # Pydantic data schemas & request models
│   │   ├── ml/                         # ML pipelines, SHAP explainers & Optuna tuners
│   │   │   ├── evaluation.py           # Metrics & SHAP importance calculation
│   │   │   ├── training.py             # Model training & serialization
│   │   │   ├── plant_models.py         # Multi-plant modeling strategies
│   │   │   └── feature_engineering.py  # Feature transforms & domain variables
│   │   ├── ml_prescriptive/            # Optimization & setpoint advisory engine
│   │   ├── ml_production/              # Production baseline models & leakage guards
│   │   ├── mass_balance/               # Stoichiometric chemical physics engine
│   │   └── routers/                    # API endpoints
│   │       ├── dashboard.py            # Overview KPIs & plant telemetry
│   │       ├── rca.py                  # Root Cause Analysis & Gemini AI engine
│   │       ├── compare.py              # Cross-plant benchmarking
│   │       └── ml_routes.py            # Prediction & advisory API
├── frontend/
│   ├── src/
│   │   ├── components/                 # Reusable UI components (Navbar, FilterBar, KPI cards)
│   │   ├── pages/                      # Application views
│   │   │   ├── DashboardPage.jsx       # Plant overview & live metrics
│   │   │   ├── RcaPage.jsx             # Benchmark distribution & AI diagnostics
│   │   │   ├── MlOperationsPage.jsx    # Model inference & advisory input
│   │   │   ├── MlPerformancePage.jsx   # Model performance & actual vs predicted curves
│   │   │   ├── OptimizationLabPage.jsx # Prescriptive recipe optimizer
│   │   │   └── ComparePage.jsx         # Multi-plant comparison matrix
│   │   ├── App.jsx                     # Root React application & routing
│   │   └── index.css                   # Global CSS & Tailwind design tokens
│   ├── package.json                    # Frontend dependencies
│   └── vite.config.js                  # Vite configuration & proxy rules
├── src/                                # Core data ingestion & ETL pipelines
├── tests/                              # Automated test suites
├── start.py                            # Unified application launcher (Backend + Static Server)
├── main.py                             # Standalone API runner
├── .gitignore                          # Strict rules excluding datasets, PowerBI & secrets
└── README.md                           # Project documentation
```

---

## 🚀 Getting Started

### 1. Prerequisites
* **Python**: `3.10` or higher
* **Node.js**: `v18.0.0` or higher (with `npm`)
* **Git**

### 2. Clone the Repository
```bash
git clone https://github.com/ParthivDataScientist/Bromine-Plant-efficiency.git
cd Bromine-Plant-efficiency
```

### 3. Backend Setup
Create and activate a virtual environment:
```bash
# Windows
python -m venv venv
venv\Scripts\activate

# Linux / macOS
python3 -m venv venv
source venv/bin/activate
```

Install backend dependencies:
```bash
pip install fastapi uvicorn sqlalchemy pandas numpy scikit-learn xgboost lightgbm catboost shap optuna google-generativeai requests pydantic python-dotenv
```

### 4. Configure Environment Variables
Create a `.env` file in the root directory (or in `backend/`):
```env
# Google Gemini API Key (Optional: for Generative AI RCA Engine)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.0-flash
```
*(Note: If no API key is provided, the platform automatically falls back to the deterministic chemical engineering rules engine).*

### 5. Frontend Build
Navigate to the `frontend` directory, install packages, and compile the production build:
```bash
cd frontend
npm install
npm run build
cd ..
```

### 6. Launch Application
Start the unified full-stack server using `start.py`:
```bash
python start.py
```
Open your browser and navigate to:
```
http://localhost:8000
```

---

## 🔒 Security & Data Isolation
This repository contains **source code only**. All plant historical telemetry, production logs, proprietary datasets (`*.csv`, `*.xlsx`, `*.pbix`, `*.db`), and private API keys are strictly excluded from version control via `.gitignore`.

---

## 📄 License
Internal proprietary chemical engineering & analytics software developed for Bromine Extraction Plant Optimization. All rights reserved.
