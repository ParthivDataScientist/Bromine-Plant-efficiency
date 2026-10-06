"""
database.py — SQLAlchemy database connection pool for Bromine analytics.
Delegates to unified resilient DatabaseConnector with health checks and testing support.
"""

import os
from sqlalchemy.orm import declarative_base

try:
    from bromine_efficiency.ingestion.connectors import connector
    engine = connector.get_engine()
    SessionLocal = connector._session_factory
except Exception:
    from sqlalchemy import create_engine
    MYSQL_URL = os.getenv("DB_URL", "mysql+pymysql://root:@localhost:3306/Bromine?charset=utf8mb4")
    try:
        engine = create_engine(MYSQL_URL, pool_pre_ping=True)
    except Exception:
        engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    from sqlalchemy.orm import sessionmaker
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

