# Industrial Sensor Data Dictionary

## 1. Overview

This document specifies the canonical nomenclature, physical engineering units, valid operational ranges, and critical safety thresholds for all telemetry streams captured across Bromine Extraction Fleet units S-3 to S-10.

---

## 2. Core Process Variables

| Canonical Tag Name | Physical Parameter | Engineering Unit | Typical Operating Range | Safety Lower Bound | Safety Upper Bound | Description & Process Role |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `raw_brine_flow_m3hr` | Raw Feed Bittern Flow Rate | $\text{m}^3/\text{hr}$ | $150.0 - 240.0$ | $50.0$ | $300.0$ | Volumetric feed flow of enriched acidified sea brine entering the extraction column top distributor. |
| `reaction_ph` | Acidified Reaction pH | $\text{pH}$ | $3.0 - 3.4$ | $2.5$ | $4.2$ | pH of feed brine after sulfuric acid dosing. Critical for preventing hypobromite formation and maximizing free elemental bromine $\text{Br}_2$. |
| `reaction_temp_c` | Reaction Column Temperature | $^\circ\text{C}$ | $72.0 - 84.0$ | $50.0$ | $95.0$ | Temperature inside the stripping/reaction section where chlorine oxidation of bromide ions takes place. |
| `chlorine_flow_kghr` | Gaseous Chlorine Feed Rate | $\text{kg}/\text{hr}$ | $170.0 - 240.0$ | $50.0$ | $280.0$ | Mass flow of gaseous chlorine injected into the column bottom to liberate elemental bromine ($\text{Cl}_2 + 2\text{Br}^- \rightarrow 2\text{Cl}^- + \text{Br}_2$). |
| `chlorine_pressure_bar` | Chlorine Header Pressure | $\text{bar}(\text{g})$ | $1.8 - 2.8$ | $1.0$ | $4.5$ | Supply header pressure before the automatic control valve. Ensures sufficient pressure drop across sparging nozzles. |
| `steaming_temp_c` | Steaming-Out Zone Temperature | $^\circ\text{C}$ | $95.0 - 106.0$ | $85.0$ | $115.0$ | Temperature in the stripping section heated by live steam injection to volatilize dissolved $\text{Br}_2$ from spent bittern. |
| `steam_flow_tonhr` | Live Stripping Steam Flow Rate | $\text{ton}/\text{hr}$ | $1.2 - 2.6$ | $0.5$ | $4.0$ | Mass flow of live saturated steam supplied to the column base reboiler / sparger. |
| `blowing_air_flow_nm3hr` | Blowing-Out Air Flow Rate | $\text{Nm}^3/\text{hr}$ | $4500 - 7500$ | $2000$ | $10000$ | Air flow in air-stripping units utilized to strip stripped bromine vapor into the absorption tower. |
| `condenser_outlet_temp_c` | Primary Condenser Vent Temp | $^\circ\text{C}$ | $24.0 - 32.0$ | $15.0$ | $45.0$ | Temperature of condensed wet bromine liquor leaving the titanium condenser. Elevated temperatures indicate cooling water fouling. |
| `bromine_production_kghr` | Crude Bromine Production Rate | $\text{kg}/\text{hr}$ | $220.0 - 360.0$ | $0.0$ | $500.0$ | Measured mass flow of liquid bromine collected in the separator drum / storage weigh tank. |

---

## 3. Derived Engineering & Analytical Metrics

| Derived Metric | Formula / Calculation | Engineering Unit | Benchmark Target | Analytical Interpretation |
| :--- | :--- | :--- | :--- | :--- |
| `chlorine_to_bittern_ratio` | $\frac{\text{chlorine\_flow\_kghr}}{\text{raw\_brine\_flow\_m3hr}}$ | $\text{kg}/\text{m}^3$ | $0.95 - 1.15$ | Stoichiometric oxidation ratio. Values $<0.90$ indicate under-chlorination (unrecovered $\text{Br}^-$ in effluent). Values $>1.20$ indicate over-chlorination (excessive chlorine slip in vent). |
| `specific_steam_consumption`| $\frac{\text{steam\_flow\_tonhr} \times 1000}{\text{bromine\_production\_kghr}}$ | $\text{kg steam}/\text{kg Br}_2$ | $5.5 - 7.5$ | Thermal efficiency indicator. Elevated values indicate column heat losses, foaming, or excessive reflux. |
| `column_thermal_gradient` | $\text{steaming\_temp\_c} - \text{reaction\_temp\_c}$ | $^\circ\text{C}$ | $18.0 - 26.0$ | Temperature difference between reaction and stripping zones, reflecting column vapor-liquid equilibrium distribution. |
| `bromine_recovery_pct` | $\frac{\text{Br}_{\text{produced}}}{\text{Br}_{\text{infeed}}} \times 100$ | $\%$ | $> 88.0\%$ | Plant recovery efficiency. Mass of recovered crude bromine relative to theoretical bromine content in feed bittern. |
| `chlorine_efficiency_pct` | $\frac{\text{Theoretical Cl}_2 \text{ consumed}}{\text{Actual Cl}_2 \text{ injected}} \times 100$ | $\%$ | $> 82.0\%$ | Chemical conversion efficiency of chlorine gas into oxidized elemental bromine. |

---

## 4. Column Aliases & Legacy Mapping

Legacy DCS and SQL tables occasionally reference historical field abbreviations. The table below provides standard mapping to the canonical schema:

| Raw CSV / DCS Tag | Legacy DB Column Name | Canonical Schema Tag | Data Type |
| :--- | :--- | :--- | :--- |
| `FEED_FLOW`, `BF_RATE`, `BRINE_M3H` | `feed_rate_m3h` | `raw_brine_flow_m3hr` | Float |
| `PH_VAL`, `REACTION_PH` | `reaction_ph` | `reaction_ph` | Float |
| `TEMP_REAC`, `REAC_T_C` | `reaction_temp_c` | `reaction_temp_c` | Float |
| `CL2_FLOW`, `CHLORINE_KG_H` | `chlorine_flow_kgh` | `chlorine_flow_kghr` | Float |
| `CL2_PRESS`, `CHLORINE_BAR` | `chlorine_pressure_bar` | `chlorine_pressure_bar` | Float |
| `TEMP_STEAM`, `STEAM_T_C` | `steaming_temp_c` | `steaming_temp_c` | Float |
| `STEAM_TON_H`, `STM_FLOW` | `steam_flow_tonh` | `steam_flow_tonhr` | Float |
| `AIR_FLOW_NM3`, `BLOW_AIR` | `blowing_air_flow_nm3h` | `blowing_air_flow_nm3hr` | Float |
| `VENT_TEMP`, `COND_T_C` | `condenser_outlet_temp_c`| `condenser_outlet_temp_c`| Float |
| `BR2_ACTUAL`, `OUTPUT_KG_H` | `bromine_production_kgh` | `bromine_production_kghr` | Float |

---

## 5. Data Quality Rules & Rejection Criteria

1. **Null / NaN Thresholds**: A 15-minute telemetry record is invalidated if more than 3 primary input parameters (`raw_brine_flow_m3hr`, `chlorine_flow_kghr`, `steaming_temp_c`) are null simultaneously.
2. **Frozen Sensor Detection**: If any continuous process tag exhibits standard deviation $\sigma = 0.000$ across 16 consecutive 15-minute intervals (4 hours) while the plant is operating, a sensor freeze fault flag is emitted.
3. **Non-Physiological Outliers**: Any values outside physical boundaries (e.g. `raw_brine_flow_m3hr` $< 0$ or $> 500$, `reaction_ph` $< 0$ or $> 14$) are clipped to boundary thresholds with an audit flag attached.
