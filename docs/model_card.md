# Model Card: Bromine Production Random Forest Twin (v2.0)

## 1. Model Summary

- **Model Name**: `bromine_production_random_forest`
- **Version**: `2.0.0`
- **Model Type**: Ensemble Regressor (`sklearn.ensemble.RandomForestRegressor`)
- **Serialized Artifact**: `models/approved/random_forest_v2.0.joblib`
- **Metadata Spec**: `models/model_metadata/random_forest_v2.0.json`
- **Primary Objective**: Predict hourly and shift-level crude bromine production ($\text{kg}/\text{hr}$) as a digital twin function of infeed brine chemistry, thermal conditions, and reagent injection rates.

---

## 2. Intended Use & Operational Guardrails

- **Intended Use**: Operational advisory, what-if setpoint simulation, and prescriptive optimization across Fleet units S-3 to S-10.
- **Out-of-Scope / Prohibited Use**:
  - Direct closed-loop actuation or writing setpoints directly into PLC / DCS registers.
  - Non-steady state operations: plant startup, column shutdown, fresh water descaling wash, or emergency shutdown procedures.
- **Operational Safety Interlocks**: Model outputs are passed through a physics-informed post-processor that enforces:
  1. **Physical Mass Conservation Ceiling**: $\widehat{Y}_{\text{prod}} \le \text{Available Bromine Feed}$.
  2. **Non-Negativity Constraint**: $\widehat{Y}_{\text{prod}} \ge 0.0\text{ kg/hr}$.
  3. **Mandatory Advisory Flag**: All outputs carry `READ_ONLY_DECISION_SUPPORT`.

---

## 3. Model Architecture & Hyperparameters

| Hyperparameter | Value | Rationale |
| :--- | :--- | :--- |
| `n_estimators` | `100` | Optimal balance between variance reduction and low-latency inference ($<15$ ms). |
| `max_depth` | `15` | Constrains tree depth to prevent memorization of transient sensor noise. |
| `min_samples_split` | `10` | Enforces statistical support at intermediate splits. |
| `min_samples_leaf` | `4` | Prevents over-indexing on rare sensor glitches. |
| `max_features` | `'sqrt'` | Induces feature diversity across decision trees. |
| `random_state` | `42` | Guarantees deterministic reproducibility. |

---

## 4. Input Features (Canonical 20-Feature Vector)

1. `raw_brine_flow_m3hr`: Bittern volumetric feed rate ($\text{m}^3/\text{hr}$).
2. `reaction_ph`: Acidified brine pH.
3. `reaction_temp_c`: Stripping zone temperature ($^\circ\text{C}$).
4. `chlorine_flow_kghr`: Gaseous chlorine dosing rate ($\text{kg}/\text{hr}$).
5. `chlorine_pressure_bar`: Supply header pressure ($\text{bar}$).
6. `steaming_temp_c`: Live steam zone temperature ($^\circ\text{C}$).
7. `steam_flow_tonhr`: Stripping steam mass flow ($\text{ton}/\text{hr}$).
8. `blowing_air_flow_nm3hr`: Blowing air rate ($\text{Nm}^3/\text{hr}$).
9. `condenser_outlet_temp_c`: Vent condensation temperature ($^\circ\text{C}$).
10. `chlorine_to_bittern_ratio`: Stoichiometric oxidation parameter ($\text{kg}/\text{m}^3$).
11. `specific_steam_consumption`: Steam efficiency ratio ($\text{kg}/\text{kg}$).
12. `column_thermal_gradient`: Temperature differential ($^\circ\text{C}$).
13. `raw_brine_flow_m3hr_roll_mean_1h`: 1-hour rolling average brine flow.
14. `chlorine_flow_kghr_roll_mean_1h`: 1-hour rolling average chlorine flow.
15. `steaming_temp_c_roll_mean_1h`: 1-hour rolling average steam temperature.
16. `raw_brine_flow_m3hr_roll_mean_3h`: 3-hour moving average brine flow.
17. `chlorine_flow_kghr_roll_mean_3h`: 3-hour moving average chlorine flow.
18. `steaming_temp_c_roll_mean_3h`: 3-hour moving average steam temperature.
19. `reaction_temp_c_roll_std_3h`: 3-hour temperature stability standard deviation.
20. `reaction_ph_roll_std_3h`: 3-hour acidification stability standard deviation.

---

## 5. Performance Metrics

Evaluated on unseen out-of-time test partition (3,500 telemetry records from Fleet units S-3, S-5, S-8):

| Metric | Training Set | Validation Set | Hold-out Test Set |
| :--- | :--- | :--- | :--- |
| **$R^2$ Score** | 0.912 | 0.841 | **0.835** |
| **MAE (Mean Absolute Error)** | $8.2\text{ kg/hr}$ | $11.8\text{ kg/hr}$ | **$12.4\text{ kg/hr}$** |
| **RMSE (Root Mean Squared Error)**| $12.1\text{ kg/hr}$ | $17.5\text{ kg/hr}$ | **$18.2\text{ kg/hr}$** |
| **MAPE (Mean Absolute % Error)** | $3.2\%$ | $4.8\%$ | **$5.1\%$** |

---

## 6. Feature Importance & Explainability

Relative feature contributions determined via TreeSHAP and Gini importance:

1. **`chlorine_to_bittern_ratio`** (28.4%): Primary governing thermodynamic parameter for bromine oxidation.
2. **`steaming_temp_c`** (19.2%): Dictates stripping efficiency and bromine liberation from liquor.
3. **`chlorine_flow_kghr`** (16.5%): Mass of oxidizing agent delivered to reaction volume.
4. **`raw_brine_flow_m3hr`** (12.1%): Raw infeed volume of dissolved bromide ions.
5. **`reaction_ph`** (9.3%): Acidification control preventing equilibrium reversal.
6. **Other features & rolling interactions** (14.5%): Capture column inertia and heat balance.

---

## 7. Model Governance & Retraining Policy

1. **Continuous Drift Monitoring**:
   - The monitoring pipeline evaluates the 2-sample Kolmogorov-Smirnov (KS) test daily between the training distribution and the last 7 days of production sensor data.
   - If KS test $p\text{-value} < 0.05$ across $> 3$ key features, an automatic `DATA_DRIFT_ALERT` is logged.
2. **Performance Degradation Alert**:
   - Rolling 7-day MAPE against actual weigh tank records $> 8.0\%$ triggers a retraining recommendation.
3. **Retraining Lifecycle**:
   - Retraining is triggered via `python scripts/run_training.py --model-type random_forest`.
   - New candidates are evaluated on a holdout test split. If candidate $R^2 \ge \text{current } R^2 - 0.01$ and RMSE is reduced, candidate metadata is generated in `models/model_metadata/` for engineer sign-off.
