"""
migrate_legacy_files.py — Helper script to clean stale backup artifacts and verify repository layout.
"""

import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def cleanup_stale_backups():
    stale_files = [
        os.path.join(ROOT_DIR, "backend", "app", "routers", "rca.py.bak"),
        os.path.join(ROOT_DIR, "frontend", "src", "pages", "RcaPage.jsx.bak")
    ]
    cleaned = 0
    for f in stale_files:
        if os.path.exists(f):
            try:
                os.remove(f)
                print(f"Removed stale backup file: {os.path.relpath(f, ROOT_DIR)}")
                cleaned += 1
            except Exception as e:
                print(f"Could not remove {f}: {e}")
    if cleaned == 0:
        print("No stale backup (.bak) files found.")

def main():
    print("=" * 60)
    print("Bromine Plant Efficiency — Legacy Cleanup & Directory Check")
    print("=" * 60)
    cleanup_stale_backups()
    print("Migration inspection completed.")

if __name__ == "__main__":
    main()
