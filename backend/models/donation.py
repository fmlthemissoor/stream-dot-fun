from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import UUID, uuid4

from sqlmodel import Field, SQLModel


class DonationState(str, Enum):
    PENDING = "pending"
    RECEIVED = "received"
    SPLIT_PENDING = "split_pending"
    SETTLED = "settled"
    FAILED = "failed"


class Donation(SQLModel, table=True):
    __tablename__ = "donations"

    # Use UUID as primary key
    id: UUID = Field(default_factory=uuid4, primary_key=True)

    # Donation details
    donor_pubkey: str = Field(max_length=44, index=True)
    streamer_wallet: str = Field(max_length=44, index=True)
    streamer_token_mint: str = Field(max_length=44, index=True)

    # Amounts in lamports
    lamports_in: Optional[int] = Field(default=None)
    lamports_streamer: Optional[int] = Field(default=None)
    lamports_fee_est: Optional[int] = Field(default=None)

    # Transaction signatures
    sig_in: Optional[str] = Field(default=None, max_length=88)  # Base58 signature
    sig_out: Optional[str] = Field(default=None, max_length=88)  # Base58 signature

    # State tracking
    state: DonationState = Field(default=DonationState.PENDING, index=True)

    # Optional message
    message: Optional[str] = Field(default=None, max_length=255)

    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    def __repr__(self) -> str:
        return f"<Donation {self.id} - {self.state}>"
