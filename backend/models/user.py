from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import Column
from sqlalchemy.sql.sqltypes import DateTime
from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    __tablename__ = "users"  # type: ignore

    # Primary key
    id: UUID = Field(default_factory=uuid4, primary_key=True)

    # Auth0 identifier (e.g., "auth0|123456789" or "google-oauth2|123456789")
    auth0_id: str = Field(max_length=255, unique=True, index=True)

    # User profile information
    email: str | None = Field(default=None, max_length=255, index=True)
    username: str | None = Field(default=None, max_length=100)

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
        return f"<User {self.id} - {self.email or self.auth0_id}>"

