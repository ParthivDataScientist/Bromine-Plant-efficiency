"""
test_anomaly_filtering.py — Verifies that shifts where produced > available bromine are strictly excluded.
"""
import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from fastapi.testclient import TestClient
from backend.app.main import app

def run_tests():
    client = TestClient(app)
    
    print("1. Testing Dashboard endpoint (/api/dashboard)...")
    r1 = client.get("/api/dashboard?date_from=2025-04-01&date_to=2026-06-30&plant=All&shift=All")
    assert r1.status_code == 200, f"Dashboard failed: {r1.status_code} {r1.text}"
    d_data = r1.json()
    kpi = d_data["kpi"]
    print(f"  Dashboard Overall Recovery: {kpi['recovery_efficiency_pct']}%")
    assert kpi["recovery_efficiency_pct"] <= 100.0, "Recovery % exceeded 100%!"
    
    # Check plant table in dashboard
    for p in d_data["section5"]:
        print(f"  Plant {p['plant_id']} Recovery: {p['recovery_pct']}%")
        assert p["recovery_pct"] <= 100.0, f"Plant {p['plant_id']} recovery exceeded 100%!"

    print("\n2. Testing Compare endpoint (/api/compare)...")
    r2 = client.get("/api/compare?period_a_from=2025-05-01&period_a_to=2025-05-31&period_b_from=2026-05-01&period_b_to=2026-05-31")
    assert r2.status_code == 200
    comp_data = r2.json()
    print(f"  Compare Period A Recovery: {comp_data['period_a']['kpi']['recovery_efficiency_pct']}%")
    print(f"  Compare Period B Recovery: {comp_data['period_b']['kpi']['recovery_efficiency_pct']}%")
    assert comp_data['period_a']['kpi']['recovery_efficiency_pct'] <= 100.0
    assert comp_data['period_b']['kpi']['recovery_efficiency_pct'] <= 100.0

    print("\n3. Testing RCA Performance endpoint (/api/rca/performance)...")
    r3 = client.get("/api/rca/performance?date_from=2025-04-01&date_to=2026-06-30&cohort_filter=ALL")
    assert r3.status_code == 200
    rca_perf = r3.json()
    max_rec = max([p["recovery_pct"] for p in rca_perf["points"]]) if rca_perf["points"] else 0
    print(f"  RCA Performance Points Count: {len(rca_perf['points'])}, Max Recovery %: {max_rec}%")
    assert max_rec <= 100.0, f"Found RCA point with Recovery > 100%: {max_rec}%"

    print("\n4. Testing RCA Records Traceability endpoint (/api/rca/records)...")
    r4 = client.get("/api/rca/records?date_from=2025-04-01&date_to=2026-06-30&cohort=ALL&limit=500")
    assert r4.status_code == 200
    trace_data = r4.json()
    for rec in trace_data["records"]:
        rec_val = rec.get("recovery_pct", 0)
        assert rec_val <= 100.0, f"Found record in traceability with recovery > 100%: {rec_val}% (Plant {rec['plant_id']} {rec['date']} {rec['shift']})"

    print("\n ALL ANOMALY FILTERING TESTS PASSED SUCCESSFULLY! No excess bromine records are displayed anywhere.")

if __name__ == "__main__":
    run_tests()
