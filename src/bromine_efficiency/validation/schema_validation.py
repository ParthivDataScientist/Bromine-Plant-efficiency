"""
schema_validation.py — Schema checks against data_schema.yaml specifications.
"""

from typing import Dict, Any, List, Tuple
import pandas as pd
from bromine_efficiency.utils.config import get_settings
from bromine_efficiency.utils.exceptions import DataValidationError

def validate_dataframe_schema(df: pd.DataFrame, table_name: str = "plant") -> Tuple[bool, List[str]]:
    """
    Validates that a DataFrame conforms to the columns and requirements in data_schema.yaml.
    Returns (is_valid, list_of_errors).
    """
    settings = get_settings()
    schema_cfg = settings.get_schema_config()
    table_cfg = schema_cfg.get("tables", {}).get(table_name, {})

    if not table_cfg:
        return True, []

    columns_cfg: Dict[str, Any] = table_cfg.get("columns", {})
    errors: List[str] = []

    # Check required columns
    for col_name, col_meta in columns_cfg.items():
        if col_meta.get("required", False):
            if col_name not in df.columns:
                errors.append(f"Missing required column '{col_name}' for table '{table_name}'")
            elif df[col_name].isnull().all():
                errors.append(f"Required column '{col_name}' contains only null values")

    return len(errors) == 0, errors

def enforce_schema(df: pd.DataFrame, table_name: str = "plant") -> pd.DataFrame:
    """Raises DataValidationError if schema check fails, else returns DataFrame."""
    valid, errors = validate_dataframe_schema(df, table_name)
    if not valid:
        raise DataValidationError(f"Schema violation for '{table_name}': {'; '.join(errors)}")
    return df
