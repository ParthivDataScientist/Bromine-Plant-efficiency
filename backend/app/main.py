"""
main.py — FastAPI application entry point
"""

import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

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

try:
    from bromine_efficiency.api.routes import (
        health,
        data_status,
        predictions,
        recommendations,
        model_info,
        monitoring
    )
    _STANDARD_ROUTES = True
except Exception:
    _STANDARD_ROUTES = False

app = FastAPI(
    title="Bromine Plant Performance Analytics API",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Enable CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register standard production endpoints if available
if _STANDARD_ROUTES:
    app.include_router(health.router)
    app.include_router(data_status.router)
    app.include_router(predictions.router)
    app.include_router(recommendations.router)
    app.include_router(model_info.router)
    app.include_router(monitoring.router)

# Register API routers (MUST be registered before SPA catch-all route)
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

# Serve Frontend static build files if available
FRONTEND_DIST = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend", "dist")

if os.path.exists(FRONTEND_DIST):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # API requests bypass SPA fallback
        if full_path.startswith("api/"):
            return {"error": "Endpoint not found"}
        
        file_path = os.path.join(FRONTEND_DIST, full_path)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
        
        # Fallback to index.html for client-side SPA routing with no-cache headers
        response = FileResponse(os.path.join(FRONTEND_DIST, "index.html"))
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        return response

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=8000, reload=True)
