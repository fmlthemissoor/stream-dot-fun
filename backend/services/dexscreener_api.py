import json
import logging

import httpx
from async_lru import alru_cache

logger = logging.getLogger(__name__)


@alru_cache(ttl=60 * 5)
async def get_dexscreener_market_cap(mint_address: str) -> float | None:
    """
    Fetches token market cap from dexscreener API.
    """

    url = f"https://api.dexscreener.com/tokens/v1/solana/{mint_address}"
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            if data and isinstance(data, list) and data:
                # Assuming the first pair is the most relevant one
                market_cap = data[0].get("marketCap")
                if market_cap:
                    return float(market_cap)

            logger.warning(f"No marketCap found for {mint_address} in dexscreener response.")
            return None

        except httpx.HTTPStatusError as e:
            logger.error(f"dexscreener API returned error for {mint_address}: {e.response.status_code}")
            # Don't raise, just return None. The frontend can handle it.
            return None

        except (httpx.RequestError, json.JSONDecodeError) as e:
            logger.error(f"An error occurred while requesting dexscreener API for {mint_address}: {repr(e)}")
            return None
