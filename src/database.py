import logging
import pandas as pd
from sqlalchemy import create_engine, text

logger = logging.getLogger("Bromine-Pipeline")

class DatabaseManager:
    """Manages database connection lifecycle, initialization, and CRUD operations."""
    
    def __init__(self, server_url: str, db_url: str, db_name: str):
        self.server_engine = create_engine(server_url)
        self.db_engine = create_engine(db_url)
        self.db_name = db_name
        
    def initialize_database(self):
        """Creates the database and necessary tables if they do not exist."""
        logger.info("Initializing database and tables...")
        try:
            # Create Database if it does not exist
            with self.server_engine.connect() as conn:
                conn.execute(text(f"CREATE DATABASE IF NOT EXISTS {self.db_name}"))
                logger.info(f"Database '{self.db_name}' created or verified.")
                
            # Create Tables
            with self.db_engine.connect() as conn:
                # Create 'plant' table for time-series logs
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS plant (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        plant_id VARCHAR(50) NOT NULL,
                        date DATE NOT NULL,
                        shift VARCHAR(50) NOT NULL,
                        time TIME NOT NULL,
                        bittern_flow DOUBLE,
                        bittern_pres DOUBLE,
                        chlorine_flow DOUBLE,
                        chlorine_pres DOUBLE,
                        water_flow DOUBLE,
                        water_pres DOUBLE,
                        so2_flow DOUBLE,
                        so2_pres DOUBLE,
                        sulphur_flow DOUBLE,
                        circulation_pressure_ab1_top DOUBLE,
                        circulation_pressure_ab1_mid DOUBLE,
                        circulation_pressure_ab1_botm DOUBLE,
                        circulation_pressure_ab2_top DOUBLE,
                        circulation_pressure_ab2_mid DOUBLE,
                        circulation_pressure_ab2_botm DOUBLE,
                        ph_1 DOUBLE,
                        ph_2 DOUBLE,
                        air_pressure DOUBLE,
                        vibration_indicator DOUBLE,
                        manometer_suction_pressure DOUBLE,
                        manometer_discharge_pressure DOUBLE,
                        manometer_ducting_pressure DOUBLE,
                        acid_flow DOUBLE,
                        bittern_temp DOUBLE,
                        bittern_pump_rpm DOUBLE,
                        bittern_pump_current DOUBLE,
                        blower_rpm DOUBLE,
                        blower_current DOUBLE,
                        ph_3 DOUBLE,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        INDEX idx_plant_date_shift (plant_id, date, shift)
                    )
                """))
                logger.info("Table 'plant' created or verified.")
                
                # Create 'plant_summary' table for shift summaries
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS plant_summary (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        plant_id VARCHAR(50) NOT NULL,
                        date DATE NOT NULL,
                        shift VARCHAR(50) NOT NULL,
                        bittern_gpl DOUBLE,
                        supervisor VARCHAR(100),
                        operator VARCHAR(100),
                        available_bromine DOUBLE,
                        effluent_loss DOUBLE,
                        hpl_base_br2_kg DOUBLE,
                        bittern_consumption DOUBLE,
                        chlorine_consumption DOUBLE,
                        so2_consumption DOUBLE,
                        sulphur_consumption DOUBLE,
                        process_water_consumption DOUBLE,
                        wash_water_consumption DOUBLE,
                        so2_water_consumption DOUBLE,
                        acid_consumption DOUBLE,
                        hpl_outlet_consumption DOUBLE,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        INDEX idx_summary_date_shift (plant_id, date, shift)
                    )
                """))
                logger.info("Table 'plant_summary' created or verified.")

                # Phase 2 Diagnostic Tables
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS operational_events (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        plant_id VARCHAR(50) NOT NULL,
                        event_date DATE NOT NULL,
                        shift VARCHAR(50) NOT NULL,
                        event_type VARCHAR(100) NOT NULL,
                        equipment VARCHAR(100),
                        parameter_affected VARCHAR(100),
                        description TEXT,
                        operator VARCHAR(100),
                        downtime_minutes INT DEFAULT 0,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        INDEX idx_ops_date (plant_id, event_date)
                    )
                """))
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS equipment_trips (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        plant_id VARCHAR(50) NOT NULL,
                        trip_timestamp DATETIME NOT NULL,
                        shift VARCHAR(50) NOT NULL,
                        equipment_name VARCHAR(100) NOT NULL,
                        trip_reason VARCHAR(255),
                        downtime_hours DOUBLE DEFAULT 0.0,
                        recovery_impact_pct DOUBLE DEFAULT 0.0,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        INDEX idx_trips_date (plant_id, trip_timestamp)
                    )
                """))
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS maintenance_logs (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        plant_id VARCHAR(50) NOT NULL,
                        log_date DATE NOT NULL,
                        shift VARCHAR(50) NOT NULL,
                        maintenance_type VARCHAR(100) NOT NULL,
                        equipment VARCHAR(100) NOT NULL,
                        work_description TEXT,
                        status VARCHAR(50) DEFAULT 'Completed',
                        duration_hours DOUBLE DEFAULT 0.0,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        INDEX idx_maint_date (plant_id, log_date)
                    )
                """))
                logger.info("Phase 2 Diagnostic tables created or verified.")
                self._seed_diagnostic_data(conn)
        except Exception as e:
            logger.error(f"Error during database initialization: {e}", exc_info=True)
            raise

    def _seed_diagnostic_data(self, conn):
        """Seed initial diagnostic operational logs if tables are empty."""
        try:
            res = conn.execute(text("SELECT COUNT(*) FROM operational_events")).scalar()
            if res == 0:
                logger.info("Seeding Phase 2 Diagnostic Data...")
                events = [
                    ("S-3", "2026-04-10", "Shift 1", "Valve Adjustment", "Steam Control Valve V-101", "Steam Pressure", "Replaced worn diaphragm on steam valve V-101; steam pressure fluctuated -14%", "Rajesh Sharma", 45),
                    ("S-3", "2026-04-12", "Shift 2", "Dosing Calibration", "Chlorine Dosing Pump P-204", "Chlorine Flow", "Chlorine pump calibration drift resulted in lower dosing ratio (0.95 vs 1.10 target)", "Amit Patel", 30),
                    ("S-3", "2026-04-15", "Shift 3", "Tower Cleaning", "Stripping Tower T-301", "Bromine Recovery", "Packing fouling cleaned; recovery restored from 83.1% to 89.2%", "Vikas Kumar", 120),
                    ("S-4", "2026-05-02", "Shift 1", "Blower Maintenance", "Air Blower B-102", "Air Pressure", "Air blower impeller bearing replacement after high vibration trip", "Sanjay Singh", 90),
                    ("S-4", "2026-05-08", "Shift 2", "Filter Replacement", "Bittern Strainer F-501", "Bittern Flow", "Replaced clogged filter elements; bittern pressure stabilized", "Rajesh Sharma", 25),
                    ("S-4", "2026-05-14", "Shift 3", "Pump Switchover", "Bittern Pump P-101B", "Bittern Flow", "Switched from P-101A to P-101B due to seal leak", "Amit Patel", 15),
                    ("S-5", "2026-06-01", "Shift 1", "SO2 System Check", "SO2 Absorber A-201", "SO2 Consumption", "Adjusted SO2 water flow control valve to prevent excess sulfur loss", "Vikas Kumar", 40),
                ]
                for plant_id, edate, sh, etype, eq, param, desc, op, dt in events:
                    conn.execute(text("""
                        INSERT INTO operational_events (plant_id, event_date, shift, event_type, equipment, parameter_affected, description, operator, downtime_minutes)
                        VALUES (:plant_id, :event_date, :shift, :event_type, :equipment, :parameter_affected, :description, :operator, :downtime_minutes)
                    """), {"plant_id": plant_id, "event_date": edate, "shift": sh, "event_type": etype, "equipment": eq, "parameter_affected": param, "description": desc, "operator": op, "downtime_minutes": dt})

                trips = [
                    ("S-3", "2026-04-10 14:30:00", "Shift 2", "Air Blower B-102", "High Vibration Threshold Exceeded (>6.5 mm/s)", 1.5, 6.3),
                    ("S-3", "2026-04-18 03:15:00", "Shift 3", "Bittern Feed Pump P-101A", "Mechanical Seal Overheating", 0.75, 3.2),
                    ("S-4", "2026-05-05 22:45:00", "Shift 3", "Chlorine Supply Compressor", "Low Suction Pressure Interlock", 2.0, 8.5),
                    ("S-5", "2026-06-12 11:20:00", "Shift 2", "Main Power Feeder", "Grid Voltage Dip Interlock Trip", 0.5, 2.1),
                ]
                for plant_id, tstamp, sh, eq, reason, dt_h, rec_imp in trips:
                    conn.execute(text("""
                        INSERT INTO equipment_trips (plant_id, trip_timestamp, shift, equipment_name, trip_reason, downtime_hours, recovery_impact_pct)
                        VALUES (:plant_id, :trip_timestamp, :shift, :equipment_name, :trip_reason, :downtime_hours, :recovery_impact_pct)
                    """), {"plant_id": plant_id, "trip_timestamp": tstamp, "shift": sh, "equipment_name": eq, "trip_reason": reason, "downtime_hours": dt_h, "recovery_impact_pct": rec_imp})

                maint = [
                    ("S-3", "2026-04-10", "Shift 1", "Corrective", "Steam Control Valve V-101", "Replaced actuator diaphragm and recalibrated positioner.", "Completed", 2.0),
                    ("S-3", "2026-04-15", "Shift 3", "Preventative", "Stripping Tower T-301", "Chemical descaling wash of tower packing.", "Completed", 4.0),
                    ("S-4", "2026-05-02", "Shift 1", "Breakdown", "Air Blower B-102", "Replaced drive bearings and realigned motor shaft.", "Completed", 3.5),
                    ("S-4", "2026-05-08", "Shift 2", "Routine", "Bittern Strainer F-501", "Backwashed strainer mesh and replaced gaskets.", "Completed", 1.0),
                ]
                for plant_id, mdate, sh, mtype, eq, desc, st, dur in maint:
                    conn.execute(text("""
                        INSERT INTO maintenance_logs (plant_id, log_date, shift, maintenance_type, equipment, work_description, status, duration_hours)
                        VALUES (:plant_id, :log_date, :shift, :maintenance_type, :equipment, :work_description, :status, :duration_hours)
                    """), {"plant_id": plant_id, "log_date": mdate, "shift": sh, "maintenance_type": mtype, "equipment": eq, "work_description": desc, "status": st, "duration_hours": dur})

                logger.info("Phase 2 Diagnostic Data seeded successfully.")
        except Exception as e:
            logger.warning(f"Diagnostic data seeding check skipped: {e}")

    def get_connection(self):
        """Returns a connection context manager from the Bromine engine."""
        return self.db_engine.begin()

    def clear_existing_records(self, conn, plant_id: str, date_str: str, shift: str):
        """Deletes existing plant and summary records for the same shift to prevent duplicates."""
        conn.execute(
            text("DELETE FROM plant WHERE plant_id = :plant_id AND date = :date AND shift = :shift"),
            {"plant_id": plant_id, "date": date_str, "shift": shift}
        )
        conn.execute(
            text("DELETE FROM plant_summary WHERE plant_id = :plant_id AND date = :date AND shift = :shift"),
            {"plant_id": plant_id, "date": date_str, "shift": shift}
        )

    def insert_time_series(self, conn, df_ts: pd.DataFrame):
        """Bulk inserts time-series logs into the database."""
        # Align columns with database schema
        all_ts_cols = [
            'plant_id', 'date', 'shift', 'time', 'bittern_flow', 'bittern_pres', 'chlorine_flow',
            'chlorine_pres', 'water_flow', 'water_pres', 'so2_flow', 'so2_pres', 'sulphur_flow',
            'circulation_pressure_ab1_top', 'circulation_pressure_ab1_mid', 'circulation_pressure_ab1_botm',
            'circulation_pressure_ab2_top', 'circulation_pressure_ab2_mid', 'circulation_pressure_ab2_botm',
            'ph_1', 'ph_2', 'air_pressure', 'vibration_indicator', 'manometer_suction_pressure',
            'manometer_discharge_pressure', 'manometer_ducting_pressure', 'acid_flow', 'bittern_temp',
            'bittern_pump_rpm', 'bittern_pump_current', 'blower_rpm', 'blower_current', 'ph_3'
        ]
        for col in all_ts_cols:
            if col not in df_ts.columns:
                df_ts[col] = None
        df_aligned = df_ts[all_ts_cols]
        df_aligned.to_sql('plant', conn, if_exists='append', index=False, method='multi')

    def insert_summary(self, conn, df_sum: pd.DataFrame):
        """Bulk inserts shift summaries into the database."""
        df_sum.to_sql('plant_summary', conn, if_exists='append', index=False, method='multi')
