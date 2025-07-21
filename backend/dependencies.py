import logging
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from sqlmodel.ext.asyncio.session import AsyncSession

from .db.session import get_async_session
from .repositories.donation import DonationRepository
from .repositories.token_info import TokenInfoRepository
from .schemas.donation import DonationRequest
from .schemas.donation_link import DonationLinkCreate
from .settings import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)


async def check_beta_access_token(beta_access_token: Annotated[str | None, Header(alias="beta-access-token")] = None):
    """
    Dependency that checks for a beta access token in the request headers.
    Protection is skipped if BETA_ACCESS_TOKEN is not set in environment.
    """
    logger.info(f"Checking beta access token: {beta_access_token}")
    if settings.BETA_ACCESS_TOKEN:
        if not beta_access_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Beta access token is required.",
            )

        if beta_access_token != settings.BETA_ACCESS_TOKEN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid beta access token.",
            )


def _check_whitelisted_token(token_mint: str):
    """
    Reusable check to see if a token mint is in the allowed list for beta access.
    Raises HTTPException if not allowed. This is not a dependency itself but a helper.
    """
    logger.info(f"Checking whitelisted donation token: {token_mint}")
    if settings.ALLOWED_BETA_TOKEN_ADDRESSES:
        if token_mint not in settings.ALLOWED_BETA_TOKEN_ADDRESSES:
            logger.warning(f"Action attempt for non-whitelisted token: {token_mint}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your token is not included in the beta access list.",
            )


async def check_whitelisted_donation_token(donation: DonationRequest):
    """
    Dependency to check if the token from a donation request is whitelisted.
    """
    _check_whitelisted_token(donation.streamer_token_mint)


async def check_whitelisted_donation_link_token(link_in: DonationLinkCreate):
    """
    Dependency to check if the token from a donation link request is whitelisted.
    """
    _check_whitelisted_token(link_in.streamer_token_mint)


def get_donation_repository(session: AsyncSession = Depends(get_async_session)) -> DonationRepository:
    return DonationRepository(session=session)


def get_token_info_repository(session: AsyncSession = Depends(get_async_session)) -> TokenInfoRepository:
    return TokenInfoRepository(session=session)
