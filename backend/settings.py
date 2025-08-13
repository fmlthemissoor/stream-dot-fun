from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ENVIRONMENT: Literal["dev", "prod"] = "dev"
    ALLOWED_ORIGINS: str = ""
    REDIS_URL: str = "redis://localhost:6379/0"
    DATABASE_URL: str

    DEV_WALLET_ADDRESS: str
    DEV_PRIVATE_KEY: str  # Base58 encoded private key
    DEV_TOKEN_MINT: str  # Dev token mint address for burning
    SPECIAL_STREAMER_WALLETS: list[str] = [
        "E3VJLicVhTGJmcdEzWqSTT8RyPtaD7Pj1X7fHWTSZHFo",
        # "cxrcSyvWYqJbTC4b8xtrx7pk7dqkw4YruxE43VPt7rJ",
    ]

    # SOLANA_RPC_URL: str = "https://api.devnet.solana.com"
    # SOLANA_RPC_URL: str = "https://api.mainnet-beta.solana.com"
    SOLANA_RPC_URL: str = "https://mainnet.helius-rpc.com/?api-key=YOUR_HELIUS_API_KEY"

    # Deepgram API configuration
    DEEPGRAM_API_KEY: str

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
