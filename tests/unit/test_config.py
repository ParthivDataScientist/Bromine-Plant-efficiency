"""
Unit tests for configuration loading and environment overrides.
"""

import os
import unittest
from bromine_efficiency.utils.config import get_settings

class TestConfiguration(unittest.TestCase):
    def setUp(self):
        self.settings = get_settings()

    def test_settings_load(self):
        self.assertIsNotNone(self.settings.root_dir)
        self.assertIn(self.settings.environment, ["development", "production", "testing"])
        self.assertEqual(self.settings.allow_direct_actuation, False)
        self.assertEqual(self.settings.mandatory_engineer_review, True)

    def test_database_url_formatting(self):
        url = self.settings.get_database_url()
        self.assertTrue(url.startswith("mysql+pymysql://"))
        self.assertIn(self.settings.db_name, url)

    def test_safety_limits_loading(self):
        safety = self.settings.get_safety_limits()
        self.assertIn("governance_rules", safety)
        self.assertEqual(safety["governance_rules"]["allow_dcs_direct_write"], False)
        self.assertIn("plant_envelopes", safety)
        self.assertIn("single_circular", safety["plant_envelopes"])
        self.assertIn("dual_circular", safety["plant_envelopes"])

if __name__ == "__main__":
    unittest.main()
