import json
import logging
import os
from typing import Any
from urllib.parse import urlencode

import httpx
import redis.asyncio as redis
import tls_client
from async_lru import alru_cache
from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool

logger = logging.getLogger(__name__)

# TODO: clean up these routes
router = APIRouter(prefix="/token-info", tags=["Token Info"])

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
redis_client = redis.from_url(REDIS_URL)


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


# ── FastAPI route ───────────────────────────────────────────────────────────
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
