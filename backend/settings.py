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

    # SOLANA_RPC_URL: str = "https://api.devnet.solana.com"
    # SOLANA_RPC_URL: str = "https://api.mainnet-beta.solana.com"
    SOLANA_RPC_URL: str = "https://mainnet.helius-rpc.com/?api-key=YOUR_HELIUS_API_KEY"

    # Deepgram API configuration
    DEEPGRAM_API_KEY: str

    BETA_ACCESS_TOKEN: str | None = None
    ALLOWED_BETA_TOKEN_ADDRESSES: list[str] | None = [
        "EDkDcWMPCgP4CAT8JQjd2oeF4TN9akBU21xA8q29pump",
        "7L6M32mpkewGWj8bHspoX8QDe9pb3b3S1U33KpFvpump",
        "G2UoX8tEr4EHPUod4QHMVPoJbL6BESq7bWavG3yGTo6L",
        "FcKrenwsfeMjDSW4xvPLAdTJ6NTjo5hnyqLytYjUpump",
        # TESTING
        "AU1dQQhLho6M5YuyRvhvofPrQWt3sRiB9FmsXtW3pump",
        "6noPwZdaxiwvvG5gm1cGH67jGJJTWzLrZ1Yed9pUpump",
        "FMBx8FinEwgY3357fvjbFUHGUc4yjXUoCsXfFYimpump",
    ]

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
