# 🧪 Industrial Bromine Plant Efficiency Platform (v2.0)

[![Python 3.10+](https://img.shields.io/badge/Python-3.10%20%7C%203.11%20%7C%203.12-blue.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/API-FastAPI%20Gateway-009688.svg?logo=fastapi)](https://fastapi.tiangolo.com)
[![React 18](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-61DAFB.svg?logo=react)](https://reactjs.org/)
[![Machine Learning](https://img.shields.io/badge/ML-Random%20Forest%20v2.0-F7931E.svg?logo=scikit-learn)](https://scikit-learn.org/)
[![Safety](https://img.shields.io/badge/Safety-Zero%20Actuation%20Enforced-critical.svg)](#-safety-directive--zero-autonomous-actuation)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An enterprise-grade industrial analytics, machine learning digital twin, Root Cause Analysis (RCA), and prescriptive setpoint advisory platform engineered for multi-stage chemical **Bromine ($Br_2$) Extraction Plants** (Fleet Units S-3 through S-10).

---

> [!IMPORTANT]
> ### 🛑 Safety Directive: Zero Autonomous Actuation
> 
> The platform operates exclusively in **Read-Only Decision Support Mode** (`READ_ONLY_DECISION_SUPPORT`).
> 
> * **No PLC / DCS / SCADA Direct Control**: The system possesses zero physical or programmatic actuation capabilities. It cannot override valves, motors, or chemical feed rates.
> * **Human-in-the-Loop Mandate**: All optimization outputs, setpoint recommendations, and diagnostic alerts are strictly advisory. They require manual review, cross-checking against DCS gauges, and physical confirmation by a qualified Shift In-Charge or Process Operator.
> * **Physical Safety Envelope**: All recommendations are pre-filtered through non-negotiable chemical and mechanical boundary limits (`configs/safety_limits.yaml`).

---

## 📌 Core Capabilities

1. **📊 Fleet Yield Diagnostics & Mass Balance**:
   * Continuous tracking of Bromine Recovery (%), daily and shift-wise production (MT), raw bittern feed volume ($m^3/\text{hr}$), and Bittern GPL ($g/L$).
   * Stoichiometric chemical mass balance comparing theoretical halogen displacement ($\text{Cl}_2 + 2\text{Br}^- \rightarrow 2\text{Cl}^- + \text{Br}_2$) against actual chlorine and steam consumption.
2. **🔍 Industrial Root Cause Analysis (RCA)**:
   * Multi-cohort benchmarking dividing operational shifts into **Worst (Deficit)**, **Baseline**, and **Golden Best** cohorts.
   * Parameter correlation scatter plots with Pearson $r$ correlation coefficients and safe operating clusters.
3. **🤖 Digital Twin Simulation & Explainability**:
   * Machine learning digital twin ($R^2 = 0.835$, $\text{RMSE} = 18.2\text{ kg/hr}$) predicting bromine yield from raw brine infeed, thermal conditions, and reagent injection rates.
   * Integrated TreeSHAP feature attributions explaining the physical root causes of predicted recovery changes.
4. **🎯 Prescriptive Advisory & Constrained Optimization**:
   * Multi-objective Bayesian Optimization (Optuna) prescribing optimal DCS setpoint candidates (chlorine flow, steaming temperature, feed pH).
   * Strict rate-of-change (slew rate) limits preventing hydraulic surging or column flooding.
5. **🛡️ Data Quality & Automated Monitoring**:
   * Schema enforcement and physical boundary clipping for 15-minute telemetry streams.
   * Kolmogorov-Smirnov drift detection and rolling MAPE performance tracking.

---

## 📂 Production Repository Structure

```text
Bromine-Plant-efficiency/
├── configs/                   # Hierarchical YAML configuration
│   ├── base.yaml              # Global server, database & logging defaults
│   ├── development.yaml       # Development environment overrides
│   ├── production.yaml        # Production environment connection settings
│   ├── data_schema.yaml       # Canonical sensor schema definitions
│   ├── feature_config.yaml    # Feature selection & lag parameters
│   ├── model_config.yaml      # Model hyperparameters & training settings
│   └── safety_limits.yaml     # Hard plant physical operating bounds
├── src/bromine_efficiency/    # Core production Python package
│   ├── ingestion/             # Database connectors & non-destructive file loaders
│   ├── validation/            # Schema validation, range gates, plant safety rules
│   ├── processing/            # Sensor cleaning, outlier clipping, imputers
│   ├── features/              # Stoichiometric ratios & temporal features
│   ├── models/                # Model registry, predictor, training, SHAP explainers
│   ├── optimization/          # Constrained optimizer & recommendation engine
│   ├── monitoring/            # Data/model drift detection & audit logger
│   ├── api/                   # Clean REST API endpoints & application factory
│   └── utils/                 # Config loader, structured logger, exceptions
├── backend/app/               # Modular FastAPI backend
│   ├── routers/               # Clean API route handlers (RCA, diagnostics, ML, timeline, etc.)
│   ├── services/              # Domain service layer
│   │   ├── rca/               # Modular RCA services (data, cohorts, diagnostics, Gemini AI)
│   │   └── diagnostics/       # Incident builders, golden benchmarks, domain scoring
│   ├── ml_prescriptive/       # Prescriptive optimization & Random Forest inference
│   └── database.py            # Centralized SQLAlchemy engine & connection pool
├── frontend/                  # Modern React 18 + Vite dashboard
│   ├── src/pages/             # Page components
│   └── src/pages/rca/         # Modular RCA subcomponents (KPIs, trend, benchmarks, deep RCA, modals)
├── data/                      # Structured data lifecycle directories
│   ├── raw/                   # Immutable raw DCS files (read-only, never altered)
│   ├── interim/               # Intermediate parsed/cleaned data
│   ├── processed/             # Clean modeling features
│   └── external/              # External benchmarks and calibration files
├── models/                    # Model store
│   ├── approved/              # Production-ready serialized model artifacts
│   └── model_metadata/        # Model cards, metric manifests, SHA256 hashes
├── notebooks/                 # Documented, sequential analysis notebooks
│   ├── 01_data_understanding.ipynb
│   ├── 02_data_quality_eda.ipynb
│   ├── 03_feature_experiments.ipynb
│   └── 04_model_experiments.ipynb
├── scripts/                   # Operational CLI utilities
│   ├── run_training.py        # Model training and validation pipeline
│   ├── run_batch_scoring.py   # Offline batch scoring CLI
│   ├── validate_data.py       # Data quality validation & reporting
│   └── migrate_legacy_files.py# Database schema and table migration
├── tests/                     # Automated test suites
│   ├── unit/                  # Config, safety limits, features, validation tests
│   ├── data/                  # DCS file loader & data pipeline tests
│   ├── api/                   # REST API endpoint tests & safety verification
│   └── integration/           # End-to-end data-to-prediction integration tests
├── docs/                      # Comprehensive engineering documentation suite
│   ├── architecture.md        # System architecture, data flow & component design
│   ├── data_dictionary.md     # Sensor tags, physical units, normal & trip limits
│   ├── model_card.md          # Model card: Random Forest Twin v2.0
│   ├── safety_and_governance.md# Safety directives, zero-actuation & human-in-loop SOP
│   ├── deployment.md          # Infrastructure guide, Docker setup & healthchecks
│   ├── user_guide.md          # Operator & Process Engineer manual
│   └── api_reference.md       # Complete REST API specification
├── Dockerfile                 # Multi-stage production container build
├── docker-compose.yml         # Container orchestration with MySQL 8.0
├── Makefile                   # Standard developer workflow commands
├── pyproject.toml             # PEP 621 packaging & dependency specification
├── start.py                   # Unified application launcher (API + static SPA)
└── LICENSE                    # MIT License with Industrial Safety Disclaimer
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Python 3.10, 3.11, or 3.12
- Node.js 18+ and npm
- MySQL 8.0+ (or in-memory SQLite test fallback)

### 2. Installation
Clone the repository and set up a virtual environment:

```bash
# Clone repository
git clone https://github.com/ParthivDataScientist/Bromine-Plant-efficiency.git
cd Bromine-Plant-efficiency

# Set up virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install editable package with development dependencies
pip install -e ".[dev]"
```

### 3. Environment Configuration
Copy `.env.example` to `.env` and configure your credentials:
```bash
cp .env.example .env
```

### 4. Build Frontend & Launch
```bash
# Compile React SPA bundle
cd frontend && npm install && npm run build && cd ..

# Launch production unified server
python start.py
```
Open your browser at `http://localhost:8000` to access the application.

---

## 🛠️ Developer Workflow (`Makefile`)

The included `Makefile` provides standardized commands:

| Command | Action |
| :--- | :--- |
| `make install` | Install editable package and dependencies. |
| `make test` | Run complete unit, API, data, and integration test suites. |
| `make lint` | Run code quality checks via Ruff. |
| `make format` | Format code via Black and Ruff. |
| `make build-frontend` | Compile React SPA into `frontend/dist`. |
| `make run` | Launch unified application server on port 8000. |
| `make train` | Execute model training pipeline (`scripts/run_training.py`). |
| `make validate` | Run non-destructive data validation scanner (`scripts/validate_data.py`). |
| `make clean` | Remove temporary cache and build artifacts. |

---

## 🐳 Docker Deployment

Deploy the entire stack (MySQL 8.0 + Compiled App) using Docker Compose:

```bash
docker compose up -d --build
```

Verify service health:
```bash
curl http://localhost:8000/health
```

---

## 📚 Technical Documentation Suite

For detailed engineering and operational specifications, consult the documents in `docs/`:

* 🏛️ **[System Architecture](docs/architecture.md)** — Architectural design, data flow, ML pipelines.
* 📖 **[Data Dictionary](docs/data_dictionary.md)** — Sensor tag definitions, engineering units, safety limits.
* 🤖 **[Model Card](docs/model_card.md)** — Random Forest v2.0 documentation, metrics ($R^2=0.835$), SHAP importance.
* 🛡️ **[Safety & AI Governance](docs/safety_and_governance.md)** — Zero-actuation mandate and human-in-the-loop SOP.
* 🚀 **[Deployment Guide](docs/deployment.md)** — Infrastructure requirements, Nginx reverse proxy, backups.
* 🧑‍💻 **[Operator User Guide](docs/user_guide.md)** — Dashboard navigation, RCA, and simulation manual.
* 🌐 **[REST API Reference](docs/api_reference.md)** — Complete endpoint catalog, schemas, and status codes.

---

## 📄 License & Safety Disclaimer

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

**Safety Disclaimer**: This software is designed solely as an advisory decision-support system. It does not provide automated control of physical plant machinery, safety instrumented systems, or emergency shutdowns. Users must verify all recommendations against primary plant instrumentation.
