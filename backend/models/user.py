from datetime import datetime, timezone

from sqlalchemy import Column
from sqlalchemy.sql.sqltypes import DateTime
from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    __tablename__ = "users"  # type: ignore

    wallet_address: str = Field(max_length=44, primary_key=True)  # Solana wallet public key (base58)

    created_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    updated_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))

    def __init__(self, **kwargs):
        """Custom initialization to ensure consistent timestamps."""
        now = datetime.now(timezone.utc)
        kwargs.setdefault("created_at", now)
        kwargs.setdefault("updated_at", now)
        super().__init__(**kwargs)
