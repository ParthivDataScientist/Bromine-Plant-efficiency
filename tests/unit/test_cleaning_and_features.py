"""
Unit tests for data cleaning, stoichiometric transformations, and feature stage registry.
"""

import unittest
import pandas as pd
import numpy as np

from bromine_efficiency.processing.transformations import calculate_derived_chemical_metrics
from bromine_efficiency.processing.outliers import filter_steady_state_records, tag_iqr_outliers
from bromine_efficiency.features.feature_registry import is_feature_leakage_safe, get_features_for_stage

class TestCleaningAndFeatures(unittest.TestCase):

    def test_stoichiometric_recovery_calculation(self):
        df = pd.DataFrame({
            'available_bromine': [1000.0, 2000.0, 0.0],
            'hpl_base_br2_kg': [500.0, 1200.0, 100.0],
            'chlorine_consumption': [250.0, 600.0, 50.0],
            'acid_consumption': [300.0, 700.0, 80.0],
            'bittern_gpl': [0.30, 0.35, 0.20],
            'bittern_consumption': [3333.3, 5714.2, 0.0]
        })
        transformed = calculate_derived_chemical_metrics(df)

        self.assertAlmostEqual(transformed.at[0, 'recovery_pct'], 50.0)
        self.assertAlmostEqual(transformed.at[1, 'recovery_pct'], 60.0)
        self.assertTrue(np.isnan(transformed.at[2, 'recovery_pct']))

        # Specific chlorine (kg Cl2 / MT Br2)
        # Row 0: 250 kg / 0.5 MT = 500 kg / MT
        self.assertAlmostEqual(transformed.at[0, 'specific_chlorine'], 500.0)

    def test_steady_state_anomaly_filtering(self):
        df = pd.DataFrame({
            'available_bromine': [1000.0, 1500.0, 1200.0],
            'hpl_base_br2_kg': [500.0, 1800.0, 600.0], # Row 1 has 1800 > 1500 (>100% recovery)
            'recovery_pct': [50.0, 120.0, 50.0]
        })
        steady, flagged = filter_steady_state_records(df)
        self.assertEqual(len(steady), 2)
        self.assertEqual(len(flagged), 1)
        self.assertEqual(flagged.iloc[0]['recovery_pct'], 120.0)

    def test_leakage_guard_definitions(self):
        # Target variables and future leakage columns must be marked unsafe
        self.assertFalse(is_feature_leakage_safe("hpl_base_br2_kg"))
        self.assertFalse(is_feature_leakage_safe("effluent_loss"))
        self.assertFalse(is_feature_leakage_safe("mass_balance_closure_pct"))

        # Pre-shift and initial shift variables must be safe
        self.assertTrue(is_feature_leakage_safe("plant_id"))
        self.assertTrue(is_feature_leakage_safe("bittern_gpl"))
        self.assertTrue(is_feature_leakage_safe("bittern_flow_mean"))

if __name__ == "__main__":
    unittest.main()
