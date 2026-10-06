"""
End-to-end integration tests verifying model loading, inference pipeline, and recommendations.
"""

import unittest
from bromine_efficiency.models.registry import model_registry
from bromine_efficiency.models.predict import predict_bromine_production
from bromine_efficiency.optimization.recommendation_engine import generate_safe_recommendations

class TestPipelineEndToEnd(unittest.TestCase):

    def test_model_registry_resolution(self):
        model, artifact_name = model_registry.load_active_model()
        self.assertIsNotNone(model)
        self.assertIsInstance(artifact_name, str)

    def test_prediction_pipeline_bounds(self):
        payload = {
            "plant_id": "S-3",
            "bittern_gpl": 0.35,
            "available_bromine": 2100.0,
            "bittern_consumption": 6000.0,
            "chlorine_flow": 160.0
        }
        pred = predict_bromine_production(payload)
        self.assertGreater(pred["predicted_bromine_kg"], 0.0)
        self.assertLessEqual(pred["predicted_bromine_kg"], 2100.0)
        self.assertGreater(pred["predicted_recovery_pct"], 0.0)
        self.assertLessEqual(pred["predicted_recovery_pct"], 100.0)

    def test_recommendation_pipeline_guardrails(self):
        rec = generate_safe_recommendations(plant_id="S-3")
        self.assertIn("scenarios", rec)
        self.assertIn("safety_guardrails", rec)
        self.assertEqual(rec["safety_guardrails"]["is_actuator_connected"], False)
        self.assertTrue(rec["safety_guardrails"]["mandatory_review"])
        self.assertIn("FOR ENGINEER REVIEW ONLY", rec["safety_guardrails"]["warning_message"])

if __name__ == "__main__":
    unittest.main()
