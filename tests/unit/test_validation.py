"""
Unit tests for data schema validation and quality checks.
"""

import unittest
import pandas as pd
from bromine_efficiency.validation.schema_validation import validate_dataframe_schema
from bromine_efficiency.validation.quality_checks import check_data_quality

class TestDataValidation(unittest.TestCase):

    def test_schema_validator(self):
        # Valid plant DataFrame
        valid_df = pd.DataFrame({
            'plant_id': ['S-3', 'S-3'],
            'date': ['2026-04-01', '2026-04-01'],
            'shift': ['Shift 1', 'Shift 1'],
            'time': ['08:00:00', '08:15:00'],
            'bittern_flow': [380.0, 385.0]
        })
        is_valid, errors = validate_dataframe_schema(valid_df, "plant")
        self.assertTrue(is_valid)
        self.assertEqual(len(errors), 0)

        # Incomplete DataFrame missing plant_id
        invalid_df = pd.DataFrame({
            'date': ['2026-04-01'],
            'shift': ['Shift 1']
        })
        is_valid2, errors2 = validate_dataframe_schema(invalid_df, "plant")
        self.assertFalse(is_valid2)
        self.assertTrue(any("plant_id" in e for e in errors2))

    def test_quality_check_metrics(self):
        df = pd.DataFrame({
            'plant_id': ['S-3', 'S-3', 'S-3'],
            'date': ['2026-04-01', '2026-04-01', '2026-04-01'],
            'shift': ['Shift 1', 'Shift 1', 'Shift 2'], # Duplicate row 0 and 1
            'available_bromine': [1000.0, 1000.0, 1200.0],
            'hpl_base_br2_kg': [500.0, 500.0, 600.0]
        })
        report = check_data_quality(df)
        self.assertEqual(report["total_rows"], 3)
        self.assertEqual(report["duplicate_records_count"], 1)

if __name__ == "__main__":
    unittest.main()
