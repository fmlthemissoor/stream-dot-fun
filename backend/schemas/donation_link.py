from pydantic import BaseModel, Field


class DonationLinkCreate(BaseModel):
    link_name: str = Field(..., max_length=50)
    streamer_wallet: str = Field(..., max_length=44)
    streamer_token_mint: str = Field(..., max_length=44)
    streamer_token_name: str = Field(..., max_length=50)


class DonationLinkUpdate(BaseModel):
    new_link_name: str = Field(..., max_length=50)
    streamer_wallet: str = Field(..., max_length=44)
