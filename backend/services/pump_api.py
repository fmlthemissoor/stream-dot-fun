import json
import logging
from typing import Any

import httpx
from async_lru import alru_cache
from fastapi import HTTPException

logger = logging.getLogger(__name__)


@alru_cache(maxsize=2048)
async def get_pump_token_info(mint_address: str) -> Any:
    """
    Fetches token information from pump.fun API.
    """
    url = f"https://frontend-api-v3.pump.fun/coins/{mint_address}"
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(url)
            resp.raise_for_status()  # Raises HTTPStatusError for 4xx/5xx responses
            logger.info(f"Successfully fetched token info for {mint_address} from pump.fun.")
            return resp.json()

        except httpx.HTTPStatusError as e:
            logger.error(f"pump.fun API returned error for {mint_address}: {e.response.status_code}")
            raise HTTPException(status_code=e.response.status_code, detail=e.response.text) from e

        except httpx.RequestError as e:
            logger.error(f"An error occurred while requesting pump.fun API for {mint_address}: {repr(e)}")
            raise HTTPException(status_code=500, detail=f"An error occurred while requesting {e.request.url!r}.") from e


async def get_live_tokens(offset: int = 0) -> Any:
    """
    Fetches live tokens from pump.fun API.
    """
    base_url = "https://frontend-api-v3.pump.fun/coins/currently-live"
    params = {
        "limit": "48",
        "sort": "currently_live",
        "order": "DESC",
        "includeNsfw": "true",
        "offset": str(offset),
    }
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(base_url, params=params)
            resp.raise_for_status()
            logger.info(f"Successfully fetched live tokens with offset {offset} from pump.fun.")
            return resp.json()
        except httpx.HTTPStatusError as e:
            logger.error(f"pump.fun API returned error for live tokens: {e.response.status_code}")
            raise HTTPException(status_code=e.response.status_code, detail=e.response.text) from e
        except httpx.RequestError as e:
            logger.error(f"An error occurred while requesting live tokens from pump.fun API: {repr(e)}")
            raise HTTPException(status_code=500, detail=f"An error occurred while requesting {e.request.url!r}.") from e


async def get_pump_user_info(wallet_address: str) -> Any:
    """
    Fetches user information from pump.fun API.
    """
    url = f"https://frontend-api-v3.pump.fun/users/{wallet_address}"
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(url)
            resp.raise_for_status()
        except httpx.HTTPStatusError as e:
            logger.error(f"pump.fun API returned error for {wallet_address}: {e.response.status_code}")
            raise HTTPException(status_code=e.response.status_code, detail=e.response.text) from e
        except httpx.RequestError as e:
            logger.error(f"An error occurred while requesting pump.fun API for {wallet_address}: {repr(e)}")
            raise HTTPException(status_code=500, detail=f"An error occurred while requesting {e.request.url!r}.") from e

        try:
            logger.info(f"Successfully fetched user info for {wallet_address} from pump.fun.")
            return resp.json()
        except json.JSONDecodeError:
            logger.warning(f"Could not decode JSON for user {wallet_address}. Response body: {resp.text}")
            return {}


async def get_clips_count(mint_address: str) -> Any:
    """
    Fetches clips count from pump.fun API.
    """
    url = f"https://livestream-api.pump.fun/clips/{mint_address}/counts"
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(url)
            resp.raise_for_status()
        except httpx.HTTPStatusError as e:
            logger.error(f"pump.fun API returned error for clips count on {mint_address}: {e.response.status_code}")
            raise HTTPException(status_code=e.response.status_code, detail=e.response.text) from e
        except httpx.RequestError as e:
            logger.error(f"An error occurred while requesting pump.fun API for clips count on {mint_address}: {repr(e)}")
            raise HTTPException(status_code=500, detail=f"An error occurred while requesting {e.request.url!r}.") from e

        try:
            logger.info(f"Successfully fetched clips count for {mint_address} from pump.fun.")
            return resp.json()
        except json.JSONDecodeError:
            logger.warning(f"Could not decode JSON for clips count {mint_address}. Response body: {resp.text}")
            return {}


async def get_livestream_meta(mint_address: str) -> Any:
    """
    Fetches livestream metadata from pump.fun API.
    """
    url = "https://livestream-api.pump.fun/livestream"
    params = {"mintId": mint_address}
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
        except httpx.HTTPStatusError as e:
            logger.error(f"pump.fun API returned error for livestream meta on {mint_address}: {e.response.status_code}")
            raise HTTPException(status_code=e.response.status_code, detail=e.response.text) from e
        except httpx.RequestError as e:
            logger.error(f"An error occurred while requesting pump.fun API for livestream meta on {mint_address}: {repr(e)}")
            raise HTTPException(status_code=500, detail=f"An error occurred while requesting {e.request.url!r}.") from e

        try:
            logger.info(f"Successfully fetched livestream meta for {mint_address} from pump.fun.")
            return resp.json()
        except json.JSONDecodeError:
            logger.warning(f"Could not decode JSON for livestream meta {mint_address}. Response body: {resp.text}")
            return {}
