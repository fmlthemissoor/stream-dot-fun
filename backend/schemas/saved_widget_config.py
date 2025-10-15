from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class SavedWidgetConfigCreate(BaseModel):
    """Schema for creating a new widget configuration."""

    config_name: str = Field(..., min_length=1, max_length=100, description="User-friendly name for the configuration")
    widget_type: str = Field(default="market_cap", description="Type of widget")
    config_data: dict[str, Any] = Field(..., description="Complete widget configuration as JSON object")

    @field_validator("config_name")
    @classmethod
    def validate_config_name(cls, v: str) -> str:
        """Validate and clean config name."""
        v = v.strip()
        if not v:
            raise ValueError("Config name cannot be empty")
        return v

    @field_validator("config_data")
    @classmethod
    def validate_config_data(cls, v: dict[str, Any]) -> dict[str, Any]:
        """Validate config data is not empty."""
        if not v:
            raise ValueError("Config data cannot be empty")
        return v


class SavedWidgetConfigUpdate(BaseModel):
    """Schema for updating an existing widget configuration."""

    config_name: str | None = Field(None, min_length=1, max_length=100, description="Updated config name")
    config_data: dict[str, Any] | None = Field(None, description="Updated widget configuration")

    @field_validator("config_name")
    @classmethod
    def validate_config_name(cls, v: str | None) -> str | None:
        """Validate and clean config name."""
        if v is not None:
            v = v.strip()
            if not v:
                raise ValueError("Config name cannot be empty")
        return v

    @field_validator("config_data")
    @classmethod
    def validate_config_data(cls, v: dict[str, Any] | None) -> dict[str, Any] | None:
        """Validate config data is not empty if provided."""
        if v is not None and not v:
            raise ValueError("Config data cannot be empty")
        return v


class SavedWidgetConfigResponse(BaseModel):
    """Schema for widget configuration response."""

    id: UUID
    user_id: UUID
    config_name: str
    widget_type: str
    config_data: dict[str, Any]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True  # Allows creating from ORM models


class SavedWidgetConfigListItem(BaseModel):
    """Simplified schema for listing configurations."""

    id: UUID
    config_name: str
    widget_type: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

