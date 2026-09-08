import sys
import argparse
import logging
from src.config import Config
from src.database import DatabaseManager
from src.pipeline import DataPipeline

# Configure logging using Config paths
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(Config.LOG_FILE, encoding='utf-8'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("Bromine-Pipeline")

def main():
    parser = argparse.ArgumentParser(description="Bromine DCS Data Ingestion Pipeline")
    parser.add_argument("--target", type=str, default=None, help="Target subdirectory within RAW_DIR")
    args = parser.parse_args()

    logger.info("Starting Bromine Ingestion Pipeline (OOP Refactored)...")
    if args.target:
        logger.info(f"Target subdirectory specified: {args.target}")
    
    # 1. Instantiate Managers
    db_manager = DatabaseManager(
        server_url=Config.server_url(),
        db_url=Config.db_url(),
        db_name=Config.DB_NAME
    )
    
    # 2. Instantiate Pipeline
    pipeline = DataPipeline(
        db_manager=db_manager,
        raw_dir=Config.RAW_DIR,
        processed_dir=Config.PROCESSED_DIR
    )
    
    # 3. Run Pipeline
    pipeline.run(target_folder=args.target)

if __name__ == "__main__":
    main()
