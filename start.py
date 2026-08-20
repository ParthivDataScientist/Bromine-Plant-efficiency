"""
start.py — One-click launcher for the Bromine Plant Analytics Application.
Ensures paths, checks MySQL database connection, and launches FastAPI + React SPA on port 8000.
"""

import os
import sys
import time
import subprocess
import webbrowser

# ── Ensure Root Directory in sys.path ──────────────────────────────────────────
ROOT_DIR     = os.path.dirname(os.path.abspath(__file__))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")
PORT         = 8000
URL          = f"http://localhost:{PORT}"

# ── Coloured log helper ────────────────────────────────────────────────────────
RESET  = "\033[0m"
BOLD   = "\033[1m"
GREEN  = "\033[92m"
YELLOW = "\033[93m"
CYAN   = "\033[96m"
RED    = "\033[91m"

def log(tag: str, msg: str, color: str = GREEN) -> None:
    print(f"  {color}{BOLD}[{tag}]{RESET}  {msg}")


# ── Kill any process already on port 8000 ─────────────────────────────────────
def kill_port(port: int) -> None:
    try:
        result = subprocess.run(
            ["netstat", "-ano"], capture_output=True, text=True, timeout=10
        )
        for line in result.stdout.splitlines():
            if f":{port} " in line and "LISTENING" in line:
                pid = line.strip().split()[-1]
                subprocess.run(["taskkill", "/F", "/PID", pid], capture_output=True, timeout=5)
                log("CLEANUP", f"Freed port {port} (stopped previous process PID {pid})", YELLOW)
                time.sleep(0.5)
                break
    except Exception:
        pass


# ── Build React SPA ────────────────────────────────────────────────────────────
def build_frontend() -> bool:
    dist_index = os.path.join(FRONTEND_DIR, "dist", "index.html")
    if os.path.exists(dist_index) and "--rebuild" not in sys.argv:
        log("BUILD", "Pre-built frontend found in dist/. Fast launch enabled.", GREEN)
        return True

    log("BUILD", "Building React frontend (npm run build)...", YELLOW)
    try:
        subprocess.run(
            ["npm", "run", "build"],
            cwd=FRONTEND_DIR,
            capture_output=False,
            check=True,
            timeout=120,
            shell=True,
        )
        log("BUILD", "Frontend built successfully!", GREEN)
        return True
    except subprocess.CalledProcessError as err:
        log("BUILD", f"Build FAILED (exit code {err.returncode}). Serving existing dist/ if present.", RED)
        return False
    except Exception as e:
        log("BUILD", f"Build exception: {e}. Serving existing dist/ if present.", RED)
        return False


# ── Verify database connection ─────────────────────────────────────────────────
def check_database() -> None:
    log("DATABASE", "Connecting to MySQL database...", CYAN)
    try:
        from backend.app.database import engine
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text("SELECT 1")).scalar()
        log("DATABASE", "Connected successfully to MySQL database 'Bromine'.", GREEN)
    except Exception as exc:
        log("DATABASE", f"CRITICAL CONNECTION FAILURE: {exc}", RED)
        print(
            f"\n  {RED}[ERROR]{RESET} "
            "Please ensure MySQL server is running (XAMPP / MySQL Service / MariaDB) "
            "then re-run `python start.py`.\n"
        )
        sys.exit(1)


# ── Entry point ────────────────────────────────────────────────────────────────
def main() -> None:
    print(f"""{CYAN}{BOLD}
=============================================================
     Bromine Plant Performance Analytics Suite
     FastAPI + React 18 + Prescriptive ML + MySQL
=============================================================
{RESET}""")

    kill_port(PORT)
    build_frontend()
    check_database()

    log("SERVER", f"Starting FastAPI Server on {URL}", CYAN)
    log("DOCS",   f"Swagger API Documentation: {URL}/docs", GREEN)
    log("STATUS", f"Application is LIVE at {URL} (Keep this terminal running)", GREEN)

    try:
        webbrowser.open(URL)
    except Exception:
        pass

    try:
        from backend.app.main import app
        import uvicorn
        uvicorn.run(app, host="0.0.0.0", port=PORT, log_level="info")
    except Exception as e:
        log("SERVER", f"Failed to start server: {e}", RED)


if __name__ == "__main__":
    main()


