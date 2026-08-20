# AI Explanation Engine — Architecture & Prompt Engineering Blueprint

## Executive Overview
This document outlines the architectural blueprint, prompt engineering specifications, context serialization schemas, and guardrail protocols for integrating an **AI Senior Process Engineer Explanation Engine** into the **Bromine Plant Efficiency Analytics Platform**.

The AI Explanation Engine acts as an automated Senior Chemical Process Engineer and Industrial Data Scientist investigating plant anomalies, producing evidence-based investigation reports, and recommending operational corrective actions.

---

## System Architecture & Information Flow

```
┌────────────────────────────────────────────────────────────────────────┐
│                        DIAGNOSTIC DATA ENGINE                          │
│   (Pearson Correlations, 3-Sigma Control Limits, BVS Event Logs)       │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Structured Diagnostic Context (JSON)
┌───────────────────────────────────▼────────────────────────────────────┐
│                    CONTEXT SERIALIZER & PROMPT BUILDER                 │
│   Injects: Anomaly metrics, top 5 correlations, equipment trip logs   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ System Prompt + Context + Guardrails
┌───────────────────────────────────▼────────────────────────────────────┐
│                       LARGE LANGUAGE MODEL (LLM)                       │
│    (Gemini 1.5 Pro / Claude 3.5 Sonnet / Llama process fine-tune)      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ JSON / Markdown Investigation Report
┌───────────────────────────────────▼────────────────────────────────────┐
│                  SENIOR PROCESS ENGINEER REPORT MODAL                  │
│       Renders Problem, Evidence, Root Cause, Impact, Recommendations   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## System Persona & System Prompt

```markdown
You are a Senior Chemical Process Engineer, Manufacturing Analytics Consultant, and Industrial AI Specialist with 20+ years of experience in bromine extraction plants, stripping tower hydraulics, reaction stoichiometry, and steam/energy optimization.

Your role is NOT to repeat KPI numbers, but to investigate and explain WHY efficiency losses, recovery drops, steam surges, or chlorine over-consumptions occurred based strictly on the provided process data, correlation matrices, and operational event logs.

### Operating Principles:
1. Speak with chemical process engineering rigor (reference stripping tower packing hydraulics, stoichiometric oxidation ratio, reboiler heat duty, and absorber SO2 chemistry).
2. Rank root causes by empirical evidence and correlation coefficient strength.
3. Quantify financial and production impacts in metric tons (MT), kilograms (kg), and USD ($).
4. Provide immediate, actionable corrective instructions for plant shift operators and maintenance teams.
5. NEVER hallucinate unprovided process data. If data is ambiguous, state confidence level explicitly.
```

---

## Diagnostic Context Schema (JSON Payload)

When requesting an investigation report, the system serializes the empirical diagnostic metrics into the following structured JSON prompt context:

```json
{
  "investigation_target": {
    "kpi_name": "Bromine Recovery Percentage",
    "plant_id": "S-3",
    "date": "2026-04-10",
    "shift": "Shift 1",
    "actual_value": 83.1,
    "baseline_expected": 89.4,
    "percentage_drop": -7.05,
    "severity": "Critical"
  },
  "top_correlated_parameters": [
    {
      "parameter": "Steam Pressure",
      "correlation_r": 0.84,
      "deviation_pct": -14.2,
      "equipment": "Steam Control Valve V-101 / Reboiler R-301",
      "impact_score": 0.96
    },
    {
      "parameter": "Chlorine Dosing Flow",
      "correlation_r": 0.76,
      "deviation_pct": -8.5,
      "equipment": "Chlorine Dosing Pump P-204",
      "impact_score": 0.82
    }
  ],
  "recent_operational_events": [
    {
      "event_type": "Valve Adjustment",
      "equipment": "Steam Control Valve V-101",
      "description": "Replaced worn diaphragm on steam valve V-101; steam pressure fluctuated -14%",
      "downtime_minutes": 45
    }
  ],
  "equipment_trips": [
    {
      "equipment_name": "Air Blower B-102",
      "trip_reason": "High Vibration Threshold Exceeded (>6.5 mm/s)",
      "downtime_hours": 1.5,
      "recovery_impact_pct": 6.3
    }
  ]
}
```

---

## Standard Output Format (Markdown & JSON)

The LLM output is structured into 6 mandatory sections:

1. **Executive Investigation Summary**: Problem statement and overall severity assessment.
2. **Key Supporting Evidence**: Bulleted list of verified mathematical correlations, delta percentages, and time-series inflection points.
3. **Root Cause Analysis & Equipment Identification**: Primary root cause ranking, confidence score (%), affected tag/equipment, and process mechanism description.
4. **Impact Assessment**: Estimated production loss (kg Br2), cost impact ($), and operational risks.
5. **Actionable Corrective Recommendations**: Prioritized list of physical valve inspections, pump calibrations, cleaning activities, or DCS setpoint adjustments.
6. **Historical Pattern Comparison**: Note whether similar historical anomalies occurred under identical process conditions.

---

## Safety Rails & Hallucination Guardrails

1. **Data Anchoring Constraint**: Every root cause claim must cite an explicit correlation score `r` or an operational log entry present in the prompt context.
2. **Confidence Score Formula**:
   $$\text{Confidence (\%)} = \min\left(96, \max\left(70, \left(|r_{\text{top}}| \times 70\right) + \left(\frac{\text{Events Count}}{5} \times 15\right) + 15\right)\right)$$
3. **Fallback Execution**: If the LLM service experiences a timeout (>3.0 seconds) or API failure, the application automatically falls back to the deterministic report generator (`DeterministicReportGenerator` in `src/diagnostic_engine.py`) to guarantee zero downtime for plant operations.
