from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import Column, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql.sqltypes import DateTime
from sqlmodel import Field, SQLModel


class SavedWidgetConfig(SQLModel, table=True):
    __tablename__ = "saved_widget_configs"  # type: ignore
    __table_args__ = (
        # Ensure unique config names per user
        UniqueConstraint("user_id", "config_name", name="uq_user_config_name"),
    )

    # Primary key
    id: UUID = Field(default_factory=uuid4, primary_key=True)

    # Foreign key to User
    user_id: UUID = Field(sa_column=Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True))

    # Configuration metadata
    config_name: str = Field(max_length=100)  # User-friendly name for the config
    widget_type: str = Field(max_length=50, default="market_cap")  # Type of widget (extensible)

    # The entire widget configuration stored as JSONB
    # This includes: tokenAddress, goals, styleMode, selectedPresetId, alignment,
    # colorOverrides, fontStyles, widgetConfig, addBackgroundOpacity, etc.
    # Storing as JSONB allows for flexible schema evolution without migrations
    config_data: dict[str, Any] = Field(sa_column=Column(JSONB, nullable=False))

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
        return f"<SavedWidgetConfig {self.id} - {self.config_name}>"
