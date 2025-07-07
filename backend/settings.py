from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ENVIRONMENT: Literal["dev", "prod"] = "dev"
    ALLOWED_ORIGINS: str = ""
    REDIS_URL: str = "redis://localhost:6379/0"
    DATABASE_URL: str

    DEV_WALLET_ADDRESS: str
    SOLANA_RPC_URL: str = "https://api.devnet.solana.com"

    MOCK_EXTERNAL_API: bool = False

    @property
    def BASE_URL(self) -> str:
        if self.ENVIRONMENT == "dev":
            return "http://localhost:8000/api/v1"

        return "https://streamdotfun.com/api/v1"

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
