from datetime import datetime, timezone
from enum import Enum
from uuid import UUID, uuid4

from sqlalchemy import Column
from sqlalchemy.sql.sqltypes import DateTime
from sqlmodel import Field, SQLModel


class DonationState(str, Enum):
    PENDING = "pending"
    SIGNED = "signed"
    RECEIVED = "received"
    SETTLED = "settled"
    FAILED = "failed"


class Donation(SQLModel, table=True):
    __tablename__ = "donations"  # type: ignore

    # Use UUID as primary key
    id: UUID = Field(default_factory=uuid4, primary_key=True)

    # Donation details
    donor_pubkey: str = Field(max_length=44, index=True)
    streamer_wallet: str = Field(max_length=44, index=True)
    streamer_token_mint: str = Field(max_length=44, index=True)

    # Amounts in lamports
    lamports_in: int | None = Field(default=None)
    lamports_streamer: int | None = Field(default=None)
    lamports_fee_est: int | None = Field(default=None)

    # Transaction signatures
    sig_in: str | None = Field(default=None, max_length=88)  # Base58 signature
    sig_out: str | None = Field(default=None, max_length=88)  # Base58 signature

    # State tracking
    state: DonationState = Field(default=DonationState.PENDING, index=True)

    # Optional message
    message: str | None = Field(default=None, max_length=255)

    # Timestamps
    created_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    updated_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))

    def __init__(self, **kwargs):
        """Custom initialization to ensure consistent timestamps."""
        now = datetime.now(timezone.utc)
        kwargs.setdefault("created_at", now)
        kwargs.setdefault("updated_at", now)
        super().__init__(**kwargs)

    def __repr__(self) -> str:
        return f"<Donation {self.id} - {self.state}>"
