"""
Structured logging system for industrial plant monitoring, ETL pipelines, and API telemetry.
"""

import os
import sys
import logging
from typing import Optional

def setup_logging(
    level: str = "INFO",
    log_file: Optional[str] = "pipeline.log",
    logger_name: str = "bromine_efficiency"
) -> logging.Logger:
    """Configures application-wide structured logger with console and file output."""
    logger = logging.getLogger(logger_name)
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    logger.setLevel(numeric_level)

    # Avoid duplicate handlers if already configured
    if logger.handlers:
        return logger

    formatter = logging.Formatter(
        "%(asctime)s [%(levelname)s] [%(name)s] %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S"
    )

    # Console handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)

    # File handler
    if log_file:
        try:
            file_handler = logging.FileHandler(log_file, encoding="utf-8")
            file_handler.setFormatter(formatter)
            logger.addHandler(file_handler)
        except Exception:
            pass

    return logger

logger = setup_logging()
