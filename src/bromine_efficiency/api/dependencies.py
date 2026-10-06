"""
dependencies.py — FastAPI dependency injection providers.
"""

from typing import Generator
from sqlalchemy.orm import Session
from bromine_efficiency.utils.config import get_settings, Settings
from bromine_efficiency.ingestion.connectors import connector

def get_app_settings() -> Settings:
    """Provides application configuration settings."""
    return get_settings()

def get_db_session() -> Generator[Session, None, None]:
    """Provides scoped database session."""
    yield from connector.get_session()
