# Production Deployment & Infrastructure Guide

## 1. System Requirements

### Hardware Sizing
- **CPU**: 4 Cores (x86_64 or ARM64)
- **RAM**: 8 GB RAM recommended (4 GB minimum)
- **Disk**: 50 GB SSD storage (accommodates historical sensor data and model checkpoints)
- **Network**: 100 Mbps LAN connectivity to DCS historian server

### Software Prerequisites
- **Operating System**: Linux (Ubuntu 22.04 LTS / RHEL 8+) or Windows Server 2022
- **Python**: Version `3.10` through `3.12`
- **Node.js**: Version `18.x` or `20.x` LTS (for frontend builds)
- **Database**: MySQL `8.0+` or MariaDB `10.6+`
- **Docker** (optional): Docker Engine `24.0+` and Docker Compose `2.20+`

---

## 2. Environment Configuration

Copy the sample environment template and populate your local credentials:

```bash
cp .env.example .env
```

### Key Environment Variables (`.env`)

```ini
# Environment Mode
APP_ENV=production
DEBUG=false
SECRET_KEY=change-in-production-to-strong-random-hex-key

# Database Connection
DB_USER=bromine_user
DB_PASSWORD=SecurePassword_2026!
DB_HOST=10.0.1.50
DB_PORT=3306
DB_NAME=bromine_plant_db
ALLOW_SQLITE_TEST_FALLBACK=false

# Server Settings
API_HOST=0.0.0.0
API_PORT=8000
API_WORKERS=4

# Safety Policy (Mandatory)
ACTUATION_POLICY=READ_ONLY_DECISION_SUPPORT
```

---

## 3. Standard Local / Virtualenv Deployment

### Step 1: Install Python Core Package
```bash
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install --upgrade pip
pip install -e ".[dev]"
```

### Step 2: Build the Frontend Production Bundle
```bash
cd frontend
npm install
npm run build
cd ..
```

### Step 3: Run Database Migrations & Initial Data Ingestion
```bash
python scripts/validate_data.py --input-dir data/raw/
python scripts/migrate_legacy_files.py
```

### Step 4: Launch Production API Gateway
```bash
# Using the preconfigured entrypoint launcher:
python start.py

# Or directly with Uvicorn:
uvicorn bromine_efficiency.api.main:app --host 0.0.0.0 --port 8000 --workers 4
```

---

## 4. Docker & Containerized Deployment

A production-ready multi-stage `Dockerfile` and `docker-compose.yml` are provided in the repository root.

### Build and Launch with Docker Compose
```bash
# Build frontend and Python container, then spin up MySQL & App:
docker compose up -d --build

# View container logs:
docker compose logs -f app
```

### Verify Service Health
```bash
curl -f http://localhost:8000/health
```

Expected JSON response:
```json
{
  "status": "healthy",
  "version": "2.0.0",
  "environment": "production",
  "actuation_policy": "READ_ONLY_DECISION_SUPPORT",
  "database": {
    "status": "connected",
    "database": "bromine_plant_db",
    "engine": "mysql"
  }
}
```

---

## 5. Reverse Proxy Configuration (Nginx)

For high-availability plant deployments, terminate SSL/TLS at Nginx and reverse-proxy to the Uvicorn workers:

```nginx
server {
    listen 80;
    server_name bromine-analytics.internal;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name bromine-analytics.internal;

    ssl_certificate     /etc/ssl/certs/bromine.crt;
    ssl_certificate_key /etc/ssl/private/bromine.key;

    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 90;
    }
}
```

---

## 6. Backup & Disaster Recovery

1. **Raw Telemetry Storage**: The directory `data/raw/` is configured as read-only. It should be backed up using daily incremental rsync / snapshots to enterprise cold storage.
2. **Model Checkpoints**: Serialized model artifacts in `models/approved/` are version-controlled alongside their SHA-256 digests in `models/model_metadata/`.
3. **Database Backups**:
   ```bash
   mysqldump -u bromine_user -p --single-transaction --quick bromine_plant_db > backup_$(date +%F).sql
   ```
