import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession

from ..constants.numeric import MIN_SOL_AMOUNT
from ..db.session import get_async_session
from ..models.token_info import TokenInfo
from ..repositories.token_info import TokenInfoRepository
from ..routes.token_info import get_pump_token_info

logger = logging.getLogger(__name__)


class TokenInfoService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = TokenInfoRepository(db)

    async def create_token_info(
        self,
        link_name: str,
        streamer_wallet: str,
        streamer_token_mint: str,
        streamer_token_name: str,
        min_donation_amount: float | None = None,
    ) -> TokenInfo:
        """Create a new token info entry if the link_name is not taken."""
        logger.info(f"Attempting to create token info entry with link_name: {link_name}")

        if min_donation_amount is not None and min_donation_amount < MIN_SOL_AMOUNT:
            raise HTTPException(
                status_code=400, detail=f"Minimum donation amount must be at least {MIN_SOL_AMOUNT} SOL."
            )

        # Verify the streamer_wallet is the actual creator of the token
        try:
            token_info = await get_pump_token_info(streamer_token_mint)
            if not isinstance(token_info, dict) or token_info.get("creator") != streamer_wallet:
                raise HTTPException(
                    status_code=403,
                    detail="The provided wallet address is not the creator of this token.",
                )

        except HTTPException as e:
            if e.status_code == 404:
                raise HTTPException(status_code=404, detail="Token not found on pump.fun.") from e
            raise HTTPException(status_code=502, detail=f"Failed to verify token on pump.fun: {e.detail}") from e

        # Check if link_name already exists
        if await self.repo.link_name_exists(link_name):
            logger.warning(f"Failed to create token info entry. Link name '{link_name}' already exists.")
            raise HTTPException(status_code=409, detail="A donation link with this link name already exists.")

        token_info_data: dict[str, Any] = {
            "link_name": link_name,
            "streamer_wallet": streamer_wallet,
            "streamer_token_mint": streamer_token_mint,
            "streamer_token_name": streamer_token_name,
        }
        if min_donation_amount is not None:
            token_info_data["min_donation_amount"] = min_donation_amount

        token_info = TokenInfo(**token_info_data)

        created_token_info = await self.repo.create(token_info)
        logger.info(f"Successfully created token info entry with ID: {created_token_info.id}")
        return created_token_info

    async def update_donation_link_settings(
        self,
        token_mint: str,
        current_streamer_wallet: str,
        new_link_name: str | None = None,
        min_donation_amount: float | None = None,
    ) -> TokenInfo:
        """Update settings for a donation link, with ownership and availability checks."""
        logger.info(f"Attempting to update settings for token {token_mint}")

        # 1. Find the existing link
        token_info_to_update = await self.repo.get_by_token_mint(token_mint)
        if not token_info_to_update:
            raise HTTPException(status_code=404, detail="Donation link not found.")

        # 2. Verify ownership
        if token_info_to_update.streamer_wallet != current_streamer_wallet:
            logger.warning(
                f"Auth error: Wallet {current_streamer_wallet} attempted to update token info for token {token_mint}"
            )
            raise HTTPException(status_code=403, detail="Not authorized to update this link.")

        has_updates = False
        if new_link_name is not None and token_info_to_update.link_name != new_link_name:
            if await self.repo.link_name_exists(new_link_name):
                logger.warning(f"Failed to update link name. New name '{new_link_name}' is already taken.")
                raise HTTPException(status_code=409, detail="The new link name is already taken.")
            token_info_to_update.link_name = new_link_name
            has_updates = True

        if min_donation_amount is not None and token_info_to_update.min_donation_amount != min_donation_amount:
            if min_donation_amount < MIN_SOL_AMOUNT:
                raise HTTPException(
                    status_code=400, detail=f"Minimum donation amount must be at least {MIN_SOL_AMOUNT} SOL."
                )
            token_info_to_update.min_donation_amount = min_donation_amount
            has_updates = True

        updated_token_info = token_info_to_update
        if has_updates:
            token_info_to_update.updated_at = datetime.now(timezone.utc)
            updated_token_info = await self.repo.update(token_info_to_update)
            logger.info(f"Successfully updated token info for token {token_mint}.")

        return updated_token_info

    async def get_by_link_name(self, link_name: str) -> TokenInfo:
        """Get token info by its link name."""

        link = await self.repo.get_by_link_name(link_name)
        if not link:
            raise HTTPException(status_code=404, detail="Donation link not found.")
        return link

    async def get_by_token_mint(self, token_mint: str) -> TokenInfo | None:
        """Get token info by its token mint."""
        link = await self.repo.get_by_token_mint(token_mint)
        if not link:
            raise HTTPException(status_code=404, detail="Donation link not found for this token mint.")
        return link

    async def get_by_streamer_wallet(self, streamer_wallet: str) -> list[TokenInfo]:
        """Get all token infos for a given streamer wallet."""
        return await self.repo.get_by_streamer_wallet(streamer_wallet)

    async def link_name_exists(self, link_name: str) -> bool:
        """Check if a donation link link name is already taken."""
        return await self.repo.link_name_exists(link_name)


def get_token_info_service(db: AsyncSession = Depends(get_async_session)) -> TokenInfoService:
    return TokenInfoService(db)
