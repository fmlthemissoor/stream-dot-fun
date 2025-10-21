from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from sqlalchemy import Column, Index
from sqlalchemy.sql.sqltypes import DateTime
from sqlmodel import Field, SQLModel


class AuthNonce(SQLModel, table=True):
    """
    Nonces for wallet authentication challenge-response.

    Used to prevent replay attacks by ensuring each signature is unique
    and can only be used once.
    """

    __tablename__ = "auth_nonces"  # type: ignore
    __table_args__ = (Index("idx_wallet_nonce_lookup", "wallet_address", "nonce"),)

    id: UUID = Field(default_factory=uuid4, primary_key=True)

    wallet_address: str = Field(max_length=44, index=True)  # Solana address (base58)
    nonce: str = Field(max_length=64, unique=True, index=True)  # Random challenge string
    used: bool = Field(default=False, index=True)  # Prevent replay attacks

    created_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    expires_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))

    def __init__(self, **kwargs):
        now = datetime.now(timezone.utc)
        kwargs.setdefault("created_at", now)
        # Default expiration: 5 minutes from creation
        kwargs.setdefault("expires_at", now + timedelta(minutes=5))

        super().__init__(**kwargs)

    @property
    def is_expired(self) -> bool:
        """Check if nonce has expired."""
        return datetime.now(timezone.utc) > self.expires_at

    @property
    def is_valid(self) -> bool:
        """Check if nonce is valid (not expired and not used)."""
        return not self.is_expired and not self.used
