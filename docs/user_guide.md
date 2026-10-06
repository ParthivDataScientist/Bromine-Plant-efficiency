# Plant Operator & Process Engineer User Guide

## 1. Intended Roles & Objectives

This guide instructs operations personnel on using the Bromine Plant Analytics & Optimization Platform to maximize recovery, minimize reagent slip, and diagnose root causes of operational losses across Fleet Units S-3 through S-10.

| Role | Primary Activities | Key Platform Modules |
| :--- | :--- | :--- |
| **Shift In-Charge / Supervisor** | Shift handover review, production target tracking, setpoint feasibility sign-off. | Fleet Overview, Prescriptive Advisor, Mass Balance. |
| **DCS Control Room Operator** | Real-time sensor monitoring, alarm acknowledgment, manual setpoint implementation. | Live Telemetry, Simulation Studio, Safety Interlocks. |
| **Process / Chemical Engineer** | Column hydraulic diagnosis, loss attribution, historical trend and RCA investigation. | RCA Studio, Parameter Correlation, Drift Monitor. |
| **Plant General Manager** | Fleet KPI benchmarking, specific consumption tracking, monthly efficiency reviews. | Executive Dashboard, Shift Comparison Matrix. |

---

## 2. Navigating the Analytics Modules

### Module 1: Fleet Operational Overview (`/`)
The landing dashboard aggregates production performance across all operational plants:
- **Fleet KPI Cards**: Total 24-hour crude bromine output (metric tons), average fleet recovery percentage, specific chlorine consumption ($\text{kg Cl}_2/\text{kg Br}_2$), and total active operational alarms.
- **Unit Status Cards**: Individual status cards for S-3 through S-10 detailing current operational state (`RUNNING`, `STANDBY`, `WASHING`, `FAULT`), current recovery $\%$, and instantaneous production rate.

### Module 2: Root Cause Analysis (RCA) Studio (`/rca`)
Designed for post-shift loss investigation and multi-regime diagnosis:
1. **Date & Plant Filter**: Select the target observation window and individual plant or fleet aggregate.
2. **Cohort Classification**: Compares performance clusters:
   - **Baseline Cohort**: Shifts operating within the top 20th percentile recovery ($>91\%$).
   - **Worst Cohort**: Shifts exhibiting abnormal drop ($<82\%$).
3. **Parameter Correlation Scatter**: Interactive scatter plots graphing any DCS sensor parameter against recovered bromine output, displaying Pearson $r$ correlation coefficients and safe cluster zones.

### Module 3: Digital Twin Simulation (`/simulation`)
Allows engineers to test "what-if" operational scenarios before making physical adjustments on the plant floor:
- Adjust brine flow rate, feed pH, live steam flow, or reaction temperature.
- Click **"Run Simulation"** to execute the Random Forest Digital Twin.
- View predicted bromine output ($\text{kg}/\text{hr}$), expected recovery percentage, and individual feature attribution bars explaining which parameter drives the predicted change.

### Module 4: Prescriptive Optimization Advisor (`/optimization`)
Provides constrained setpoint recommendations targeting optimal recovery under current feed conditions:
1. Enter or ingest current raw bittern flow and available bromine feed.
2. The optimization algorithm explores feasible operating configurations within the allowable physical boundaries.
3. Review recommended setpoints alongside current actuals:
   - Recommended Chlorine Flow ($\text{kg}/\text{hr}$)
   - Recommended Steaming Zone Temperature ($^\circ\text{C}$)
   - Recommended Reaction pH
   - Expected Production Gain ($\Delta \text{kg}/\text{hr}$)
4. **Safety Verification**: Verify that the safety badge displays `WITHIN SAFE BOUNDS` and `ZERO ACTUATION: ADVISORY ONLY`.
5. If accepted, the operator manually enters the adjustment incrementally into the DCS console.

### Module 5: Mass Balance & Loss Accounting (`/mass-balance`)
Provides chemical mass balance reconciliation:
- **Bromine Balance**: Feed Bromine ($\text{kg}$) vs Produced Bromine ($\text{kg}$) vs Effluent Tail Brine Loss ($\text{kg}$) vs Unaccounted Stripping Loss ($\text{kg}$).
- **Chlorine Utilization**: Stoichiometric requirement vs actual dosage, identifying chlorine slip into the scrubbing towers.

---

## 3. Standard Operating Procedures (SOP) for Recommendations

When an optimization recommendation is presented:
1. **Step 1: Check Current Plant State**: Confirm the plant is operating in stable steady-state (no active priming, descaling, or pump tripping).
2. **Step 2: Inspect Primary DCS Gauges**: Check column differential pressure ($\Delta P$) and column sump level.
3. **Step 3: Validate Feasibility**: Ensure chlorine header pressure is $> 2.0\text{ bar}$ and boiler steam header is stable.
4. **Step 4: Incremental Adjustment**: Apply the recommendation in fractional steps (e.g. no more than $5\text{ kg/hr}$ chlorine or $1^\circ\text{C}$ steam temperature per 20-minute interval).
5. **Step 5: Record Feedback**: In the dashboard, click **"Acknowledge Recommendation"** and log any operator notes for historical model performance tracking.
