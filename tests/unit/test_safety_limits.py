"""
Unit tests for plant rules, stoichiometric constraints, and safety limit enforcement.
"""

import unittest
from bromine_efficiency.validation.plant_rules import (
    calculate_theoretical_chlorine_demand,
    check_plant_operating_boundaries
)
from bromine_efficiency.optimization.constraints import (
    get_controllable_bounds,
    validate_operating_setpoints
)

class TestSafetyLimits(unittest.TestCase):

    def test_stoichiometric_chlorine_demand(self):
        # 400 m3/h at 0.30 g/L -> 400 * 0.30 * 0.4437 = 53.244 kg/h
        cl2 = calculate_theoretical_chlorine_demand(400.0, 0.30)
        self.assertAlmostEqual(cl2, 53.244, places=2)

    def test_single_circular_boundary_enforcement(self):
        # S-3 has max hydraulic design of 420 m3/h
        # Theoretical Cl2 demand is 380 * 0.30 * 0.4437 = 50.58 kg/h, so 52.0 kg/h is ~1.03x (safe)
        res_safe = check_plant_operating_boundaries(
            plant_id="S-3",
            bittern_flow=380.0,
            chlorine_flow=52.0,
            bittern_gpl=0.30
        )
        self.assertIn(res_safe["status"], ["SAFE", "WARNING"])

        # Overload hydraulic throughput: 550 m3/h on S-3 must trigger critical violation
        res_overload = check_plant_operating_boundaries(
            plant_id="S-3",
            bittern_flow=550.0,
            chlorine_flow=150.0,
            bittern_gpl=0.30
        )
        self.assertEqual(res_overload["status"], "CRITICAL")
        self.assertTrue(any("Hydraulic overload" in v for v in res_overload["violations"]))

    def test_vibration_critical_trip_check(self):
        # Vibration > 5.5 mm/s must be flagged as critical
        res_vib = check_plant_operating_boundaries(
            plant_id="S-5",
            bittern_flow=480.0,
            chlorine_flow=200.0,
            bittern_gpl=0.30,
            vibration_rms=6.2
        )
        self.assertEqual(res_vib["status"], "CRITICAL")
        self.assertTrue(any("vibration" in v.lower() for v in res_vib["violations"]))

    def test_setpoint_validator(self):
        # Valid setpoint for S-3
        valid, _ = validate_operating_setpoints("S-3", {"bittern_flow_mean": 380.0, "chlorine_flow_mean": 160.0})
        self.assertTrue(valid)

        # Extreme chlorine setpoint (500 kg/h on S-3) must be invalid
        invalid, violations = validate_operating_setpoints("S-3", {"chlorine_flow_mean": 500.0})
        self.assertFalse(invalid)
        self.assertTrue(len(violations) > 0)

if __name__ == "__main__":
    unittest.main()
