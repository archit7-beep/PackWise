import json
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "PackWise API"
    APP_VERSION: str = "0.2.0"
    ENVIRONMENT: str = "production"
    DEBUG: bool = False
    FRONTEND_ORIGINS: str = "[\"*\"]"
    FRONTEND_URL: str = "https://packwise5.netlify.app"
    
    # Hardware & GPU Acceleration
    USE_GPU: bool = True
    GPU_DEVICE_ID: int = 0
    FP16_INFERENCE: bool = True
    NUM_WORKERS: int = 4
    OPENCV_NUM_THREADS: int = 4
    
    # Database Configuration
    DATABASE_URL: str = ""
    TEST_DATABASE_URL: str = ""
    TESTING: bool = False
    
    # Supabase Cloud Storage
    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""
    SUPABASE_BUCKET: str = "imgs"
    
    # External AI & Scraper APIs
    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""

    # Auth & Security
    SECRET_KEY: str = "packwise_production_secret_key_change_in_env_2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env", "../../.env"), 
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @property
    def frontend_origins_list(self) -> list[str]:
        try:
            return json.loads(self.FRONTEND_ORIGINS)
        except Exception:
            return ["*"]

settings = Settings()
