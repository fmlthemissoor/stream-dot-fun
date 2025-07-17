from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import Boolean, Column, text
from sqlalchemy.sql.sqltypes import DateTime
from sqlmodel import Field, SQLModel


class TokenInfo(SQLModel, table=True):
    __tablename__ = "token_info"  # type: ignore

    id: UUID = Field(default_factory=uuid4, primary_key=True)

    # The user-defined, unique name for the donation link URL e.g., "my-cool-token" in /donate-me/my-cool-token
    link_name: str = Field(max_length=50, unique=True, index=True)

    # Configuration for the donation
    streamer_wallet: str = Field(max_length=44, index=True)
    streamer_token_mint: str = Field(max_length=44, index=True, unique=True)
    streamer_token_name: str = Field(max_length=50)

    # The minimum donation amount in SOL, defaults to 0.01
    min_donation_amount: float = Field(default=0.01)

    # Has the token been migrated from pump.fun's bonding curve
    is_migrated: bool = Field(default=False, sa_column=Column(Boolean, nullable=False, server_default=text("false")))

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
        return f"<TokenInfo {self.id} - {self.link_name}>"
