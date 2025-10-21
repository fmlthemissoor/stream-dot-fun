from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import desc
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.saved_widget_config import SavedWidgetConfig


class SavedWidgetConfigRepository:
    """Repository for SavedWidgetConfig database operations."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, config: SavedWidgetConfig) -> SavedWidgetConfig:
        """Create a new widget configuration."""
        self.session.add(config)
        await self.session.commit()
        await self.session.refresh(config)
        return config

    async def get_by_id(self, config_id: UUID) -> SavedWidgetConfig | None:
        """Get a configuration by its ID."""
        statement = select(SavedWidgetConfig).where(SavedWidgetConfig.id == config_id)
        result = await self.session.exec(statement)
        return result.first()

    async def get_all_by_wallet(self, wallet_address: str) -> list[SavedWidgetConfig]:
        """Get all configurations for a specific user (by wallet address)."""
        statement = (
            select(SavedWidgetConfig)
            .where(SavedWidgetConfig.wallet_address == wallet_address)
            .order_by(desc(SavedWidgetConfig.updated_at))  # Most recently updated first
        )
        result = await self.session.exec(statement)
        return list(result.all())

    async def get_by_wallet_and_name(self, wallet_address: str, config_name: str) -> SavedWidgetConfig | None:
        """
        Get a specific configuration by wallet address and config name.
        Useful for checking if a name is already taken.
        """
        statement = select(SavedWidgetConfig).where(
            SavedWidgetConfig.wallet_address == wallet_address, SavedWidgetConfig.config_name == config_name
        )
        result = await self.session.exec(statement)
        return result.first()

    async def update(self, config: SavedWidgetConfig) -> SavedWidgetConfig:
        """Update an existing configuration."""
        config.updated_at = datetime.now(timezone.utc)
        self.session.add(config)
        await self.session.commit()
        await self.session.refresh(config)
        return config

    async def delete(self, config: SavedWidgetConfig) -> None:
        """Delete a configuration."""
        await self.session.delete(config)
        await self.session.commit()

    async def config_name_exists_for_user(
        self, wallet_address: str, config_name: str, exclude_id: UUID | None = None
    ) -> bool:
        """
        Check if a config name already exists for a user.

        Args:
            wallet_address: The user's wallet address
            config_name: The config name to check
            exclude_id: Optional config ID to exclude from the check (useful when updating)

        Returns:
            True if the name exists, False otherwise
        """
        statement = select(SavedWidgetConfig.id).where(
            SavedWidgetConfig.wallet_address == wallet_address, SavedWidgetConfig.config_name == config_name
        )

        if exclude_id:
            statement = statement.where(SavedWidgetConfig.id != exclude_id)

        result = await self.session.exec(statement)
        return result.first() is not None
