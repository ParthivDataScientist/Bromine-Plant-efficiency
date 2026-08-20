"""
test_rca_api.py — Verification script for RCA backend endpoints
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
    
    print("Testing GET /api/rca/overview...")
    r1 = client.get("/api/rca/overview?date_from=2026-04-01&date_to=2026-04-30")
    assert r1.status_code == 200, f"Failed: {r1.status_code} {r1.text}"
    overview = r1.json()
    print("  Overview thresholds:", overview["thresholds"])

    print("\nTesting GET /api/rca/performance with multi-select (WORST,BASELINE)...")
    r2 = client.get("/api/rca/performance?date_from=2026-04-01&date_to=2026-04-30&cohort_filter=WORST,BASELINE")
    assert r2.status_code == 200
    perf = r2.json()
    print(f"  Filtered points count: {len(perf['points'])}")
    if perf['points']:
        print("  Sample point in MT:", perf['points'][0])

    print("\nTesting GET /api/rca/events (verifying MT fields and available/produced bromine)...")
    r3 = client.get("/api/rca/events?date_from=2026-04-01&date_to=2026-04-30")
    assert r3.status_code == 200
    events_data = r3.json()
    print(f"  Total abnormal events: {events_data['total_abnormal_events']}")
    
    if events_data["events"]:
        ev = events_data["events"][0]
        print(f"  First event fields: Available={ev.get('available_bromine_mt')} MT, Produced={ev.get('bromine_produced_mt')} MT, Loss={ev.get('production_loss_mt')} MT")
        assert "available_bromine_mt" in ev and "bromine_produced_mt" in ev

        p_id = ev["plant_id"]
        dt = ev["date"]
        sh = ev["shift"]
        print(f"\nTesting GET /api/rca/event/{p_id}/{dt}/{sh}/analysis...")
        r4 = client.get(f"/api/rca/event/{p_id}/{dt}/{sh}/analysis")
        assert r4.status_code == 200
        analysis = r4.json()
        print("  Event summary (in MT):", analysis["event_summary"])

    print("\n ALL RCA VERIFICATION TESTS PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    run_tests()
