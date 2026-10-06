# System Architecture & Technical Design

## 1. Executive Summary

The **Bromine Plant Efficiency Platform** is an enterprise-grade industrial analytics, machine learning, and operational decision-support system built for multi-stage chemical extraction plants (Fleet Units S-3 through S-10). The platform continuously aggregates 15-minute telemetry from Distributed Control Systems (DCS) and Supervisory Control and Data Acquisition (SCADA) logs, executes statistical and machine-learning based digital twins, detects process anomalies, performs automated Root Cause Analysis (RCA), and generates constrained setpoint recommendations.

> [!IMPORTANT]
> **Strict Operational Guardrail**: The system operates exclusively in **Read-Only Decision Support Mode** (`READ_ONLY_DECISION_SUPPORT`). It does **not** have write actuation permissions, direct PLC wiring, or automated DCS closed-loop setpoint overrides. All recommendations must be reviewed and manually authorized by a qualified Plant Shift In-Charge or DCS Process Engineer.

---

## 2. High-Level System Architecture

```mermaid
graph TD
    subgraph Data Sources [Data Sources & Ingestion]
        DCS[DCS / SCADA Historian Logs\n(Excel / CSV 15-min Telemetry)]
        DB[(Production MySQL Database\nTables: plant_s3...s10, raw_sensor_log)]
        IMMUTABLE[Raw Storage: data/raw/\n*Immutable, Read-Only*]
    end

    subgraph Core Package [bromine_efficiency Core Engine]
        INGEST[Ingestion & Connectors\n(DatabaseConnector + In-Memory Fallback)]
        VAL[Validation & Quality Checks\n(SchemaValidation, QualityGate, PlantRules)]
        PROC[Data Processing\n(Sensor Cleaning, Interpolation, Outlier Detection)]
        FEAT[Feature Engineering\n(Temporal Lag, Rolling Stats, Stoichiometric Ratios)]
        ML[Model Layer\n(ModelRegistry, Predictor, Explainer, ModelMonitor)]
        OPT[Prescriptive Optimization\n(Optuna / Bayesian Search + Physical Constraints)]
        AUDIT[Audit & Telemetry\n(Decision Support Logger, Drift Detector)]
    end

    subgraph Serving & Integration [Serving Layer]
        API[FastAPI Gateway\n(src/bromine_efficiency/api/main.py)]
        LEGACY[Backward-Compatible Routers\n(/api/dashboard, /api/rca, /api/ml/v2, etc.)]
        NEW_API[Standardized Clean Endpoints\n(/health, /predict, /recommendations, /model-info)]
        STATIC[Static Asset Server\n(Mounts React SPA bundle from frontend/dist)]
    end

    subgraph Client Tier [User Interfaces]
        SPA[Modern React Dashboard\n(Vite + TailwindCSS + Lucide Icons + Recharts)]
        OP[Plant Operations & Shift In-Charge]
        PE[Process Optimization Engineers]
    end

    DCS --> IMMUTABLE
    IMMUTABLE --> INGEST
    DB <--> INGEST
    INGEST --> VAL
    VAL --> PROC
    PROC --> FEAT
    FEAT --> ML
    FEAT --> OPT
    ML --> OPT
    OPT --> AUDIT
    AUDIT --> API
    ML --> API
    FEAT --> API
    API --> LEGACY
    API --> NEW_API
    API --> STATIC
    STATIC --> SPA
    SPA --> OP
    SPA --> PE
```

---

## 3. Detailed Data Flow Architecture

The data lifecycle follows a unidirectional, non-destructive flow across 6 well-defined layers:

### Layer 1: Ingestion & Connection Resilience
- **Source Files**: 15-minute sensor logs dumped from Honeywell / Yokogawa DCS systems into `data/raw/`.
- **Database**: Centralized MySQL cluster holding tables `raw_sensor_log`, `plant_s3`, `plant_s4`, ..., `plant_s10`.
- **Connector**: `DatabaseConnector` manages pooled SQLAlchemy engines with explicit connection health checks (`SELECT 1`). If the primary database is unreachable, it logs a warning and transparently activates an in-memory SQLite fallback with sample plant schemas, ensuring APIs and automated test suites remain resilient during offline development.
- **Raw Immutability**: The ingestion scanner (`refresh_pipeline.py`) never alters, renames, or truncates any file inside `data/raw/`.

### Layer 2: Quality Assurance & Process Validation
- **Schema Validation**: Every telemetry record is mapped to canonical tags (`raw_brine_flow_m3hr`, `reaction_ph`, `reaction_temp_c`, `chlorine_flow_kghr`, `chlorine_pressure_bar`, `steaming_temp_c`, `steam_flow_tonhr`, `blowing_air_flow_nm3hr`, `condenser_outlet_temp_c`, `bromine_production_kghr`).
- **Physical Boundary Checks**: Sensor readings outside thermodynamic feasibility (e.g., pH < 0 or > 14, steam temperature > 160°C) are rejected or flagged.
- **Quality Gates**: The pipeline calculates missingness ratios, frozen sensor flags (zero variance over > 4 consecutive hours), and timestamp discontinuity.

### Layer 3: Cleaning & Feature Pipeline
- **Missing Value Handling**: Short sensor outages ($\le 30$ mins) are linearly interpolated; prolonged outages trigger an explicit missingness mask.
- **Physics-Informed Transformations**:
  - *Stoichiometric Ratio*: Chlorine to Bittern ratio ($\text{Cl}_2/\text{Bittern}$).
  - *Specific Consumption*: Steam consumption per metric ton of raw brine.
  - *Thermal Driving Force*: Delta temperature between reaction and steaming columns.
  - *Temporal Windows*: 1-hour rolling means and 3-hour moving standard deviations to capture reaction inertia.

### Layer 4: Machine Learning & Twin Modeling
- **Primary Model**: Ensemble Random Forest Regressor ($v2.0$) trained on historical steady-state operations across Fleet S-3 to S-10.
- **Model Registry**: Handles versioned models (`models/approved/random_forest_v2.0.joblib`), model metadata manifests (`models/model_metadata/random_forest_v2.0.json`), and in-memory caching to eliminate per-request disk I/O.
- **Explainability**: Integrated TreeSHAP (or Tree feature attribution) generates feature contribution bars for every individual prediction, allowing operators to understand *why* efficiency is predicted to change.

### Layer 5: Prescriptive Optimization
- **Optimization Strategy**: Multi-objective Bayesian Optimization (Optuna with TPE sampler) maximizing Bromine recovery while minimizing chlorine slip and specific steam consumption.
- **Hard Safety Constraints**: Bound limits configured in `configs/safety_limits.yaml` enforce strict plant mechanical boundaries (chlorine flow $\le 280$ kg/hr, steaming temp $\le 115^\circ\text{C}$, reaction pH between $2.8$ and $3.8$).
- **Action Rate Limits**: Maximum delta limits prevent the optimizer from proposing abrupt step-changes that could induce tower hydraulic surging or chlorine blowout.

### Layer 6: API & Presentation
- **FastAPI Gateway**: Asynchronous, high-throughput REST API serving telemetry, historical metrics, Root Cause Analysis trees, real-time predictions, and optimization suggestions.
- **Legacy Compatibility**: Dedicated routers (`backend/app/routers/*`) remain mounted at `/api/*` so existing React frontend dashboards function without modifications.
- **Audit Logging**: Every optimization query, setpoint recommendation, and operator feedback event is permanently recorded with user, plant, timestamp, and constraints.

---

## 4. Component Directory Structure

```
Bromine-Plant-efficiency/
├── configs/                   # Hierarchical configuration (YAML)
│   ├── base.yaml              # Global defaults, ports, logging
│   ├── development.yaml       # Dev environment overrides
│   ├── production.yaml        # Production connection settings
│   ├── data_schema.yaml       # Canonical sensor schema definitions
│   ├── feature_config.yaml    # Feature selection & lag parameters
│   ├── model_config.yaml      # ML model hyperparameters
│   └── safety_limits.yaml     # Hard physical plant operating bounds
├── src/bromine_efficiency/    # Core production Python package
│   ├── ingestion/             # Database connectors & DCS raw file loaders
│   ├── validation/            # Pydantic schemas, range gates, plant rules
│   ├── processing/            # Sensor cleaning, outlier clipping, imputers
│   ├── features/              # Physics-based ratios & temporal features
│   ├── models/                # Model registry, predictor, training, SHAP
│   ├── optimization/          # Constrained optimizer & recommendation engine
│   ├── monitoring/            # Data/model drift, performance & audit logger
│   ├── api/                   # Clean REST API endpoints & application factory
│   └── utils/                 # Config loader, structured logger, exceptions
├── backend/app/               # Backward-compatible API routers & database hooks
├── frontend/                  # React + Vite + Tailwind analytical dashboard
├── data/                      # Structured data lifecycle directories
│   ├── raw/                   # Immutable raw DCS files (never altered)
│   ├── interim/               # Intermediate parsed/cleaned data
│   ├── processed/             # Clean modeling features
│   └── external/              # External benchmarks and calibration files
├── models/                    # Model store
│   ├── approved/              # Production-ready serialized model artifacts
│   └── model_metadata/        # Model cards, metric manifests, SHA256 hashes
├── notebooks/                 # Documented, sequential analysis notebooks
├── scripts/                   # CLI operational utilities (training, scoring, validation)
├── tests/                     # Comprehensive test suite (unit, api, integration)
└── docs/                      # Technical & operational documentation suite
```

---

## 5. Security & Governance

1. **Least-Privilege Database Access**: Database credentials are read from environment variables (`DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME`). Direct administrative commands (`DROP`, `TRUNCATE`, `ALTER`) are strictly forbidden.
2. **Auditability**: All analytical recommendations output a SHA-256 traceable footprint and structured log entry to verify exact model version and sensor inputs used.
3. **Safety Interlocks**: Prescriptive optimization automatically clamps proposed parameters against `configs/safety_limits.yaml`. Even if the model predicts higher output at an elevated temperature, the safety engine prevents any setpoint outside allowable ranges.
