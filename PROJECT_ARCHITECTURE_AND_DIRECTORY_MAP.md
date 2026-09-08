# Bromine Plant Performance Analytics Suite
## Complete Architecture Map, Working Directory Layout & Process Logic Reference

> **Printable Master Guide**  
> *Prepared for: Process Engineers, Plant Managers, Data Scientists, and Operations Teams*  
> *System: Bromine Stripping Fleet Performance Analytics (Plants S-3 to S-10)*  
> *Stack: MySQL 8 + FastAPI (Python 3.11) + React 18 / Vite + Prescriptive ML + Chemical Thermodynamics*

---

```
========================================================================================
                              SYSTEM HIGH-LEVEL ARCHITECTURE
========================================================================================

  [ RAW EXCEL LOGS ]           [ DCS 15-MIN TELEMETRY ]           [ LAB ANALYSIS ]
   (Data/Raw/*.xlsx)            (DCS Sensor Tags)                  (GPL, Density)
           │                                 │                            │
           └─────────────────────────┬───────┴────────────────────────────┘
                                     ▼
                          src/parser.py & pipeline.py
                       (Validation, Cleaning, Deduplication)
                                     │
                                     ▼
                     [ MYSQL DATABASE: `Bromine` (Port 3306) ]
  ┌──────────────────────────────┬───────────────────────────────┬─────────────────────┐
  │ plant                        │ plant_summary                 │ bromine_ml_         │
  │ (15-min Continuous DCS:      │ (Per-Shift KPI, Bromine Mass  │ production_dataset  │
  │  pH, DP, Flow, Blower, Vib)  │  Balance, Yield, Efficiencies)│ (10,863 Rows)       │
  └──────────────────────────────┴───────────────────────────────┴─────────────────────┘
                                     │
                                     ▼
                 [ BACKEND ANALYTICS ENGINE (backend/app/) ]
  ┌────────────────────────────────────────────────────────────────────────────────────┐
  │ • diagnostics.py        : 4-Domain Failure Detection (Stoich, Flooding, SO2, Vib)  │
  │ • ml_simplified_routes  : Dual AI-Chemistry + ML-Data Twin (Optuna / Random Forest)│
  │ • rca.py                : Multi-Domain Root Cause Attribution (Pearson r)          │
  │ • dashboard.py          : Fleet Health, 4-in-1 Combo Trends, Regression Matrix     │
  │ • telemetry.py          : 15-Minute High-Frequency Stream Delivery                 │
  └────────────────────────────────────────────────────────────────────────────────────┘
                                     │
                                     ▼ JSON REST APIs
                   [ FRONTEND UI (frontend/src/ - Port 8000) ]
  ┌────────────────────────────────────────────────────────────────────────────────────┐
  │ /             : Executive Fleet Dashboard & KPI Cards                              │
  │ /graphs       : 15-Minute Resolution Telemetry & Historical Trends                 │
  │ /compare      : Timeline & Multi-Plant Benchmark Studio                            │
  │ /rca          : Root Cause Analysis Drilldown Workbench                            │
  │ /ml           : AI Chemistry + ML Digital Twin Yield Optimizer (Single/Dual Loop)  │
  │ /ml/performance : ML Cross-Validation, R² (0.835), RMSE (178 kg), Residual Curves │
  │ /diagnostics  : AI Root Cause Diagnostic & Decision Cockpit (DOs & DON'Ts)        │
  └────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Complete Directory Tree & File Inventory

Below is the directory map of the working directory (`d:\Parthiv\Bromine-Plant-efficiency`), detailing what is located where:

```
d:\Parthiv\Bromine-Plant-efficiency\
│
├── start.py                        # ★ ONE-CLICK LAUNCHER: checks DB, builds frontend, starts FastAPI
├── run_app.py                      # Wrapper launcher delegating to start.py
├── run.bat                         # Windows batch launcher (runs .venv python start.py)
├── main.py                         # CLI pipeline runner for ingesting Excel into MySQL
├── requirements.txt                # Python dependencies (FastAPI, SQLAlchemy, PyMySQL, Optuna, Scikit-learn)
├── README.md                       # High-level project summary and setup instructions
├── AI_EXPLANATION_BLUEPRINT.md     # Mathematical blueprint of the ML and AI diagnostic rules
│
├── Data/                           # ── DATA STORAGE DIRECTORY ──
│   ├── Raw/                        # Raw source Excel sheets from DCS loggers (.xlsx)
│   │   ├── Plant Data- July 2026.xlsx  # Shift-wise DCS data for July 2026
│   │   ├── ...                     # Historical shift logs (April, May, June, July)
│   │   └── DCS-5min/               # Raw 15-minute / 5-minute continuous telemetry sheets
│   ├── Processed/                  # Intermediary cleaned CSVs and validation dumps
│   ├── Sign-off/                   # Official verified sign-off sheets
│   └── Bromine_Plant_Reference.docx# Process engineering specifications and P&ID reference
│
├── src/                            # ── CORE DATA INGESTION & PIPELINE ENGINE ──
│   ├── config.py                   # Central paths, plant list (S-3 to S-10), MySQL credentials
│   ├── database.py                 # SQLAlchemy DB schema definitions & connection pool engine
│   ├── parser.py                   # Robust Excel reader: normalizes column headers, dates & shifts
│   ├── pipeline.py                 # Orchestrator: reads Raw Excel -> cleans data -> writes to MySQL
│   └── diagnostic_engine.py        # Algorithmic detection for the 4 Failure Modes from raw DCS data
│
├── backend/                        # ── REST API SERVER (FastAPI) ──
│   └── app/
│       ├── main.py                 # FastAPI application root: mounts CORS, routers, static dist SPA
│       ├── database.py             # Database session manager (`get_db`) & connection engine
│       ├── schemas.py              # Pydantic request/response validation schemas
│       │
│       ├── routers/                # ── REST API ENDPOINTS ──
│       │   ├── dashboard.py        # GET /api/dashboard/summary & /api/dashboard/trends
│       │   ├── compare.py          # GET /api/compare/timeline & /api/compare/plants
│       │   ├── diagnostics.py      # GET /api/diagnostics/incidents & /api/diagnostics/incident-telemetry
│       │   ├── rca.py              # GET /api/rca/correlations, anomalies & regression models
│       │   ├── telemetry.py        # GET /api/telemetry/stream (15-min continuous time series)
│       │   ├── ml_simplified_routes.py # POST /api/ml/v2/recommend (AI Chemistry + ML Twin)
│       │   ├── ml_routes.py        # ML evaluation & sensitivity routes
│       │   ├── ml_production_routes.py# ML training dataset metrics & distribution routes
│       │   ├── ml_prescriptive_routes.py # Prescriptive setpoint optimization routes
│       │   ├── ml_refinement_routes.py# Regime filtering (Steady State, Carryover, All)
│       │   └── mass_balance_routes.py # Bromine, Chlorine, SO2 stoichiometric mass balance
│       │
│       ├── ml/                     # ML Training, Feature Engineering & Optuna Tuning
│       │   ├── data_pipeline.py    # Extracts ML features from DB with IQR anomaly filtering
│       │   ├── feature_engineering.py # Lag features, rolling averages, stoichiometric ratios
│       │   ├── optuna_tuner.py     # Hyperparameter optimization for Random Forest & LightGBM
│       │   ├── training.py         # Model training, cross-validation & artifact serialization
│       │   └── weather_service.py  # Solar radiation and ambient temperature calculations
│       │
│       ├── ml_prescriptive/        # Real-Time Operational Setpoint Recommender
│       │   ├── optimization_engine.py # Optuna trial optimizer seeking maximum bromine recovery
│       │   ├── cached_prescriptive_rf.joblib # Serialized model (sub-50ms inference)
│       │   ├── feature_classifier.py  # Splits variables into Controllable vs Contextual
│       │   └── operating_range_builder.py # Computes safe historical P5–P95 operating bounds
│       │
│       └── mass_balance/           # Chemical Stoichiometry & Thermodynamic Models
│           ├── chemistry.py        # Halogen displacement & acid-base molar equations
│           └── engine.py           # Mass balance reconciliation across column stages
│
├── frontend/                       # ── CLIENT APPLICATION (React 18 + Vite + Tailwind) ──
│   ├── package.json                # NPM configuration: react, react-router-dom, chart.js, tailwindcss
│   ├── vite.config.js              # Vite bundler configuration (builds to frontend/dist)
│   ├── dist/                       # Production bundle (HTML, JS, CSS) served directly by FastAPI
│   │   ├── index.html              # Single page entry point
│   │   └── assets/                 # Bundled minified JavaScript and CSS
│   │
│   └── src/
│       ├── main.jsx                # React root mount into #root
│       ├── App.jsx                 # Client-side router configuration (7 core pages)
│       ├── index.css               # Global styling, custom scrollbars, glassmorphism tokens
│       │
│       ├── components/             # ── REUSABLE UI WIDGETS ──
│       │   ├── HeaderNav.jsx       # Universal top navigation bar with active route pills
│       │   ├── FilterBar.jsx       # Multi-plant, date range, shift & regime selector
│       │   ├── KpiCards.jsx        # Top-tier executive KPI cards (Production, Recovery, Losses)
│       │   └── Telemetry5MinModal.jsx # Full-screen 15-min continuous DCS sensor stream modal
│       │
│       └── pages/                  # ── CORE APPLICATION SCREENS ──
│           ├── DashboardPage.jsx   # Executive Dashboard (Health Score, 4-in-1 Combo Trends)
│           ├── GraphsPage.jsx      # 15-Minute Continuous Telemetry & Historical Sensor Curves
│           ├── ComparePage.jsx     # Timeline Period vs Period & Multi-Plant Benchmark
│           ├── RcaPage.jsx         # Root Cause Analysis: Pearson r, Scatter & Process Bounds
│           ├── MlOperationsPage.jsx# ★ AI CHEMISTRY + ML TWIN OPTIMIZER (Single vs Dual Circular)
│           ├── MlPerformancePage.jsx# ML Validation, Feature Importance, Parity & Residuals
│           └── DiagnosticsPage.jsx # ★ AI ROOT CAUSE DIAGNOSTIC & DECISION COCKPIT (DOs & DON'Ts)
│
└── tests/                          # Automated unit and integration test scripts
    ├── test_api.py                 # Backend endpoint tests
    └── test_chemistry.py           # Stoichiometric equation verification
```

---

## 2. Where Data Comes From & Where It Goes (End-to-End Data Pipeline)

### Step 1: Raw Excel Files (`Data/Raw/`)
- Plant operators record DCS shifts in spreadsheets (`Plant Data- July 2026.xlsx`, `DCS-5min/*.xlsx`).
- Contains: Bittern consumption ($m^3$), Bittern GPL ($g/L$), Chlorine flow ($kg/h$), Acid flow ($kg/h$), Water flow ($m^3/h$), Blower speed ($RPM$), Column $\Delta P$ ($mmWC$), Reaction $pH_1$, Stripped $pH_2$, and Packed Bromine output ($kg$).

### Step 2: Excel Parser & Pipeline Engine (`src/parser.py`, `src/pipeline.py`)
- **Header Normalization**: Maps diverse operator column titles (e.g. `"Reaction Ph"`, `"PH-1"`, `"PH 1"`) to canonical DB fields (`ph_1`).
- **Data Validation & Type Casting**: Rejects NaN rows, corrects date formats, maps shifts (`"Shift 1"`, `"Shift 2"`, `"Shift 3"`), and converts units.
- **Deduplication**: Enforces unique composite key `(plant_id, date, shift)`.

### Step 3: MySQL Database (`Bromine`)
- **`plant` Table**: Stores continuous 15-minute DCS records.
- **`plant_summary` Table**: Stores consolidated per-shift chemical summaries (Bromine produced, recovery %, chlorine consumption, acid consumption, water consumption, power).
- **`bromine_ml_production_dataset` Table**: 10,863 cleaned, steady-state verified records used exclusively for ML model training and validation.

### Step 4: Backend API & AI Engines (`backend/app/routers/`)
- **`dashboard.py`**: Queries `plant_summary` to compute cumulative Bromine produced, average recovery, financial gains, and daily 4-in-1 trends.
- **`diagnostics.py` & `src/diagnostic_engine.py`**: Scans database shifts against 4 process failure modes, computes exact recovery drop and financial loss, and generates operational DOs & DON'Ts.
- **`ml_simplified_routes.py`**: Merges Random Forest ML predictions with AI chemical thermodynamics. Adapts recommendations based on **Single Circular (S-3/S-4)** vs **Dual Circular (S-5..S-10)** design, **Diurnal Shift** temperatures, and **Seasonal Weather**.

### Step 5: Frontend Presentation (`frontend/src/`)
- React 18 SPA built with Vite.
- Communicates with FastAPI via asynchronous REST HTTP (`/api/*`).
- Pre-built into static assets (`frontend/dist/`), served directly by FastAPI on **`http://localhost:8000`**.

---

## 3. Detailed Logic Breakdown: What Logic Is Used for What

### Logic Module 1: AI Root Cause Diagnostics (`src/diagnostic_engine.py` & `backend/app/routers/diagnostics.py`)
Analyzes real historical records to identify process abnormalities across 4 engineering domains:

1. **Reaction Stoichiometry Deficit**:
   - Theoretical Chlorine demand:
     $$\text{Cl}_2 \text{ Demand (kg/h)} = \text{Bittern Flow (m}^3\text{/h)} \times \text{Bittern GPL (g/L)} \times 0.4437$$
   - Flags an incident if actual chlorine flow is $< 82\%$ of theoretical demand OR if reaction $\text{pH}_1 > 2.85$.
   - Impact: Unoxidized bromide ($Br^-$) escapes into barren effluent.

2. **Stripping Column Hydraulics & Flooding**:
   - Monitored parameter: Column differential pressure $\Delta P = P_{\text{discharge}} - P_{\text{suction}}$.
   - Flags an incident if $\Delta P > 180\text{ mmWC}$ (Warning) or $> 220\text{ mmWC}$ (Critical) accompanied by high blower motor amps.
   - Impact: Column liquid holdup, gas channeling, and sudden loss of mass transfer.

3. **Absorber SO₂ Chemistry & Tail Gas Vent**:
   - Absorption reaction: $\text{Br}_2 + \text{SO}_2 + 2\text{H}_2\text{O} \rightarrow 2\text{HBr} + \text{H}_2\text{SO}_4$.
   - Flags an incident if $\text{SO}_2$ flow is insufficient relative to bromine stripped, or if absorber recirculation flow drops.
   - Impact: Reddish-brown elemental bromine vapor escapes through the scrubber stack.

4. **Rotating Machinery & Pre-Trip Alerts**:
   - Continuous vibration sensor monitoring ($RMS\text{ mm/s}$).
   - Flags warning at $> 4.2\text{ mm/s}$ and critical alert at $> 5.5\text{ mm/s}$.
   - Impact: Protects blowers and pumps from catastrophic mechanical seal or impeller destruction.

---

### Logic Module 2: AI Chemistry + ML Twin Yield Optimizer (`backend/app/routers/ml_simplified_routes.py`)

#### A. The Plant Structural Architecture Distinction
* **Plants S-3 & S-4 (Single Circular Stripping Plant)**:
  - Single circular tower with **1-stage primary absorption (AB-1 only)**.
  - Hydraulic throughput capacity: $320\text{ – }420\text{ m}^3\text{/h}$.
  - Flooding differential pressure limit: $\Delta P < 125\text{ mmWC}$.
  - Stoichiometric chlorine ratio: **$1.045\times$** (Strictly forbids over-chlorination; unreacted gas has only 1 circular contact loop before exhaust).
  - Pressure advisory: Displays **AB-1 only** (AB-2 is excluded as non-applicable).
* **Plants S-5 to S-10 (Dual Circular Stripping Plant)**:
  - Dual circular towers with **2-stage absorption (AB-1 Primary + AB-2 Secondary Polishing)**.
  - Hydraulic throughput capacity: $440\text{ – }560\text{ m}^3\text{/h}$.
  - Flooding differential pressure limit: $\Delta P < 155\text{ mmWC}$.
  - Stoichiometric chlorine ratio: **$1.075\times$** (Higher oxidation ratio permitted; AB-2 polishes all residual volatiles for zero stack emissions).
  - Pressure advisory: Displays both **AB-1 (Primary Reaction)** and **AB-2 (Polishing & Zero-Slip)**.

#### B. Timeline & Shift Diurnal Thermodynamics
* **Shift 1 (Day: 08:00 – 16:00 / Solar Peak ~38°C)**:
  - High solar heat increases bromine stripping volatility ($K_H$), but impairs exothermic absorption in AB-1/AB-2 ($\Delta H_{abs} = -84\text{ kJ/mol}$).
  - AI prescribes increasing cooling water flow ($> 1,400\text{ m}^3\text{/h}$) to prevent thermal desorption.
* **Shift 2 (Evening: 16:00 – 00:00 / ~30°C)**:
  - Nominal thermal baseline.
* **Shift 3 (Night: 00:00 – 08:00 / ~24°C Optimal Absorption Window)**:
  - Cool ambient conditions dissipate exothermic heat of absorption.
  - AI prescribes **pushing bittern feed rate by $+4\text{–}8\%$** to maximize shift yield ($+1.5\text{–}3.0\%$ recovery bonus).

#### C. Weather & Seasonal Adjustments
* **Summer**: High evaporation in salt pans raises bittern GPL ($0.45\text{–}0.65\text{ g/L}$); absorption cooling is strictly prioritized.
* **Monsoon**: Rainwater ingress dilutes raw bittern ($0.25\text{–}0.35\text{ g/L}$); chlorine and acid dosing are dynamically reduced to prevent over-acidification and chlorine venting.
* **Winter**: Cold ambient temperatures deliver peak fleet recovery efficiency ($> 60\%$).

---

### Logic Module 3: ML Empirical Predictive Model (`backend/app/ml_prescriptive/`)
* **Trained Model**: Random Forest Regressor trained on 10,863 real records from `bromine_ml_production_dataset`.
* **Accuracy**: Cross-validated $R^2 = 0.835$, $RMSE = 178.4\text{ kg Br}_2$.
* **Fast Inference**: Cached on disk via `joblib` (`cached_prescriptive_rf.joblib`), evaluating setpoints in $< 50\text{ ms}$.
* **Prescriptive Optimizer**: Evaluates 50 Optuna trials within historical P5–P95 safe operating bounds to maximize Bromine Produced ($kg$) while ensuring reaction stability.

---

## 4. Frontend Route & Page Reference Guide

| URL Route | Page Component | Primary Engineering Purpose |
| :--- | :--- | :--- |
| **`/`** | [`DashboardPage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/DashboardPage.jsx) | Fleet Overview: 8-Plant Health Matrix, Total Production, Recovery % Index, Economic Losses, and 4-in-1 Daily Trend Combo Chart. |
| **`/graphs`** | [`GraphsPage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/GraphsPage.jsx) | 15-Minute Continuous DCS Sensor Studio: Live telemetry for chlorine, acid, bittern, blower RPM, and column $\Delta P$. |
| **`/compare`** | [`ComparePage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/ComparePage.jsx) | Comparative Analytics: Benchmark two date ranges (e.g. July 2026 vs June 2026) or compare Plants S-3 vs S-5 side-by-side. |
| **`/rca`** | [`RcaPage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/RcaPage.jsx) | Root Cause Analysis: Pearson correlation matrices ($r$), scatter distributions, and multi-variable parameter envelope violations. |
| **`/ml`** | [`MlOperationsPage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/MlOperationsPage.jsx) | **AI & ML Optimizer**: Select Plant (S-3 to S-10), enter Bittern & GPL, pick Shift & Season, and receive chemical metrics, capacity limits, DOs & DON'Ts. |
| **`/ml/performance`**| [`MlPerformancePage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/MlPerformancePage.jsx)| Model Health & Parity: Actual vs Predicted parity charts, feature importance rankings, and cross-validation metrics ($R^2=0.835$). |
| **`/diagnostics`** | [`DiagnosticsPage.jsx`](file:///d:/Parthiv/Bromine-Plant-efficiency/frontend/src/pages/DiagnosticsPage.jsx) | **AI Diagnostics Cockpit**: Prioritized failure incidents, 15-min DCS curve, full-width ML Setpoint Matrix, and operator DOs & DON'Ts. |

---

## 5. System Execution & Operating Commands

### Start the Application
To run the full stack (FastAPI server + React frontend + MySQL connector):
```powershell
# From workspace root: d:\Parthiv\Bromine-Plant-efficiency
.venv\Scripts\python.exe start.py
```
*Access the Web Application in your browser:* **`http://localhost:8000`**  
*Access Swagger API Documentation:* **`http://localhost:8000/docs`**

### Rebuild Frontend After Code Changes
```powershell
cd frontend
npm run build
```
*(Builds into `frontend/dist/` in ~4 to 15 seconds; immediately served by FastAPI).*

### Ingest New Data Files
Place new monthly/shift Excel sheets into `Data/Raw/` and run:
```powershell
.venv\Scripts\python.exe main.py
```

---

*Document compiled and verified against the live Bromine Plant Analytics codebase.*
