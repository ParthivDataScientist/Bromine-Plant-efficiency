"""
run_app.py — Bromine Analytics Web Application Launcher
========================================================
Single python script to launch the Bromine Plant Performance Analytics Web App:
    python run_app.py

Serves the React 18 SPA UI + FastAPI REST Endpoints at:
    http://localhost:8000
"""

import os
import sys

# Delegate to start.py
if __name__ == "__main__":
    HERE = os.path.dirname(os.path.abspath(__file__))
    start_script = os.path.join(HERE, "start.py")
    with open(start_script, "r", encoding="utf-8") as f:
        code = f.read()
    exec(compile(code, start_script, "exec"))
