"""
test_diagnostic_engine.py — Unit tests for Phase 2 Diagnostic Analytics Engine
"""

import sys
import os
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
PARENT = os.path.dirname(HERE)
if PARENT not in sys.path:
    sys.path.insert(0, PARENT)
if os.path.join(PARENT, "src") not in sys.path:
    sys.path.insert(0, os.path.join(PARENT, "src"))

try:
    from src.diagnostic_engine import (
        RCAEngine, ProcessComparator, DeviationAnalyzer,
        BVSOperationAnalyzer, DeterministicReportGenerator,
        pearson_correlation
    )
except ImportError:
    from diagnostic_engine import (
        RCAEngine, ProcessComparator, DeviationAnalyzer,
        BVSOperationAnalyzer, DeterministicReportGenerator,
        pearson_correlation
    )

class TestDiagnosticEngine(unittest.TestCase):

    def test_pearson_correlation(self):
        x = [1.0, 2.0, 3.0, 4.0, 5.0]
        y = [2.0, 4.0, 6.0, 8.0, 10.0]
        r = pearson_correlation(x, y)
        self.assertEqual(r, 1.0)

    def test_rca_engine(self):
        kpi_name = "Bromine Recovery"
        current_val = 83.1
        baseline_val = 89.4
        param_ts = {
            "Steam Pressure": [3.2, 3.1, 3.0, 2.8, 2.75, 2.65],
            "Air Pressure": [1.5, 1.48, 1.45, 1.40, 1.38, 1.35],
        }
        target_series = [89.5, 89.2, 88.0, 85.5, 84.0, 83.1]
        res = RCAEngine.analyze_kpi_anomaly(kpi_name, current_val, baseline_val, param_ts, target_series)

        self.assertEqual(res["kpi_name"], kpi_name)
        self.assertIn("top_root_causes", res)
        self.assertGreater(len(res["top_root_causes"]), 0)
        self.assertGreaterEqual(res["confidence_score"], 70)

    def test_process_comparator(self):
        da = {"recovery_pct": 89.4, "steam_consumption": 6.2}
        db = {"recovery_pct": 83.1, "steam_consumption": 7.1}
        comp = ProcessComparator.compare_periods("Shift 1", da, "Shift 2", db)

        self.assertEqual(comp["period_a"], "Shift 1")
        self.assertEqual(comp["period_b"], "Shift 2")
        self.assertIn("summary_text", comp)

    def test_deviation_analyzer(self):
        eval_res = DeviationAnalyzer.evaluate_variable("recovery_pct", 83.1)
        self.assertIn(eval_res["severity"], ["Minor", "Moderate", "Critical"])

        series = [{"date": f"2026-04-0{i}", "value": v} for i, v in enumerate([89.2, 88.8, 89.5, 87.1, 83.1], 1)]
        chart = DeviationAnalyzer.generate_control_chart_data("recovery_pct", series)
        self.assertIn("ucl", chart)
        self.assertIn("lcl", chart)

    def test_bvs_analyzer(self):
        events = [{"downtime_minutes": 45}]
        trips = [{"downtime_hours": 1.5, "recovery_impact_pct": 6.3, "equipment_name": "Blower B-102"}]
        maint = [{"status": "Completed"}]
        summary = BVSOperationAnalyzer.summarize_operational_impact(events, trips, maint)

        self.assertEqual(summary["total_events_logged"], 1)
        self.assertEqual(summary["total_equipment_trips"], 1)

    def test_report_generator(self):
        rca_dummy = {
            "percentage_change": -7.05,
            "confidence_score": 92,
            "top_root_causes": [{"description": "Steam pressure drop", "equipment": "Valve V-101", "correlation": 0.84, "deviation_pct": -14.2}]
        }
        rep = DeterministicReportGenerator.create_investigation_report(
            "Bromine Recovery", "S-3", "2026-04-10", "Shift 1",
            83.1, 89.4, rca_dummy, []
        )
        self.assertIn("report_title", rep)
        self.assertEqual(rep["metadata"]["plant_id"], "S-3")

if __name__ == "__main__":
    unittest.main()
