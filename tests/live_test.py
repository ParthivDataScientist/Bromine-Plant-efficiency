import urllib.request
import urllib.parse
import json
import sys
import io

# Force stdout to UTF-8
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

BASE_URL = "http://127.0.0.1:8000"

results = []

def test_endpoint(name, path, method="GET", body=None):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url, method=method)
    if body:
        req.add_header('Content-Type', 'application/json')
        data = json.dumps(body).encode('utf-8')
    else:
        data = None

    try:
        with urllib.request.urlopen(req, data=data, timeout=15) as response:
            status = response.status
            content = response.read().decode('utf-8')
            json_data = json.loads(content)
            print(f"[PASS] {name} ({path}) -> HTTP {status}")
            results.append((name, True, f"HTTP {status}", json_data))
            return True, json_data
    except Exception as e:
        print(f"[FAIL] {name} ({path}) -> Error: {e}")
        results.append((name, False, str(e), None))
        return False, None

def run_all_tests():
    print("=" * 75)
    print("BROMINE PLANT SUITE -- LIVE FEATURE & API TEST AUDIT")
    print("=" * 75)

    # 1. Executive Dashboard APIs
    test_endpoint("Dashboard KPI Summary", "/api/kpi?date_from=2026-04-01&date_to=2026-04-30")
    test_endpoint("Trends Time-series", "/api/charts/trends?date_from=2026-04-01&date_to=2026-04-30&granularity=day")
    test_endpoint("4-in-1 Primary Combo", "/api/charts/combo-yield-gpl?date_from=2026-04-01&date_to=2026-04-30&granularity=day")
    test_endpoint("Input Elements Combo", "/api/charts/combo-input-elements?date_from=2026-04-01&date_to=2026-04-30&granularity=day")
    test_endpoint("Bromine Distribution Waterfall", "/api/charts/bromine-distribution?date_from=2026-04-01&date_to=2026-04-30")
    test_endpoint("Pearson Correlation Matrix", "/api/correlations?date_from=2026-04-01&date_to=2026-04-30")
    test_endpoint("Operational Drivers", "/api/charts/drivers?date_from=2026-04-01&date_to=2026-04-30")

    # 2. 5-Min Telemetry Engine
    ok, dates_data = test_endpoint("5-Min Telemetry Dates Discovery", "/api/telemetry/dates")
    test_date = "2026-04-15"
    if ok and dates_data and "latest_date" in dates_data:
        test_date = dates_data["latest_date"]
    
    test_endpoint("5-Min Telemetry Single-Day 288-pt Query", f"/api/telemetry/day?date={test_date}&plant_id=S-3&shift=All")

    # 3. Compare Timeline
    test_endpoint("Compare Available Dates", "/api/compare/dates")
    test_endpoint("Compare Period 1 vs Period 2", "/api/compare?period1_from=2026-04-01&period1_to=2026-04-14&period2_from=2026-04-15&period2_to=2026-04-30")

    # 4. Root Cause Analysis
    test_endpoint("RCA Multi-Regime Analysis", "/api/rca/analysis?cohort=ALL&regime=STEADY_STATE")
    test_endpoint("RCA Traceability Records", "/api/rca/traceability?cohort=ALL&regime=STEADY_STATE")

    # 5. ML Operations & Prescriptive Advisory (v2 Engine)
    pred_payload = {
        "plant_id": "S-3",
        "bittern_gpl": 0.30,
        "available_bromine": 1800.0,
        "bittern_consumption": 6000.0,
        "prev_shift_produced_br2": 850.0,
        "chlorine_flow": 150.0,
        "bittern_flow": 850.0,
        "water_flow": 1400.0,
        "acid_flow": 650.0,
        "blower_rpm": 740.0
    }
    test_endpoint("ML Production Predictor (v2)", "/api/ml/v2/predict", method="POST", body=pred_payload)

    recom_payload = {
        "plant_id": "S-3",
        "bittern_gpl": 0.30,
        "available_bromine": 1800.0,
        "bittern_consumption": 6000.0,
        "prev_shift_produced_br2": 850.0,
        "current_chlorine_flow": 180.0,
        "current_bittern_flow": 850.0,
        "current_water_flow": 1400.0,
        "current_acid_flow": 650.0,
        "current_blower_rpm": 720.0
    }
    test_endpoint("ML Prescriptive Optimization Advisory", "/api/ml/v2/recommend", method="POST", body=recom_payload)
    test_endpoint("ML Model Validation (v2 Performance)", "/api/ml/v2/model-performance?plant_id=S-3")

    # 6. AI Diagnostics Engine
    test_endpoint("AI Diagnostics & Anomaly Engine", "/api/diagnostics?regime=STEADY_STATE")

    print("=" * 75)
    passed = sum(1 for _, ok, _, _ in results if ok)
    total = len(results)
    print(f"AUDIT SUMMARY: {passed}/{total} ENDPOINTS PASSED ({100*passed/total:.1f}%)")
    print("=" * 75)

if __name__ == "__main__":
    run_all_tests()
