"""
database.py — SQLAlchemy database connection pool for Bromine analytics
Enforces MySQL primary database connection only with NO SQLite fallback.
"""

import os
import sys
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base

MYSQL_URL = os.getenv("DB_URL", "mysql+pymysql://root:@localhost:3306/Bromine?charset=utf8mb4")

def get_engine():
    print(f"  [DATABASE] Connecting to MySQL database at '{MYSQL_URL}'...", flush=True)
    try:
        eng = create_engine(MYSQL_URL, pool_pre_ping=True)
        with eng.connect() as conn:
            conn.execute(text("SELECT 1"))
        print("  [DATABASE] Connected successfully to MySQL database 'Bromine'.", flush=True)
        return eng
    except Exception as err:
        error_msg = (
            "\n" + "=" * 80 + "\n"
            "  [DATABASE ERROR] COULD NOT CONNECT TO REAL MYSQL DATABASE!\n"
            "  " + "=" * 80 + "\n"
            f"  Target URL : {MYSQL_URL}\n"
            f"  Error      : {err}\n\n"
            "  CRITICAL: SQLite fallback is disabled by user instruction.\n"
            "  Please start your MySQL database server (e.g., MySQL / XAMPP / MariaDB)\n"
            "  and ensure the 'Bromine' database is running and accessible.\n"
            "  " + "=" * 80 + "\n"
        )
        print(error_msg, file=sys.stderr, flush=True)
        raise RuntimeError(f"Database connection failed: {err}")

engine = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
