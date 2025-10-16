"""
API routes for saved widget configurations.

All routes require authentication via JWT tokens.
Users can only access their own configurations.
"""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel.ext.asyncio.session import AsyncSession

from ..db.session import get_async_session
from ..dependencies import get_current_user
from ..models.saved_widget_config import SavedWidgetConfig
from ..models.user import User
from ..repositories.saved_widget_config import SavedWidgetConfigRepository
from ..schemas.saved_widget_config import (
    SavedWidgetConfigCreate,
    SavedWidgetConfigListItem,
    SavedWidgetConfigResponse,
    SavedWidgetConfigUpdate,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/saved-configs", tags=["Saved Widget Configs"])


@router.post("/", response_model=SavedWidgetConfigResponse, status_code=status.HTTP_201_CREATED)
async def create_saved_config(
    config_data: SavedWidgetConfigCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_async_session),
) -> SavedWidgetConfigResponse:
    """
    Create a new saved widget configuration.

    Requires authentication. The configuration will be associated with the current user.
    Config names must be unique per user.
    """
    repo = SavedWidgetConfigRepository(session)

    # Check if config name already exists for this user
    existing = await repo.get_by_wallet_and_name(current_user.wallet_address, config_data.config_name)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A configuration with name '{config_data.config_name}' already exists",
        )

    # Create the configuration
    config = SavedWidgetConfig(
        wallet_address=current_user.wallet_address,
        config_name=config_data.config_name,
        widget_type=config_data.widget_type,
        config_data=config_data.config_data,
    )
    saved_config = await repo.create(config)

    return SavedWidgetConfigResponse.model_validate(saved_config)


@router.get("/", response_model=list[SavedWidgetConfigListItem])
async def list_saved_configs(
    current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_async_session)
) -> list[SavedWidgetConfigListItem]:
    """
    List all saved widget configurations for the current user.

    Returns a simplified list with basic information.
    Configurations are ordered by most recently updated first.
    """
    repo = SavedWidgetConfigRepository(session)
    configs = await repo.get_all_by_wallet(current_user.wallet_address)

    return [SavedWidgetConfigListItem.model_validate(config) for config in configs]


@router.get("/{config_id}", response_model=SavedWidgetConfigResponse)
async def get_saved_config(
    config_id: UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_async_session),
) -> SavedWidgetConfigResponse:
    """
    Get a specific saved widget configuration by ID.

    Users can only access their own configurations.
    """
    repo = SavedWidgetConfigRepository(session)
    config = await repo.get_by_id(config_id)

    if not config:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Configuration not found",
        )

    # Ensure user owns this configuration
    if config.wallet_address != current_user.wallet_address:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to access this configuration",
        )

    return SavedWidgetConfigResponse.model_validate(config)


@router.put("/{config_id}", response_model=SavedWidgetConfigResponse)
async def update_saved_config(
    config_id: UUID,
    update_data: SavedWidgetConfigUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_async_session),
) -> SavedWidgetConfigResponse:
    """
    Update an existing saved widget configuration.

    Users can only update their own configurations.
    Only provided fields will be updated (partial update).
    """
    repo = SavedWidgetConfigRepository(session)
    config = await repo.get_by_id(config_id)

    if not config:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Configuration not found",
        )

    # Ensure user owns this configuration
    if config.wallet_address != current_user.wallet_address:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to update this configuration",
        )

    # Check if new config name conflicts with existing
    if update_data.config_name and update_data.config_name != config.config_name:
        name_exists = await repo.config_name_exists_for_user(
            current_user.wallet_address, update_data.config_name, exclude_id=config_id
        )
        if name_exists:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A configuration with name '{update_data.config_name}' already exists",
            )

    # Update only provided fields
    update_dict = update_data.model_dump(exclude_unset=True)
    for key, value in update_dict.items():
        setattr(config, key, value)

    updated_config = await repo.update(config)

    return SavedWidgetConfigResponse.model_validate(updated_config)


@router.delete("/{config_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_saved_config(
    config_id: UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_async_session),
) -> None:
    """
    Delete a saved widget configuration.

    Users can only delete their own configurations.
    """
    repo = SavedWidgetConfigRepository(session)
    config = await repo.get_by_id(config_id)

    if not config:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Configuration not found",
        )

    # Ensure user owns this configuration
    if config.wallet_address != current_user.wallet_address:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to delete this configuration",
        )

    await repo.delete(config)
