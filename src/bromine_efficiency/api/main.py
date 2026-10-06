"""
main.py — Production FastAPI Application Root.
Serves standardized MLOps endpoints, mounts legacy analytical routers, and serves the React SPA.
"""

import os
import sys
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from bromine_efficiency.utils.config import get_settings
from bromine_efficiency.utils.logging import logger
from bromine_efficiency.api.routes import (
    health,
    data_status,
    predictions,
    recommendations,
    model_info,
    monitoring
)

# Initialize application
settings = get_settings()

app = FastAPI(
    title="Bromine Plant Performance Analytics API",
    description="Enterprise Industrial Decision Support & Predictive Modeling for Fleet Plants S-3 to S-10",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Register Standard Production Endpoints
app.include_router(health.router)
app.include_router(data_status.router)
app.include_router(predictions.router)
app.include_router(recommendations.router)
app.include_router(model_info.router)
app.include_router(monitoring.router)

# 2. Register Existing Fleet Routers for 100% Frontend Compatibility
try:
    # Add workspace root to sys.path so backend.app.routers can resolve
    root_str = str(settings.root_dir)
    if root_str not in sys.path:
        sys.path.insert(0, root_str)

    from backend.app.routers import (
        dashboard,
        compare,
        diagnostics,
        rca,
        ml_routes,
        mass_balance_routes,
        ml_production_routes,
        ml_refinement_routes,
        ml_prescriptive_routes,
        ml_simplified_routes,
        telemetry,
        ingestion,
        shift_patterns
    )

    app.include_router(dashboard.router)
    app.include_router(compare.router)
    app.include_router(diagnostics.router)
    app.include_router(rca.router)
    app.include_router(ml_routes.router)
    app.include_router(mass_balance_routes.router)
    app.include_router(ml_production_routes.router)
    app.include_router(ml_refinement_routes.router)
    app.include_router(ml_prescriptive_routes.router)
    app.include_router(ml_simplified_routes.router)
    app.include_router(telemetry.router)
    app.include_router(ingestion.router)
    app.include_router(shift_patterns.router)
    logger.info("Successfully mounted all 13 legacy fleet analytics routers.")
except Exception as e:
    logger.warning(f"Note on legacy routers registration: {e}")

# 3. Mount React SPA Static Build Files
FRONTEND_DIST = settings.root_dir / "frontend" / "dist"

if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # API requests bypass SPA fallback
        if full_path.startswith("api/") or full_path in ("docs", "redoc", "openapi.json"):
            return {"error": "Endpoint not found"}

        candidate_file = FRONTEND_DIST / full_path
        if candidate_file.exists() and candidate_file.is_file():
            return FileResponse(str(candidate_file))

        # Fallback to index.html with no-cache headers for client-side routing
        index_file = FRONTEND_DIST / "index.html"
        if index_file.exists():
            response = FileResponse(str(index_file))
            response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
            return response
        return {"message": "Frontend build index.html not found. Run 'npm run build' in frontend directory."}

def main():
    """CLI launcher for uvicorn server."""
    import uvicorn
    uvicorn.run(
        "bromine_efficiency.api.main:app",
        host=settings.api_host,
        port=settings.api_port,
        reload=settings.api_reload,
        log_level=settings.log_level.lower()
    )

if __name__ == "__main__":
    main()
