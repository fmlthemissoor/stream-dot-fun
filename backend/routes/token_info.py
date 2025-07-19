import json
import logging
import os
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlencode

import httpx
import redis.asyncio as redis
import tls_client
from async_lru import alru_cache
from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from ..dependencies import get_token_info_repository
from ..repositories.token_info import TokenInfoRepository

logger = logging.getLogger(__name__)

# TODO: clean up these routes
router = APIRouter(prefix="/token-info", tags=["Token Info"])

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
redis_client = redis.from_url(REDIS_URL)


class IsMigratedResponse(BaseModel):
    is_migrated: bool


async def get_cf_cookies_from_redis() -> dict[str, str]:
    cookies_json = await redis_client.get("cf_cookies")
    if not cookies_json:
        raise HTTPException(
            status_code=503,
            detail="Service is warming up, please try again in a few moments.",
        )
    return json.loads(cookies_json)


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


# ── FastAPI route ───────────────────────────────────────────────────────────
@router.get("/is-migrated/{mint_address}", response_model=IsMigratedResponse)
async def get_migration_status(
    mint_address: str,
    token_info_repo: TokenInfoRepository = Depends(get_token_info_repository),
) -> IsMigratedResponse:
    token_info = await token_info_repo.get_by_token_mint(mint_address)
    # if not token_info:
    #     raise HTTPException(status_code=404, detail="Token not found in our database.")

    if token_info and token_info.is_migrated:
        return IsMigratedResponse(is_migrated=True)

    # If not migrated in DB, check the API
    is_migrated = await _check_gmgn_migration_status(mint_address)

    if token_info and is_migrated:
        token_info.is_migrated = True
        token_info.updated_at = datetime.now(timezone.utc)
        await token_info_repo.update(token_info)

    return IsMigratedResponse(is_migrated=is_migrated)


@router.get("/by-wallet/{wallet_address}", response_model=Any)
async def get_created_tokens(wallet_address: str) -> Any:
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


@router.get("/by-mint/{mint_address}", response_model=Any)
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
            return resp.json()

        except httpx.HTTPStatusError as e:
            raise HTTPException(status_code=e.response.status_code, detail=e.response.text)

        except httpx.RequestError as e:
            raise HTTPException(status_code=500, detail=f"An error occurred while requesting {e.request.url!r}.")


@router.get("/token-supply/{token_address}", response_model=Any)
async def get_token_supply(token_address: str):
    solana_api_url = "https://api.mainnet-beta.solana.com"
    headers = {"Content-Type": "application/json"}
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "getTokenSupply",
        "params": [token_address],
    }

    # TODO: too many logs here
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(solana_api_url, json=payload, headers=headers)
            response.raise_for_status()  # Raise an exception for bad status codes
            return response.json()

        except httpx.HTTPStatusError as e:
            logger.error(f"Error fetching token supply: {e}")
            return {"error": "Failed to fetch token supply from Solana API"}, e.response.status_code

        except httpx.RequestError as e:
            logger.error(f"Request to Solana API failed: {e}")
            return {"error": "Failed to connect to Solana API"}, 503
