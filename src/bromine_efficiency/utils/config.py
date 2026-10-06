"""
Central configuration manager: merges YAML configuration files with environment variables.
"""

import os
from pathlib import Path
from typing import Any, Dict, Optional
import yaml
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    # Minimal native fallback to read key=value pairs from .env
    env_file = Path(".env")
    if env_file.exists():
        try:
            with open(env_file, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        os.environ.setdefault(k.strip(), v.strip())
        except Exception:
            pass

class Settings:
    """Application settings and configuration repository."""

    def __init__(self, config_dir: Optional[str] = None):
        self.root_dir = self._find_project_root()
        self.config_dir = Path(config_dir) if config_dir else self.root_dir / "configs"
        self._raw_config = self._load_merged_config()

        # Application & Environment
        self.environment = os.getenv("ENVIRONMENT", self._raw_config.get("environment", "development")).lower()
        self.log_level = os.getenv("LOG_LEVEL", self._raw_config.get("logging", {}).get("level", "INFO"))

        # Server
        server_cfg = self._raw_config.get("server", {})
        self.api_host = os.getenv("API_HOST", server_cfg.get("host", "0.0.0.0"))
        self.api_port = int(os.getenv("API_PORT", server_cfg.get("port", 8000)))
        self.api_reload = os.getenv("API_RELOAD", "false").lower() in ("true", "1", "yes")

        # Database
        db_cfg = self._raw_config.get("database", {})
        self.db_user = os.getenv("DB_USER", db_cfg.get("user", "root"))
        self.db_password = os.getenv("DB_PASSWORD", db_cfg.get("password", ""))
        self.db_host = os.getenv("DB_HOST", db_cfg.get("host", "localhost"))
        self.db_port = int(os.getenv("DB_PORT", db_cfg.get("port", 3306)))
        self.db_name = os.getenv("DB_NAME", db_cfg.get("name", "Bromine"))
        self.db_charset = os.getenv("DB_CHARSET", db_cfg.get("charset", "utf8mb4"))
        self.allow_sqlite_test_fallback = os.getenv(
            "DB_ALLOW_SQLITE_TEST_FALLBACK",
            str(db_cfg.get("allow_sqlite_test_fallback", True))
        ).lower() in ("true", "1", "yes")

        # Safety & Actuation
        self.allow_direct_actuation = False # Hardcoded immutable safeguard
        self.mandatory_engineer_review = True

    def _find_project_root(self) -> Path:
        """Ascends directory hierarchy to find repository root containing configs/ or pyproject.toml."""
        current = Path(__file__).resolve()
        for parent in [current] + list(current.parents):
            if (parent / "configs").exists() or (parent / "pyproject.toml").exists():
                return parent
        return Path.cwd()

    def _load_yaml(self, path: Path) -> Dict[str, Any]:
        if path.exists():
            try:
                with open(path, "r", encoding="utf-8") as f:
                    return yaml.safe_load(f) or {}
            except Exception:
                return {}
        return {}

    def _load_merged_config(self) -> Dict[str, Any]:
        merged: Dict[str, Any] = {}
        base_path = self.config_dir / "base.yaml"
        merged.update(self._load_yaml(base_path))

        env = os.getenv("ENVIRONMENT", "development").lower()
        env_path = self.config_dir / f"{env}.yaml"
        if env_path.exists():
            env_cfg = self._load_yaml(env_path)
            # Shallow recursive merge
            for k, v in env_cfg.items():
                if isinstance(v, dict) and k in merged and isinstance(merged[k], dict):
                    merged[k].update(v)
                else:
                    merged[k] = v
        return merged

    def get_database_url(self) -> str:
        """Returns standard SQLAlchemy connection string for primary MySQL database."""
        user_pass = f"{self.db_user}:{self.db_password}" if self.db_password else self.db_user
        return f"mysql+pymysql://{user_pass}@{self.db_host}:{self.db_port}/{self.db_name}?charset={self.db_charset}"

    def get_server_url(self) -> str:
        """Returns database-agnostic connection string for server management."""
        user_pass = f"{self.db_user}:{self.db_password}" if self.db_password else self.db_user
        return f"mysql+pymysql://{user_pass}@{self.db_host}:{self.db_port}/"

    def get_schema_config(self) -> Dict[str, Any]:
        return self._load_yaml(self.config_dir / "data_schema.yaml")

    def get_feature_config(self) -> Dict[str, Any]:
        return self._load_yaml(self.config_dir / "feature_config.yaml")

    def get_model_config(self) -> Dict[str, Any]:
        return self._load_yaml(self.config_dir / "model_config.yaml")

    def get_safety_limits(self) -> Dict[str, Any]:
        return self._load_yaml(self.config_dir / "safety_limits.yaml")

_SETTINGS_INSTANCE: Optional[Settings] = None

def get_settings() -> Settings:
    """Returns singleton Settings instance."""
    global _SETTINGS_INSTANCE
    if _SETTINGS_INSTANCE is None:
        _SETTINGS_INSTANCE = Settings()
    return _SETTINGS_INSTANCE
