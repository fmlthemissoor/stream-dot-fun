from typing import Annotated

from pydantic import BaseModel, Field

from ..constants.numeric import MIN_SOL_AMOUNT


class DonationLinkCreate(BaseModel):
    link_name: str = Field(..., max_length=50)
    streamer_wallet: str = Field(..., max_length=44)
    streamer_token_mint: str = Field(..., max_length=44)
    streamer_token_name: str = Field(..., max_length=50)
    min_donation_amount: (
        Annotated[float, Field(ge=MIN_SOL_AMOUNT, description=f"Minimum donation amount in SOL (>= {MIN_SOL_AMOUNT})")]
        | None
    ) = None


class DonationLinkUpdate(BaseModel):
    streamer_wallet: str = Field(..., max_length=44)
    new_link_name: Annotated[str, Field(max_length=50)] | None = None
    min_donation_amount: (
        Annotated[float, Field(ge=MIN_SOL_AMOUNT, description=f"Minimum donation amount in SOL (>= {MIN_SOL_AMOUNT})")]
        | None
    ) = None
