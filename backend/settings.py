from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ENVIRONMENT: Literal["dev", "prod"] = "dev"
    ALLOWED_ORIGINS: str = ""
    REDIS_URL: str = "redis://redis:6379/0"
    DATABASE_URL: str

    DEV_WALLET_ADDRESS: str
    DEV_PRIVATE_KEY: str  # Base58 encoded private key
    DEV_TOKEN_MINT: str  # Dev token mint address for burning
    SPECIAL_STREAMER_WALLETS: list[str] = [
        "E3VJLicVhTGJmcdEzWqSTT8RyPtaD7Pj1X7fHWTSZHFo",
        # "cxrcSyvWYqJbTC4b8xtrx7pk7dqkw4YruxE43VPt7rJ",
    ]

    TELEGRAM_BOT_TOKEN: str | None = None
    TELEGRAM_CHAT_ID: str | None = None

    SOLANA_RPC_URL: str = "https://mainnet.helius-rpc.com/?api-key=YOUR_HELIUS_API_KEY"

    # Deepgram API configuration
    DEEPGRAM_API_KEY: str

    # JWT configuration for wallet authentication
    JWT_SECRET_KEY: str  # Generate with: python -c "import secrets; print(secrets.token_urlsafe(64))"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 60  # 1 hour
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 30  # 30 days

    # Cookie configuration for secure token storage
    # Dynamic based on environment - allows sharing cookies between streamdotfun.com and api.streamdotfun.com
    @property
    def COOKIE_DOMAIN(self) -> str | None:
        """Cookie domain - enables sharing between main domain and subdomains in production."""
        return ".streamdotfun.com" if self.ENVIRONMENT == "prod" else None

    @property
    def COOKIE_SECURE(self) -> bool:
        """Secure flag - only send cookies over HTTPS in production."""
        return self.ENVIRONMENT == "prod"

    COOKIE_SAMESITE: str = "lax"  # "strict", "lax", or "none" - CSRF protection

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
