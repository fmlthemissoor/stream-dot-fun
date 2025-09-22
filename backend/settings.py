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

    # SOLANA_RPC_URL: str = "https://api.devnet.solana.com"
    # SOLANA_RPC_URL: str = "https://api.mainnet-beta.solana.com"
    SOLANA_RPC_URL: str = "https://mainnet.helius-rpc.com/?api-key=YOUR_HELIUS_API_KEY"

    # Deepgram API configuration
    DEEPGRAM_API_KEY: str

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
