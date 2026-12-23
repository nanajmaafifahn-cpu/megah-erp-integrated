from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "MEGAH ABADI Procurement ERP"
    APP_ENV: str = "development"
    DATABASE_URL: str = "sqlite:///./megah_erp.db"
    JWT_SECRET: str = "megah-abadi-dev-secret-change-in-production-2026"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 480
    UPLOAD_DIR: str = str(Path(__file__).resolve().parents[2] / "uploads")
    CORS_ORIGINS: str = "*"
    ENABLE_INVOICE_VERIFICATION: bool = True
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASS: str = ""
    SMTP_FROM: str = "procurement@megahabadi.co.id"


settings = Settings()
Path(settings.UPLOAD_DIR, "qi").mkdir(parents=True, exist_ok=True)
