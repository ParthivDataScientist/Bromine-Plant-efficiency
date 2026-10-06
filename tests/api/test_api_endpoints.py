"""
API endpoint tests verifying status, responses, and safety guardrails.
"""

import unittest
from fastapi.testclient import TestClient
from bromine_efficiency.api.main import app

class TestAPIEndpoints(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_health_endpoint(self):
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("status", data)
        self.assertEqual(data["version"], "2.0.0")
        self.assertIn("actuation_policy", data)
        self.assertTrue("disabled" in data["actuation_policy"].lower() or "read_only" in data["actuation_policy"].lower())

    def test_data_status_endpoint(self):
        resp = self.client.get("/data-status")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("latest_refresh", data)
        self.assertIn("active_fleet_plants", data)

    def test_predict_endpoint(self):
        payload = {
            "plant_id": "S-3",
            "bittern_gpl": 0.30,
            "available_bromine": 1800.0,
            "bittern_consumption": 6000.0,
            "chlorine_flow": 150.0,
            "bittern_flow": 380.0
        }
        resp = self.client.post("/predict", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("predicted_bromine_kg", data)
        self.assertIn("predicted_recovery_pct", data)
        self.assertLessEqual(data["predicted_bromine_kg"], 1800.0) # Physical ceiling check

    def test_recommendations_endpoint(self):
        payload = {
            "plant_id": "S-3",
            "bittern_gpl": 0.30,
            "available_bromine": 1800.0,
            "bittern_consumption": 6000.0
        }
        resp = self.client.post("/recommendations", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("scenarios", data)
        self.assertGreater(len(data["scenarios"]), 0)
        self.assertIn("safety_guardrails", data)
        self.assertEqual(data["safety_guardrails"]["is_actuator_connected"], False)
        self.assertTrue(data["safety_guardrails"]["mandatory_review"])

    def test_model_info_endpoint(self):
        resp = self.client.get("/model-info")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("model_name", data)
        self.assertIn("version", data)

    def test_monitoring_endpoint(self):
        resp = self.client.get("/monitoring")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("monitoring_status", data)
        self.assertIn("feature_drift_alerts", data)

if __name__ == "__main__":
    unittest.main()
