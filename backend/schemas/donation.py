from pydantic import BaseModel, Field


class DonationRequest(BaseModel):
    amount_lamports: int = Field(..., description="Amount in lamports (must be positive)")
    donor_pubkey: str = Field(..., max_length=44, description="Donor's public key")
    streamer_wallet: str = Field(..., max_length=44, description="Streamer's wallet address")
    streamer_token_mint: str = Field(..., max_length=44, description="Streamer's token mint address")
    message: str | None = Field(default=None, max_length=255, description="Optional donation message")


class DonationSignatureRequest(BaseModel):
    signature: str = Field(..., max_length=88, description="Transaction signature")
