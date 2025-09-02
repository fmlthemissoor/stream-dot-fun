import logging
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..services.dexscreener_api import get_dexscreener_market_cap
from ..services.pump_api import (
    get_clips_count,
    get_live_tokens,
    get_livestream_meta,
    get_pump_token_info,
    get_pump_user_info,
)
from ..services.token_info import TokenInfoService, _get_created_tokens, get_token_info_service

logger = logging.getLogger(__name__)

# TODO: clean up these routes
router = APIRouter(prefix="/token-info", tags=["Token Info"])


class IsMigratedResponse(BaseModel):
    is_migrated: bool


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
async def get_pump_token_info_route(mint_address: str) -> Any:
    """
    Fetches token information from pump.fun API.
    """
    return await get_pump_token_info(mint_address)


@router.get("/live-tokens", response_model=Any)
async def get_live_tokens_route(offset: int = 0) -> Any:
    """
    Fetches live tokens from pump.fun API.
    """
    return await get_live_tokens(offset)


@router.get("/user-profile/{wallet_address}", response_model=Any)
async def get_user_profile_route(wallet_address: str) -> Any:
    """
    Fetches user profile from pump.fun API.
    """
    return await get_pump_user_info(wallet_address)


@router.get("/clips-count/{mint_address}", response_model=Any)
async def get_clips_count_route(mint_address: str) -> Any:
    """
    Fetches clips count from pump.fun API.
    """
    return await get_clips_count(mint_address)


@router.get("/livestream-meta/{mint_address}", response_model=Any)
async def get_livestream_meta_route(mint_address: str) -> Any:
    """
    Fetches livestream metadata from pump.fun API.
    """
    return await get_livestream_meta(mint_address)


@router.get("/stream/market-cap", response_model=Any)
async def get_stream_market_cap() -> Any:
    """
    Fetches STREAM token market cap from dexscreener.
    """
    stream_token_address = "2EYvskXTncMS11vejJcWHh8fPaCFy6bzDcVnmofEpump"
    market_cap = await get_dexscreener_market_cap(stream_token_address)
    if market_cap is None:
        raise HTTPException(status_code=404, detail="Market cap not found for STREAM token.")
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
