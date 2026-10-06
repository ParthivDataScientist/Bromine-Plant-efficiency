import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from fastapi.testclient import TestClient
from backend.app.main import app

if __name__ == "__main__":
    client = TestClient(app)
    r = client.get('/api/rca/events?limit=1')
    events = r.json().get('events', [])
    if events:
        ev = events[0]
        plant_id, date, shift = ev['plant_id'], ev['date'], ev['shift']

        print(f"Testing Scatter Plot for Plant {plant_id} ({date} {shift}):\n")
        for param in ['specific_acid', 'specific_chlorine', 'specific_so2', 'bittern_flow', 'chlorine_flow']:
            res = client.get(f'/api/rca/event/{plant_id}/{date}/{shift}/scatter?parameter_id={param}')
            data = res.json()
            xs = [pt['x'] for pt in data.get('scatter_points', [])]
            min_x = min(xs) if xs else 0
            max_x = max(xs) if xs else 0
            unit = data.get('parameter', {}).get('unit', '').encode('ascii', 'ignore').decode('ascii')
            name = data.get('parameter', {}).get('name', param).encode('ascii', 'ignore').decode('ascii')
            print(f"Parameter: {name:25s} | Observations: {len(xs):4d} | X Range: {min_x:8.2f} to {max_x:8.2f} {unit:12s} | Corr r: {data.get('correlation_r')}")

