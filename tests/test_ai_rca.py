import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from fastapi.testclient import TestClient
from backend.app.main import app

if __name__ == "__main__":
    client = TestClient(app)

    # 1. Test without API key to verify clean 400 error message
    print("1. Testing AI endpoint without key (expecting 400 validation message)...")
    r1 = client.post("/api/rca/event/S-5/2026-04-13/Shift 2/ai-analysis", json={})
    assert r1.status_code == 400, f"Expected 400, got: {r1.status_code}"
    print("   Error detail:", r1.json()["detail"])

    # 2. Test with dummy invalid key to verify Gemini API error handling
    print("\n2. Testing AI endpoint with dummy key to verify Gemini error handling...")
    r2 = client.post("/api/rca/event/S-5/2026-04-13/Shift 2/ai-analysis", json={"api_key": "AIzaSyDummyKeyTest12345"})
    print("   Status code:", r2.status_code)
    print("   Response:", r2.json())

    print("\n ALL GEMINI AI BACKEND ROUTE TESTS COMPLETED!")

