# REST API Reference Manual

## 1. Overview

The Bromine Plant Efficiency API provides real-time telemetry streaming, digital twin simulation, statistical RCA analysis, prescriptive optimization, and model drift telemetry.

- **Base URL**: `http://<host>:8000`
- **Default Headers**: `Content-Type: application/json`, `Accept: application/json`
- **Safety Policy**: All advisory endpoints enforce `READ_ONLY_DECISION_SUPPORT`.

---

## 2. Core Service & Health Endpoints

### 2.1 Service Health
`GET /health`

Performs end-to-end health verification including database engine connectivity and safety policy enforcement.

**Response `200 OK`**:
```json
{
  "status": "healthy",
  "version": "2.0.0",
  "environment": "production",
  "actuation_policy": "READ_ONLY_DECISION_SUPPORT",
  "database": {
    "status": "connected",
    "database": "bromine_plant_db",
    "engine": "mysql",
    "is_fallback": false
  }
}
```

### 2.2 Data Ingestion Status
`GET /data-status`

Returns telemetry refresh metadata, active fleet units, and record counts.

**Response `200 OK`**:
```json
{
  "latest_refresh": "2026-09-22T08:00:00Z",
  "active_fleet_plants": ["S-3", "S-4", "S-5", "S-6", "S-7", "S-8", "S-9", "S-10"],
  "total_records_ingested": 42180,
  "database_type": "mysql"
}
```

---

## 3. Machine Learning & Digital Twin Endpoints

### 3.1 Digital Twin Inference
`POST /predict`

Simulates crude bromine production output ($\text{kg}/\text{hr}$) and recovery percentage for a candidate operating state.

**Request Body**:
```json
{
  "plant_id": "S-5",
  "bittern_gpl": 0.32,
  "available_bromine": 1800.0,
  "bittern_consumption": 6000.0,
  "chlorine_flow": 165.0,
  "bittern_flow": 380.0,
  "reaction_ph": 3.2,
  "reaction_temp_c": 78.5,
  "steaming_temp_c": 102.0
}
```

**Response `200 OK`**:
```json
{
  "plant_id": "S-5",
  "predicted_bromine_kg": 1624.5,
  "predicted_recovery_pct": 90.25,
  "model_version": "2.0.0",
  "features_used": 20,
  "safety_clamped": false,
  "advisory": "READ_ONLY_DECISION_SUPPORT"
}
```

### 3.2 Active Model Information
`GET /model-info`

Returns active model metadata, training partition metrics, and feature list.

**Response `200 OK`**:
```json
{
  "model_name": "bromine_production_random_forest",
  "version": "2.0.0",
  "algorithm": "RandomForestRegressor",
  "train_date": "2026-09-20",
  "r2_score": 0.835,
  "rmse": 18.2,
  "mae": 12.4,
  "features": [
    "raw_brine_flow_m3hr",
    "reaction_ph",
    "reaction_temp_c",
    "chlorine_flow_kghr",
    "chlorine_pressure_bar",
    "steaming_temp_c",
    "steam_flow_tonhr",
    "blowing_air_flow_nm3hr",
    "condenser_outlet_temp_c",
    "chlorine_to_bittern_ratio"
  ]
}
```

---

## 4. Prescriptive Optimization Endpoints

### 4.1 Prescriptive Setpoint Recommendations
`POST /recommendations`

Calculates safe, constrained setpoint recommendations to optimize bromine recovery.

**Request Body**:
```json
{
  "plant_id": "S-5",
  "bittern_gpl": 0.32,
  "available_bromine": 1800.0,
  "bittern_consumption": 6000.0,
  "current_chlorine_flow": 150.0,
  "current_steaming_temp": 99.0
}
```

**Response `200 OK`**:
```json
{
  "plant_id": "S-5",
  "scenarios": [
    {
      "name": "High Recovery Optimization",
      "recommended_setpoints": {
        "chlorine_flow_kghr": 168.0,
        "steaming_temp_c": 103.5,
        "reaction_ph": 3.15
      },
      "predicted_recovery_pct": 91.8,
      "predicted_gain_kg": 65.0,
      "within_safety_limits": true
    }
  ],
  "safety_guardrails": {
    "is_actuator_connected": false,
    "mandatory_review": true,
    "disclaimer": "Advisory recommendation only. Setpoints must be manually authorized and applied via DCS."
  }
}
```

---

## 5. Monitoring & Governance Endpoints

### 5.1 Model & Data Drift Telemetry
`GET /monitoring`

Returns Kolmogorov-Smirnov drift metrics and feature alert status.

**Response `200 OK`**:
```json
{
  "monitoring_status": "active",
  "timestamp": "2026-09-22T08:30:00Z",
  "feature_drift_alerts": [],
  "sample_count_analyzed": 1440,
  "rolling_mape_pct": 4.6
}
```

---

## 6. Legacy Backward-Compatible Endpoints

Existing React frontend views consume the mounted legacy routes under `/api/*`:

- `GET /api/dashboard/overview` — Fleet-wide shift summary and aggregate metrics.
- `GET /api/rca/overview` — RCA high-level status and abnormal shift counts.
- `GET /api/rca/events` — Paginated list of operational shifts with cohort classification.
- `GET /api/rca/event/{plant_id}/{date}/{shift}/scatter` — Sensor scatter plot with correlation coefficients.
- `GET /api/rca/performance` — Cohort performance distribution points.
- `GET /api/mass-balance/summary` — Mass balance reconciliation.
- `GET /api/telemetry/live` — 15-minute sensor stream readings.

---

## 7. Error Handling & Status Codes

All API errors return RFC 7807 compliant JSON error responses:

| HTTP Status | Meaning | Typical Scenario |
| :--- | :--- | :--- |
| `200 OK` | Success | Normal query resolution. |
| `400 Bad Request` | Validation Error | Out of range sensor parameters, missing mandatory fields. |
| `404 Not Found` | Not Found | Specified plant, shift, or model version does not exist. |
| `422 Unprocessable` | Schema Mismatch | Input JSON does not match Pydantic schema types. |
| `500 Internal Server Error`| Server Error | Unexpected internal processing fault (logged in audit trail). |
