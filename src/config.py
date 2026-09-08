import os

class Config:
    """Configuration settings for the Bromine plant data pipeline."""
    DB_USER = "root"
    DB_PASS = ""
    DB_HOST = "localhost"
    DB_PORT = "3306"
    DB_NAME = "Bromine"
    
    BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    RAW_DIR = os.path.join(BASE_DIR, "data", "Raw") if os.path.exists(os.path.join(BASE_DIR, "data", "Raw")) else os.path.join(BASE_DIR, "Data", "Raw")
    PROCESSED_DIR = os.path.join(BASE_DIR, "data", "Processed") if os.path.exists(os.path.join(BASE_DIR, "data", "Processed")) else os.path.join(BASE_DIR, "Data", "Processed")
    LOG_FILE = os.path.join(BASE_DIR, "pipeline.log")
    
    @classmethod
    def db_url(cls) -> str:
        """Returns connection URL for the Bromine database."""
        return f"mysql+pymysql://{cls.DB_USER}:{cls.DB_PASS}@{cls.DB_HOST}:{cls.DB_PORT}/{cls.DB_NAME}"
        
    @classmethod
    def server_url(cls) -> str:
        """Returns connection URL for the MySQL server (database agnostic)."""
        return f"mysql+pymysql://{cls.DB_USER}:{cls.DB_PASS}@{cls.DB_HOST}:{cls.DB_PORT}/"
