# ==============================================================================
# Multi-Stage Dockerfile for Bromine Plant Efficiency Analytics Platform
# Stage 1: Frontend Asset Compilation (Node.js 20 LTS)
# Stage 2: Production Python Runtime (Python 3.12 Slim)
# ==============================================================================

# --- Stage 1: Build React Frontend ---
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci --quiet

COPY frontend/ ./
RUN npm run build

# --- Stage 2: Production Python Backend & Web Server ---
FROM python:3.12-slim AS final

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_ENV=production \
    PORT=8000

WORKDIR /app

# Install system dependencies (curl for healthchecks, gcc if needed)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy python project dependencies
COPY pyproject.toml README.md ./
COPY src/ ./src/
COPY configs/ ./configs/
COPY models/ ./models/
COPY backend/ ./backend/
COPY scripts/ ./scripts/

# Install application package
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir .

# Copy compiled frontend assets from Stage 1
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

# Create unprivileged application user
RUN useradd -m -u 1000 appuser && \
    chown -R appuser:appuser /app

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

ENTRYPOINT ["uvicorn", "bromine_efficiency.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
