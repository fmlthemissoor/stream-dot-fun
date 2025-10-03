import json
import logging
from typing import Any

import httpx
import redis.asyncio as redis
from fastapi import APIRouter, Depends, HTTPException
from httpx import AsyncClient

from ..dependencies import get_http_client
from ..schemas.token_info import Asset, IsMigratedResponse
from ..services import dexscreener_api, pump_api
from ..services.token_info import TokenInfoService, _get_created_tokens, get_assets_by_creator, get_token_info_service
from ..settings import get_settings

logger = logging.getLogger(__name__)

settings = get_settings()

redis_client = redis.from_url(settings.REDIS_URL)


# TODO: clean up these routes
router = APIRouter(prefix="/token-info", tags=["Token Info"])


@router.get("/assets/by-creator/{creator_address}", response_model=list[Asset])
async def get_assets_by_creator_route(creator_address: str) -> list[Asset]:
    """
    Fetches assets by creator from Helius API via the backend.
    """
    return [Asset(**asset) for asset in await get_assets_by_creator(creator_address)]


# ── FastAPI route ───────────────────────────────────────────────────────────
@router.get("/is-migrated/{mint_address}", response_model=IsMigratedResponse)
async def get_migration_status(
    mint_address: str,
    token_info_service: TokenInfoService = Depends(get_token_info_service),
) -> IsMigratedResponse:
    is_migrated = await token_info_service.check_and_update_migration_status(mint_address)
    return IsMigratedResponse(is_migrated=is_migrated)


@router.get("/by-wallet/{wallet_address}", response_model=Any)
async def get_created_tokens(wallet_address: str) -> Any:
    return await _get_created_tokens(wallet_address)


@router.get("/by-mint/{mint_address}", response_model=Any)
async def get_token_info(mint_address: str, client: AsyncClient = Depends(get_http_client)) -> Any:
    """
    Fetches token information from pump.fun API.
    """
    return await pump_api.get_pump_token_info(mint_address, client)


@router.get("/live-tokens", response_model=Any)
async def get_live_tokens() -> Any:
    """
    Fetches the entire list of live tokens from Redis cache.
    """
    cache_key = "live_tokens"
    try:
        cached_tokens_json = await redis_client.get(cache_key)
        if cached_tokens_json:
            # Return the entire list of tokens
            return json.loads(cached_tokens_json)
        else:
            logger.warning("Live tokens cache is empty.")
            return []
    except Exception as e:
        logger.error(f"Error reading from Redis cache: {e}")
        return []


@router.get("/user-profile/{wallet_address}", response_model=Any)
async def get_user_profile(wallet_address: str, client: AsyncClient = Depends(get_http_client)) -> Any:
    """
    Fetches user profile from pump.fun API.
    """
    return await pump_api.get_pump_user_info(wallet_address, client)


@router.get("/clips-count/{mint_address}", response_model=Any)
async def get_clips_count(mint_address: str, client: AsyncClient = Depends(get_http_client)) -> Any:
    """
    Fetches clips count from pump.fun API.
    """
    return await pump_api.get_clips_count(mint_address, client)


@router.get("/livestream-meta/{mint_address}", response_model=Any)
async def get_livestream_meta(mint_address: str, client: AsyncClient = Depends(get_http_client)) -> Any:
    """
    Fetches livestream metadata from pump.fun API.
    """
    return await pump_api.get_livestream_meta(mint_address, client)


@router.get("/stream/market-cap", response_model=Any)
async def get_stream_market_cap() -> Any:
    """
    Fetches STREAM token market cap from dexscreener.
    """
    stream_token_address = "2EYvskXTncMS11vejJcWHh8fPaCFy6bzDcVnmofEpump"
    market_cap = await dexscreener_api.get_dexscreener_market_cap(stream_token_address)
    if market_cap is None:
        raise HTTPException(status_code=404, detail="Market cap not found for STREAM token.")
    return {"marketCap": market_cap}


@router.get("/dexscreener/market-cap/{mint_address}", response_model=Any)
async def get_dexscreener_market_cap(mint_address: str) -> Any:
    """
    Fetches token market cap from dexscreener for any token.
    """
    market_cap = await dexscreener_api.get_dexscreener_market_cap(mint_address)
    if market_cap is None:
        raise HTTPException(status_code=404, detail=f"Market cap not found for token {mint_address}.")
    return {"marketCap": market_cap}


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
