import logging

import httpx
from fastapi import Depends, Request
from sqlmodel.ext.asyncio.session import AsyncSession

from .db.session import get_async_session
from .repositories.donation import DonationRepository
from .repositories.saved_widget_config import SavedWidgetConfigRepository
from .repositories.token_info import TokenInfoRepository
from .repositories.user import UserRepository
from .settings import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)

# A shared client instance with a longer timeout that will be
# initialized and closed by the main application's lifespan events.
client: httpx.AsyncClient | None = None


async def startup_pump_api_client():
    """
    Initializes the HTTP client for the pump API.
    This function is typically called during application startup.
    """
    global client
    if client is None:
        client = httpx.AsyncClient(timeout=httpx.Timeout(15.0, connect=15.0))
        logger.info("HTTP client initialized successfully.")
    else:
        logger.info("HTTP client is already initialized.")


async def get_http_client(request: Request) -> httpx.AsyncClient:
    return request.app.state.http_client


def get_donation_repository(session: AsyncSession = Depends(get_async_session)) -> DonationRepository:
    return DonationRepository(session=session)


def get_token_info_repository(session: AsyncSession = Depends(get_async_session)) -> TokenInfoRepository:
    return TokenInfoRepository(session=session)


def get_user_repository(session: AsyncSession = Depends(get_async_session)) -> UserRepository:
    return UserRepository(session=session)


def get_saved_widget_config_repository(
    session: AsyncSession = Depends(get_async_session),
) -> SavedWidgetConfigRepository:
    return SavedWidgetConfigRepository(session=session)
