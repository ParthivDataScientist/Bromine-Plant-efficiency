"""
connectors.py — Resilient Database Connection Engine & Session Factory
Enforces lazy connection instantiation, connection health monitoring, and connection pooling.
"""

from typing import Dict, Any, Optional
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool
from bromine_efficiency.utils.config import get_settings
from bromine_efficiency.utils.logging import logger
from bromine_efficiency.utils.exceptions import DatabaseConnectionError

Base = declarative_base()

class DatabaseConnector:
    """Manages SQLAlchemy Engine lifecycle with lazy evaluation and health checks."""

    def __init__(self):
        self.settings = get_settings()
        self._engine: Optional[Engine] = None
        self._session_factory = None
        self._is_sqlite_fallback: bool = False

    def get_engine(self) -> Engine:
        """Lazily creates and returns the SQLAlchemy database engine."""
        if self._engine is not None:
            return self._engine

        target_url = self.settings.get_database_url()
        try:
            logger.info(f"Connecting to primary database: {self.settings.db_name}@{self.settings.db_host}:{self.settings.db_port}")
            engine = create_engine(
                target_url,
                pool_pre_ping=True,
                pool_recycle=1800,
                connect_args={"connect_timeout": 5}
            )
            # Test immediate connectivity
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Primary MySQL database connected successfully.")
            self._engine = engine
            self._session_factory = sessionmaker(autocommit=False, autoflush=False, bind=self._engine)
            return self._engine

        except Exception as exc:
            if self.settings.allow_sqlite_test_fallback:
                logger.warning(
                    f"Primary database connection failed ({exc}). "
                    "Engaging in-memory SQLite fallback for test/offline execution."
                )
                sqlite_engine = create_engine(
                    "sqlite:///:memory:",
                    connect_args={"check_same_thread": False},
                    poolclass=StaticPool
                )
                self._engine = sqlite_engine
                self._is_sqlite_fallback = True
                self._session_factory = sessionmaker(autocommit=False, autoflush=False, bind=self._engine)
                self.initialize_schema(self._engine)
                return self._engine
            else:
                logger.error(f"Critical Database Connection Failure: {exc}")
                raise DatabaseConnectionError(f"Could not connect to database at {target_url}: {exc}")

    @property
    def is_sqlite_fallback(self) -> bool:
        return self._is_sqlite_fallback

    def get_session(self):
        """Yields a database session context."""
        engine = self.get_engine()
        if self._session_factory is None:
            self._session_factory = sessionmaker(autocommit=False, autoflush=False, bind=engine)
        session = self._session_factory()
        try:
            yield session
        finally:
            session.close()

    def check_connection(self) -> Dict[str, Any]:
        """Performs non-blocking liveness check."""
        try:
            engine = self.get_engine()
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return {
                "status": "connected",
                "database": "sqlite_memory" if self._is_sqlite_fallback else self.settings.db_name,
                "engine": "sqlite" if self._is_sqlite_fallback else "mysql",
                "is_fallback": self._is_sqlite_fallback
            }
        except Exception as e:
            return {
                "status": "disconnected",
                "error": str(e),
                "is_fallback": self._is_sqlite_fallback
            }

    def initialize_schema(self, engine: Engine):
        """Initializes database schema tables if missing."""
        autoincrement_syntax = "AUTOINCREMENT" if "sqlite" in str(engine.url) else "AUTO_INCREMENT"
        double_type = "REAL" if "sqlite" in str(engine.url) else "DOUBLE"
        timestamp_type = "TIMESTAMP DEFAULT CURRENT_TIMESTAMP"

        with engine.begin() as conn:
            # Table: plant (15-min continuous logs)
            conn.execute(text(f"""
                CREATE TABLE IF NOT EXISTS plant (
                    id INTEGER PRIMARY KEY {autoincrement_syntax},
                    plant_id VARCHAR(50) NOT NULL,
                    date DATE NOT NULL,
                    shift VARCHAR(50) NOT NULL,
                    time TIME NOT NULL,
                    bittern_flow {double_type},
                    bittern_pres {double_type},
                    chlorine_flow {double_type},
                    chlorine_pres {double_type},
                    water_flow {double_type},
                    water_pres {double_type},
                    so2_flow {double_type},
                    so2_pres {double_type},
                    sulphur_flow {double_type},
                    circulation_pressure_ab1_top {double_type},
                    circulation_pressure_ab1_mid {double_type},
                    circulation_pressure_ab1_botm {double_type},
                    circulation_pressure_ab2_top {double_type},
                    circulation_pressure_ab2_mid {double_type},
                    circulation_pressure_ab2_botm {double_type},
                    ph_1 {double_type},
                    ph_2 {double_type},
                    air_pressure {double_type},
                    vibration_indicator {double_type},
                    manometer_suction_pressure {double_type},
                    manometer_discharge_pressure {double_type},
                    manometer_ducting_pressure {double_type},
                    acid_flow {double_type},
                    bittern_temp {double_type},
                    bittern_pump_rpm {double_type},
                    bittern_pump_current {double_type},
                    blower_rpm {double_type},
                    blower_current {double_type},
                    ph_3 {double_type},
                    created_at {timestamp_type}
                )
            """))

            # Table: plant_summary (Shift performance)
            conn.execute(text(f"""
                CREATE TABLE IF NOT EXISTS plant_summary (
                    id INTEGER PRIMARY KEY {autoincrement_syntax},
                    plant_id VARCHAR(50) NOT NULL,
                    date DATE NOT NULL,
                    shift VARCHAR(50) NOT NULL,
                    bittern_gpl {double_type},
                    supervisor VARCHAR(100),
                    operator VARCHAR(100),
                    available_bromine {double_type},
                    effluent_loss {double_type},
                    hpl_base_br2_kg {double_type},
                    bittern_consumption {double_type},
                    chlorine_consumption {double_type},
                    so2_consumption {double_type},
                    sulphur_consumption {double_type},
                    process_water_consumption {double_type},
                    wash_water_consumption {double_type},
                    so2_water_consumption {double_type},
                    acid_consumption {double_type},
                    hpl_outlet_consumption {double_type},
                    created_at {timestamp_type}
                )
            """))

            # Seed sample records if SQLite fallback is active to support tests
            if "sqlite" in str(engine.url):
                conn.execute(text("""
                    INSERT OR IGNORE INTO plant_summary (
                        id, plant_id, date, shift, bittern_gpl, supervisor, operator,
                        available_bromine, effluent_loss, hpl_base_br2_kg,
                        bittern_consumption, chlorine_consumption, so2_consumption, sulphur_consumption,
                        process_water_consumption, wash_water_consumption, so2_water_consumption,
                        acid_consumption, hpl_outlet_consumption
                    ) VALUES (
                        1, 'S-5', '2026-04-13', 'Shift 2', 0.32, 'Lead Eng', 'Operator 1',
                        1800.0, 120.0, 1680.0,
                        6000.0, 180.0, 30.0, 10.0,
                        50.0, 20.0, 15.0,
                        25.0, 5.0
                    )
                """))
                conn.execute(text("""
                    INSERT OR IGNORE INTO plant (
                        id, plant_id, date, shift, time, bittern_flow, bittern_pres,
                        chlorine_flow, chlorine_pres, ph_1, bittern_temp
                    ) VALUES (
                        1, 'S-5', '2026-04-13', 'Shift 2', '08:00:00', 380.0, 2.1,
                        150.0, 2.2, 3.2, 78.0
                    )
                """))

connector = DatabaseConnector()

def get_db():
    """FastAPI database dependency providing scoped session."""
    yield from connector.get_session()
