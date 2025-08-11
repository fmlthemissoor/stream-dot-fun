import logging

from fastapi import Depends
from sqlmodel.ext.asyncio.session import AsyncSession

from .db.session import get_async_session
from .repositories.donation import DonationRepository
from .repositories.token_info import TokenInfoRepository
from .settings import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)


def get_donation_repository(session: AsyncSession = Depends(get_async_session)) -> DonationRepository:
    return DonationRepository(session=session)


def get_token_info_repository(session: AsyncSession = Depends(get_async_session)) -> TokenInfoRepository:
    return TokenInfoRepository(session=session)
