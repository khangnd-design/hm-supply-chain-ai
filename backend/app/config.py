from pathlib import Path
from typing import List
from pydantic import BaseModel
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class GuardrailConfig(BaseModel):
    """Runtime guardrail parameters controlling demand & inventory overrides."""

    enable_guardrail: bool = True
    min_safety_multiplier: float = 1.2
    event_boost_rate: float = 0.05
    discount_boost_rate: float = 0.15


class Settings(BaseSettings):
    """Application settings loaded from environment / .env."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    DATA_DIR: Path = BASE_DIR / "data"
    DEMAND_MODEL_PATH: Path = BASE_DIR / "data" / "model_1_monthly_demand_v3.pkl"
    INVENTORY_MODEL_PATH: Path = BASE_DIR / "data" / "model_2_inventory.pkl"
    PRODUCTS_CSV_PATH: Path = BASE_DIR / "data" / "top_100_products.csv"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
guardrail_config = GuardrailConfig()
