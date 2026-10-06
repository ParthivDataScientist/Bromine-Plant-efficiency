# Bromine Plant Efficiency Platform (v2.0)
## System Architecture, Level-1 (1L) Flow & Field-by-Field Transformation Dissection

> [!IMPORTANT]
> **PDF Version Available**: A publication-grade, visual PDF of this document with vector flowcharts and tables has been generated at:
> - Root workspace: [`Bromine_Plant_Efficiency_Architecture_Flow.pdf`](file:///d:/Parthiv/Bromine-Plant-efficiency/Bromine_Plant_Efficiency_Architecture_Flow.pdf)
> - Docs folder: [`docs/Bromine_Plant_Efficiency_Architecture_Flow.pdf`](file:///d:/Parthiv/Bromine-Plant-efficiency/docs/Bromine_Plant_Efficiency_Architecture_Flow.pdf)
> - Standalone interactive HTML: [`docs/system_flow_and_field_dissection.html`](file:///d:/Parthiv/Bromine-Plant-efficiency/docs/system_flow_and_field_dissection.html)

---

## 1. Master Level-1 (1L) End-to-End System Flow

```mermaid
flowchart TD
    subgraph S1["1. INGESTION & DATA SOURCES"]
        DCS["DCS / SCADA Historian Logs<br/>(15-min Telemetry: data/raw/*.xlsx)"]
        LOADER["loaders.py<br/>(DCSFileLoader)"]
        CONN["connectors.py<br/>(MySQL Engine + SQLite StaticPool Fallback)"]
        REFP["refresh_pipeline.py<br/>(Non-destructive scanner)"]
        DCS --> LOADER
        LOADER --> CONN
        CONN --> REFP
    end

    subgraph S2["2. QUALITY & VALIDATION GATES"]
        SVAL["schema_validation.py<br/>(Pydantic V2 Ingestion Schema)"]
        PRULE["plant_rules.py<br/>(Stoichiometric & Safety Envelope Checks)"]
        QCHK["quality_checks.py<br/>(Frozen Sensor & Missingness Guards)"]
        REFP --> SVAL
        SVAL --> PRULE
        PRULE --> QCHK
    end

    subgraph S3["3. PROCESSING & CLEANING"]
        CLEAN["cleaning.py<br/>(Linear Interpolation & Signal Smoothing)"]
        OUTL["outliers.py<br/>(Physical Boundary Winsorization)"]
        TRANS["transformations.py<br/>(15-min Resampling & Clipping)"]
        QCHK --> CLEAN
        CLEAN --> OUTL
        OUTL --> TRANS
    end

    subgraph S4["4. FEATURE ENGINEERING"]
        BFEAT["build_features.py<br/>(Constructs Canonical 20-Feature Vector)"]
        TFEAT["time_features.py<br/>(1h & 3h Rolling Means & Moving Std)"]
        FREG["feature_registry.py<br/>(Prevents Data Leakage Across Splits)"]
        TRANS --> BFEAT
        BFEAT --> TFEAT
        TFEAT --> FREG
    end

    subgraph S5["5. DIGITAL TWIN MACHINE LEARNING"]
        REG["registry.py<br/>(In-Memory Model Cache)"]
        MODEL[("Approved Model Artifact<br/>random_forest_v2.0.joblib")]
        PRED["predict.py<br/>(Mass Conservation Ceiling Guard)"]
        SHAP["explainability.py<br/>(TreeSHAP Feature Attributions)"]
        FREG --> PRED
        MODEL --> REG
        REG --> PRED
        PRED --> SHAP
    end

    subgraph S6["6. PRESCRIPTIVE ADVISORY"]
        OPT["optimizer.py<br/>(Optuna Bayesian Search)"]
        REC["recommendation_engine.py<br/>(Generates Constrained Setpoints)"]
        SAFE["configs/safety_limits.yaml<br/>(Rate-of-Change Delta Limits)"]
        PRED --> OPT
        SAFE --> REC
        OPT --> REC
    end

    subgraph S7["7. API GATEWAY"]
        API["src/bromine_efficiency/api/main.py<br/>(FastAPI Uvicorn Port 8000)"]
        ROUTES["New Routes: /health, /predict, /recommendations<br/>Legacy Routes: /api/dashboard, /api/rca, /api/ml/v2"]
        REC --> API
        API --> ROUTES
    end

    subgraph S8["8. REACT FRONTEND DASHBOARD"]
        UI["React 18 Single Page Application<br/>(Vite + TailwindCSS + Recharts)"]
        P1["DashboardPage.jsx (Live Fleet Status S-3 to S-10)"]
        P2["RcaPage.jsx (Cohort Benchmarking & Scatter Plots)"]
        P3["OptimizationLabPage.jsx (Advisory Setpoint Cards)"]
        ROUTES --> UI
        UI --> P1
        UI --> P2
        UI --> P3
    end

    subgraph S9["9. HUMAN-IN-THE-LOOP OPERATOR ACTION"]
        OP{"Plant Shift In-Charge<br/>& DCS Operator"}
        DCS_ACT["Manual Setpoint Entry on DCS Console<br/>(NO Closed-Loop Automatic Actuation)"]
        P3 -->|Advisory Only| OP
        OP -->|Physical Inspection| DCS_ACT
    end

    subgraph S10["10. DRIFT & AUDIT SIDECAR"]
        DRIFT["drift_detection.py<br/>(Kolmogorov-Smirnov Test)"]
        AUDIT["audit_logger.py<br/>(SHA-256 Hashed Event Log)"]
        PERF["performance_monitor.py<br/>(Rolling MAPE Tracking)"]
        API -.-> DRIFT
        API -.-> AUDIT
        API -.-> PERF
    end

    style S1 fill:#f0f9ff,stroke:#0284c7,stroke-width:2px
    style S2 fill:#f0fdf4,stroke:#16a34a,stroke-width:2px
    style S3 fill:#fefce8,stroke:#ca8a04,stroke-width:2px
    style S4 fill:#faf5ff,stroke:#9333ea,stroke-width:2px
    style S5 fill:#fff7ed,stroke:#ea580c,stroke-width:2px
    style S6 fill:#ecfdf5,stroke:#059669,stroke-width:2px
    style S7 fill:#eef2ff,stroke:#4f46e5,stroke-width:2px
    style S8 fill:#f8fafc,stroke:#334155,stroke-width:2px
    style S9 fill:#fef2f2,stroke:#dc2626,stroke-width:3px
    style S10 fill:#f1f5f9,stroke:#64748b,stroke-width:1.5px
```

---

## 2. Stage-by-Stage Dissection: File Roles & Field Transformations

### Stage 1: Ingestion & Telemetry Connection
* **Responsible Files**:
  * [`src/bromine_efficiency/ingestion/loaders.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/ingestion/loaders.py): Reads raw Excel sheets from `data/raw/` immutably.
  * [`src/bromine_efficiency/ingestion/connectors.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/ingestion/connectors.py): Manages MySQL pooling with an in-memory SQLite `StaticPool` fallback and schema seeder.
  * [`src/bromine_efficiency/ingestion/refresh_pipeline.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/ingestion/refresh_pipeline.py): Scans for new files and executes quality validation.
* **Field Mapping Dissection**:
  | Raw DCS Tag | Canonical Field Name | Units | Pipeline Role |
  | :--- | :--- | :--- | :--- |
  | `FEED_FLOW`, `BF_RATE` | `raw_brine_flow_m3hr` | $\text{m}^3/\text{hr}$ | Volumetric feed flow of raw acidified bittern brine. |
  | `CL2_FLOW`, `CHLORINE_KG` | `chlorine_flow_kghr` | $\text{kg}/\text{hr}$ | Mass flow of gaseous chlorine injected into column base. |
  | `REACTION_PH`, `PH_1` | `reaction_ph` | $\text{pH}$ | Primary glass electrode reading in acidification header. |
  | `STEAM_T_C`, `TEMP_STEAM` | `steaming_temp_c` | $^\circ\text{C}$ | Temperature inside the stripping column base reboiler. |
  | `BR2_ACTUAL`, `OUTPUT_KG` | `bromine_production_kghr` | $\text{kg}/\text{hr}$ | Mass of recovered elemental bromine liquid (Target Variable). |

---

### Stage 2: Chemical & Engineering Validation Gates
* **Responsible Files**:
  * [`src/bromine_efficiency/validation/schema_validation.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/validation/schema_validation.py): Pydantic V2 type checking.
  * [`src/bromine_efficiency/validation/plant_rules.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/validation/plant_rules.py): Chemical stoichiometry and equipment envelopes.
  * [`src/bromine_efficiency/validation/quality_checks.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/validation/quality_checks.py): Signal freeze detector.
* **Fields Evaluated & Safety Rules**:
  * `raw_brine_flow_m3hr`: Single-circular plant design max $420\text{ m}^3/\text{hr}$; dual-circular max $600\text{ m}^3/\text{hr}$. Exceeding triggers `Hydraulic overload` error.
  * `chlorine_flow_kghr`: Checked against theoretical demand:
    $$\text{Theoretical Cl}_2 = \text{raw\_brine\_flow\_m3hr} \times \text{bittern\_gpl} \times 0.4437$$
    If $\text{Actual } \text{Cl}_2 / \text{Theoretical } \text{Cl}_2 > 1.075$, an `Over-chlorination violation` is raised to prevent atmospheric slip.
  * `reaction_ph`: Bounded to $[2.50, 3.80]$ to prevent bromate formation and titanium corrosion.
  * Frozen Sensor Check: Computes rolling standard deviation $\sigma$ over 16 time-steps (4 hours); if $\sigma = 0.000$, transmitter freeze alarm is triggered.

---

### Stage 3: Sensor Processing & Cleaning
* **Responsible Files**:
  * [`src/bromine_efficiency/processing/cleaning.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/processing/cleaning.py): Short gap interpolation.
  * [`src/bromine_efficiency/processing/transformations.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/processing/transformations.py): 15-minute uniform resampling.
  * [`src/bromine_efficiency/processing/outliers.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/processing/outliers.py): Boundary clipping.
* **Field Transformations**:
  * `reaction_temp_c`: Clipped to physical thermodynamic limits $[50.0, 95.0] ^\circ\text{C}$.
  * `steaming_temp_c`: Clipped to $[85.0, 115.0] ^\circ\text{C}$.
  * `condenser_outlet_temp_c`: Clipped to $[15.0, 45.0] ^\circ\text{C}$.

---

### Stage 4: Feature Engineering (Canonical 20-Feature Vector)
* **Responsible Files**:
  * [`src/bromine_efficiency/features/build_features.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/features/build_features.py): Feature builder.
  * [`src/bromine_efficiency/features/time_features.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/features/time_features.py): Rolling temporal statistics.
  * [`src/bromine_efficiency/features/feature_registry.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/features/feature_registry.py): Leakage protection.
* **The Canonical 20-Feature Vector**:
  1. `raw_brine_flow_m3hr`
  2. `reaction_ph`
  3. `reaction_temp_c`
  4. `chlorine_flow_kghr`
  5. `chlorine_pressure_bar`
  6. `steaming_temp_c`
  7. `steam_flow_tonhr`
  8. `blowing_air_flow_nm3hr`
  9. `condenser_outlet_temp_c`
  10. `chlorine_to_bittern_ratio` = $\frac{\text{chlorine\_flow\_kghr}}{\text{raw\_brine\_flow\_m3hr}}$
  11. `specific_steam_consumption` = $\frac{\text{steam\_flow\_tonhr} \times 1000}{\text{bromine\_production\_kghr}}$
  12. `column_thermal_gradient` = $\text{steaming\_temp\_c} - \text{reaction\_temp\_c}$
  13. `raw_brine_flow_m3hr_roll_mean_1h` (1-hour rolling mean)
  14. `chlorine_flow_kghr_roll_mean_1h` (1-hour rolling mean)
  15. `steaming_temp_c_roll_mean_1h` (1-hour rolling mean)
  16. `raw_brine_flow_m3hr_roll_mean_3h` (3-hour rolling mean)
  17. `chlorine_flow_kghr_roll_mean_3h` (3-hour rolling mean)
  18. `steaming_temp_c_roll_mean_3h` (3-hour rolling mean)
  19. `reaction_temp_c_roll_std_3h` (3-hour moving standard deviation)
  20. `reaction_ph_roll_std_3h` (3-hour moving standard deviation)

---

### Stage 5: Digital Twin Machine Learning & Explainability
* **Responsible Files**:
  * [`src/bromine_efficiency/models/registry.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/models/registry.py): In-memory model caching.
  * [`src/bromine_efficiency/models/predict.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/models/predict.py): Evaluates candidate features.
  * [`src/bromine_efficiency/models/explainability.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/models/explainability.py): Calculates TreeSHAP attributions.
  * [`models/approved/random_forest_v2.0.joblib`](file:///d:/Parthiv/Bromine-Plant-efficiency/models/approved/random_forest_v2.0.joblib): Production model weights.
* **Performance & Safety**:
  * **$R^2$ Score**: $0.835$ | **MAE**: $12.4\text{ kg/hr}$ | **RMSE**: $18.2\text{ kg/hr}$.
  * **Mass Conservation Ceiling Guard**:
    $$\widehat{Y}_{\text{pred}} = \min\left(\max\left(\widehat{Y}_{\text{raw}}, 0.0\right), \text{available\_bromine}\right)$$
    Prevents model from predicting recovery $> 100\%$.

---

### Stage 6: Prescriptive Optimization Engine
* **Responsible Files**:
  * [`src/bromine_efficiency/optimization/optimizer.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/optimization/optimizer.py): Optuna TPE multi-objective search.
  * [`src/bromine_efficiency/optimization/recommendation_engine.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/optimization/recommendation_engine.py): Safety limit filtering.
  * [`configs/safety_limits.yaml`](file:///d:/Parthiv/Bromine-Plant-efficiency/configs/safety_limits.yaml): Equipment boundary envelopes.
* **Controlled Decision Setpoints & Step Slew Limits**:
  * `chlorine_flow_kghr`: Allowed adjustment step $\le \pm 10.0\text{ kg/hr}$ per 30 minutes.
  * `steaming_temp_c`: Allowed adjustment step $\le \pm 1.5 ^\circ\text{C}$ per 45 minutes.
  * `reaction_ph`: Allowed adjustment step $\le \pm 0.15\text{ pH}$ per 30 minutes.

---

### Stage 7 & 8: API Gateway & Legacy Routing
* **Responsible Files**:
  * [`src/bromine_efficiency/api/main.py`](file:///d:/Parthiv/Bromine-Plant-efficiency/src/bromine_efficiency/api/main.py): Root FastAPI app & static file mount.
  * [`backend/app/routers/*`](file:///d:/Parthiv/Bromine-Plant-efficiency/backend/app/routers/): Legacy endpoints (`dashboard.py`, `rca.py`, `ml_routes.py`, `compare.py`, `mass_balance.py`).
* **Endpoint End-to-End Mappings**:
  * `POST /predict` &rarr; Returns `predicted_bromine_kg`, `predicted_recovery_pct`.
  * `POST /recommendations` &rarr; Returns `scenarios[]` (setpoint deltas, predicted gain) + `READ_ONLY_DECISION_SUPPORT` flag.
  * `GET /health` &rarr; Verifies database liveness and safety policy status.
  * `GET /api/rca/events` &rarr; Returns paginated shifts categorized by performance cohorts (`BASELINE`, `WORST`).

---

### Stage 9: React Frontend UI Dashboard
* **Responsible Files**:
  * [`frontend/src/App.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/App.jsx): Main router and layout shell.
  * [`frontend/src/pages/DashboardPage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/DashboardPage.jsx): Fleet summary & live recovery cards (S-3 to S-10).
  * [`frontend/src/pages/RcaPage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/RcaPage.jsx): Root Cause Analysis, cohort benchmarking, scatter correlations.
  * [`frontend/src/pages/OptimizationLabPage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/OptimizationLabPage.jsx): Advisory cards with step recommendations and operator confirmation.
  * [`frontend/src/pages/MlPerformancePage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/MlPerformancePage.jsx): Actual vs. predicted curves, residual distributions.

---

## 3. Full Field Lifecycle Traceability: Tracing `chlorine_flow`

To provide complete transparency on how data flows from instrument to operator:

```mermaid
sequenceDiagram
    autonumber
    participant Sensor as Orifice Meter (Chlorine Sparger)
    participant RawFile as data/raw/s5_telemetry.xlsx
    participant Ingest as src/ingestion/loaders.py
    participant Val as src/validation/plant_rules.py
    participant Feat as src/features/build_features.py
    participant Model as src/models/predict.py
    participant Opt as src/optimization/optimizer.py
    participant API as src/api/main.py
    participant UI as OptimizationLabPage.jsx
    participant Op as Shift Operator (DCS Console)

    Sensor->>RawFile: Logs 4-20mA signal as 'CL2_FLOW' = 184.2 kg/hr
    RawFile->>Ingest: DCSFileLoader parses column into 'chlorine_flow_kghr'
    Ingest->>Val: Checks limits (50 to 280 kg/hr; <= 1.075x theoretical demand)
    Val->>Feat: Builds 'chlorine_to_bittern_ratio' and 1h/3h moving averages
    Feat->>Model: Passes 20-feature array; Model predicts 1640.5 kg/h production
    Model->>Opt: Optuna searches candidates; finds 192.0 kg/hr maximizes yield (+65 kg/h)
    Opt->>API: Validates delta (+7.8 kg/hr <= 10 kg/hr limit); serializes JSON
    API->>UI: Displays card: "Recommend Cl2 Flow: 192.0 kg/hr (+1.4% Recovery)"
    UI->>Op: Displays Human Review Banner: "READ_ONLY_DECISION_SUPPORT"
    Op->>Op: Operator checks column DP gauge on DCS screen
    Op->>Sensor: Operator MANUALLY enters 192.0 kg/hr into DCS setpoint controller
```
