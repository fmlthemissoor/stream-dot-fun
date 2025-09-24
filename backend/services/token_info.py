import json
import logging
from typing import Any
from urllib.parse import urlencode

import httpx
import redis.asyncio as redis
import tls_client
from fastapi import Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from httpx import AsyncClient
from sqlmodel.ext.asyncio.session import AsyncSession

from ..constants.numeric import MIN_SOL_AMOUNT
from ..db.session import get_async_session
from ..models.token_info import TokenInfo
from ..repositories.token_info import TokenInfoRepository
from ..settings import get_settings
from .pump_api import get_pump_token_info

logger = logging.getLogger(__name__)

settings = get_settings()

redis_client = redis.from_url(settings.REDIS_URL)

# TODO: fix this file lol


async def get_cf_cookies_from_redis() -> dict[str, str]:
    cookies_json = await redis_client.get("cf_cookies")
    if not cookies_json:
        raise HTTPException(
            status_code=503,
            detail="Service is warming up, please try again in a few moments.",
        )
    return json.loads(cookies_json)


async def get_token_balance_for_owner(owner_address: str, mint_address: str) -> float:
    """
    Fetches the token balance for a specific owner and mint using a direct RPC call.
    Returns the raw token amount (integer) or 0 on error.
    """
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "getTokenAccountsByOwner",
        "params": [
            owner_address,
            {"mint": mint_address},
            {"encoding": "jsonParsed"},
        ],
    }
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(settings.SOLANA_RPC_URL, json=payload, timeout=10)
            response.raise_for_status()
            data = response.json()

        accounts = data.get("result", {}).get("value", [])
        if not accounts:
            return 0.0  # No token account means a balance of 0

        # Sum up balance from all accounts found (usually just one)
        total_balance = 0.0
        for account_info in accounts:
            balance_str = (
                account_info.get("account", {})
                .get("data", {})
                .get("parsed", {})
                .get("info", {})
                .get("tokenAmount", {})
                .get("amount")
            )
            if balance_str and balance_str.isdigit():
                total_balance += int(balance_str)

        return total_balance / 1e6

    except httpx.HTTPStatusError as e:
        logger.error(f"HTTP error fetching token balance for {owner_address}: {e.response.text}")
        return 0.0
    except Exception as e:
        logger.error(f"Failed to get token balance for {owner_address}: {e}")
        return 0.0


async def get_live_token_mints() -> set[str]:
    """Retrieves the set of live token mints from Redis."""
    try:
        mints = await redis_client.smembers("known_live_mints")
        return {m.decode("utf-8") for m in mints}
    except Exception as e:
        logger.error(f"Error reading known_live_mints from Redis: {e}")
        return set()


async def get_assets_by_creator(creator_address: str) -> list[dict[str, Any]]:
    """
    Fetches assets by creator from Helius API.
    """
    payload = {
        "jsonrpc": "2.0",
        "id": "1",
        "method": "getAssetsByCreator",
        "params": {
            "creatorAddress": creator_address,
            "page": 1,
            "limit": 5,
        },
    }
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(settings.SOLANA_RPC_URL, json=payload, timeout=10)
            response.raise_for_status()
            data = response.json()

        items = data.get("result", {}).get("items", [])
        assets = []
        for item in items:
            if item.get("content", {}).get("metadata", {}).get("name"):
                assets.append(
                    {
                        "id": item["id"],
                        "name": item["content"]["metadata"]["name"],
                    }
                )
        return assets

    except httpx.HTTPStatusError as e:
        logger.error(f"Helius API Error for {creator_address}: {e.response.text}")
        raise HTTPException(status_code=e.response.status_code, detail="Failed to fetch assets from Helius API.")

    except Exception as e:
        logger.error(f"Failed to get assets by creator for {creator_address}: {e}")
        raise HTTPException(status_code=500, detail="An unexpected error occurred while fetching assets.")


# ── headers shared by every request to gmgn.ai ────────────────
HEADERS = {
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/138.0.7204.101 Safari/537.36"
    ),
    "Sec-Fetch-Site": "same-origin",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Dest": "empty",
    "Sec-CH-UA": '"Not)A;Brand";v="8", "Chromium";v="138", "Google Chrome";v="138"',
    "Sec-CH-UA-Platform": "Linux",
}


async def _get_created_tokens(wallet_address: str) -> Any:
    cookies = await get_cf_cookies_from_redis()

    qs = urlencode(
        {
            "device_id": "fastapi",
            "client_id": "gmgn_web",
            "from_app": "gmgn",
            "app_ver": "web",
            "tz_name": "America/New_York",
            "tz_offset": -14400,
            "app_lang": "en-US",
            "os": "web",
            "chain": "sol",
            "address": wallet_address,
        }
    )
    url = f"https://gmgn.ai/api/v1/dev_created_tokens/sol/{wallet_address}?{qs}"

    session = tls_client.Session(
        client_identifier="chrome_138",
        random_tls_extension_order=True,
    )
    session.headers.update(
        HEADERS
        | {
            "Origin": "https://gmgn.ai",
            "Referer": f"https://gmgn.ai/sol/address/{wallet_address}",
        }
    )
    for n, v in cookies.items():
        session.cookies.set(n, v, domain=".gmgn.ai", path="/")

    # tls_client is blocking ⇒ run in a worker thread
    resp = await run_in_threadpool(session.get, url)
    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)

    return resp.json()


async def _check_gmgn_migration_status(mint_address: str) -> bool:
    """
    Checks token migration status from pump.fun using GMGN API.
    """
    cookies = await get_cf_cookies_from_redis()

    # These query params seems to be for tracking/analytics, but let's include them to be safe
    qs = urlencode(
        {
            "device_id": "fastapi",
            "client_id": "gmgn_web",
            "from_app": "gmgn",
            "app_ver": "web",
            "tz_name": "America/New_York",
            "tz_offset": -14400,
            "app_lang": "en-US",
            "os": "web",
        }
    )
    url = f"https://gmgn.ai/api/v1/mutil_window_token_info?{qs}"

    session = tls_client.Session(
        client_identifier="chrome_138",
        random_tls_extension_order=True,
    )
    session.headers.update(
        HEADERS
        | {
            "Origin": "https://gmgn.ai",
            "Referer": f"https://gmgn.ai/sol/token/{mint_address}",
            "Content-Type": "application/json",
        }
    )
    for n, v in cookies.items():
        session.cookies.set(n, v, domain=".gmgn.ai", path="/")

    payload = {"chain": "sol", "addresses": [mint_address]}

    resp = await run_in_threadpool(session.post, url, json=payload)
    if resp.status_code != 200:
        logger.error(f"GMGN API request failed with status {resp.status_code}: {resp.text}")
        raise HTTPException(status_code=resp.status_code, detail=resp.text)

    data = resp.json()

    if data.get("code") != 0 or not data.get("data"):
        logger.error(f"GMGN API returned an error: {data}")
        raise HTTPException(status_code=404, detail="Token info not found on GMGN or API error.")

    token_info_list = data["data"]
    if not isinstance(token_info_list, list) or not token_info_list:
        raise HTTPException(status_code=404, detail="Token info not found in GMGN response data.")

    token_info = token_info_list[0]

    # Prefer `tpool` as it seems more direct, fallback to `pool`
    tpool = token_info.get("tpool", {})
    exchange = tpool.get("exchange")

    if not exchange:
        pool = token_info.get("pool", {})
        exchange = pool.get("exchange")

    if not exchange:
        logger.error(f"Could not find 'exchange' in GMGN response for {mint_address}")
        raise HTTPException(status_code=500, detail="Could not determine migration status from GMGN API response.")

    # if exchange is 'pump', it's not migrated. Otherwise, it is.
    return exchange != "pump"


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
        client: AsyncClient,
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
            token_info = await get_pump_token_info(streamer_token_mint, client)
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
            updated_token_info = await self.repo.update(token_info_to_update)
            logger.info(f"Successfully updated token info for token {token_mint}.")

        return updated_token_info

    async def check_and_update_migration_status(self, mint_address: str) -> bool:
        """
        Checks if a token is migrated.
        First checks the DB, then an external API. Updates DB if newly migrated.
        """
        token_info = await self.repo.get_by_token_mint(mint_address)

        # If we have a record and it's already marked as migrated, we're done.
        if token_info and token_info.is_migrated:
            return True

        # If not known or not marked as migrated, check the external API.
        is_migrated = await _check_gmgn_migration_status(mint_address)

        # TODO: remove this once we have a proper migration status check
        # HARDCODED FOR NOW
        if mint_address == "CVS4NMq2AVSJEzi9ui8TCm3QrCTfDtRmKZh6cSdnpump":
            is_migrated = True

        # If the token exists in our DB and the API confirms migration, update our record.
        if token_info and is_migrated:
            token_info.is_migrated = True
            await self.repo.update(token_info)

        return is_migrated

    async def get_by_link_name(self, link_name: str) -> TokenInfo:
        """Get token info by its link name."""
        link = await self.repo.get_by_link_name(link_name)
        if not link:
            raise HTTPException(status_code=404, detail="Donation link not found.")
        return link

    async def get_by_token_mint(self, token_mint: str) -> TokenInfo:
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
