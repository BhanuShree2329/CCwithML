from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # App
    APP_NAME: str = "SignaBridge AI Backend"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # Security
    SECRET_KEY: str = "change-me"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://signabridge:signabridge_pass@localhost:5432/signabridge"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000,http://localhost:8080,http://127.0.0.1:8080"

    # Rate limiting
    RATE_LIMIT_PER_MINUTE: int = 120

    # Storage
    STORAGE_DIR: str = "./storage"
    DATASET_DIR: str = "./storage/datasets"
    MODEL_DIR: str = "./storage/models"
    MEDIA_DIR: str = "./storage/media"

    # MLflow
    MLFLOW_TRACKING_URI: str = "file:./mlruns"

    # AI pipeline
    AI_WINDOW_SIZE: int = 32  # frames per sliding-window gesture classification; must match training/config.py

    # Default admin
    DEFAULT_ADMIN_EMAIL: str = "admin@signabridge.ai"
    DEFAULT_ADMIN_PASSWORD: str = "Admin@12345"
    DEFAULT_ADMIN_NAME: str = "Super Admin"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
