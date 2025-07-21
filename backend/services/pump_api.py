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
            logger.error(f"An error occurred while requesting pump.fun API for {mint_address}: {e}")
            raise HTTPException(status_code=500, detail=f"An error occurred while requesting {e.request.url!r}.") from e
