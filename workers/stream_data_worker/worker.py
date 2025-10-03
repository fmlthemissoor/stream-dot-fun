import asyncio
import json
import logging

import httpx
import redis.asyncio as redis

from backend.settings import get_settings

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)
logger = logging.getLogger(__name__)

settings = get_settings()


MAX_LIVE_TOKENS = 1000


class StreamDataWorkerService:
    KNOWN_LIVE_MINTS_KEY = "known_live_mints"

    def __init__(self) -> None:
        self.http_client = httpx.AsyncClient(timeout=30.0)
        self.redis_client = redis.from_url(settings.REDIS_URL)

    async def _get_live_tokens_page(self, offset: int) -> list[dict]:
        """Fetches a single page of live tokens."""
        base_url = "https://frontend-api-v3.pump.fun/coins/currently-live"
        params = {
            "limit": str(MAX_LIVE_TOKENS),
            "sort": "currently_live",
            "order": "DESC",
            "includeNsfw": "true",
            "offset": str(offset),
        }
        try:
            resp = await self.http_client.get(base_url, params=params)
            resp.raise_for_status()
            return resp.json()
        except httpx.HTTPStatusError as e:
            logger.error(f"pump.fun API returned error for live tokens: {e.response.status_code}")
            raise
        except httpx.RequestError as e:
            logger.error(f"An error occurred while requesting live tokens from pump.fun API: {repr(e)}")
            raise

    async def fetch_live_token_data_from_api(self) -> tuple[set[str], list[dict]]:
        """Fetches all pages of live tokens and returns a set of their mints and a list of token data dicts."""
        all_mints: set[str] = set()
        all_tokens: list[dict] = []
        offset = 0
        limit = MAX_LIVE_TOKENS
        while True:
            try:
                tokens_batch = await self._get_live_tokens_page(offset)
                if not tokens_batch:
                    break
                all_tokens.extend(tokens_batch)
                for token in tokens_batch:
                    identifier = token.get("mint") or token.get("address")
                    if identifier:
                        all_mints.add(identifier)
                    else:
                        logger.warning(f"Token found with no 'mint' or 'address' field: {token}")

                if len(tokens_batch) < limit:
                    break
                offset += limit
                await asyncio.sleep(0.2)  # Small delay to avoid rate limiting

            except Exception as e:
                logger.error(f"Error fetching live tokens page with offset {offset}: {e}")
                break
        return all_mints, all_tokens

    async def get_known_live_mints_from_redis(self) -> set[str]:
        """Retrieves the set of known live mints from Redis."""
        mints = await self.redis_client.smembers(self.KNOWN_LIVE_MINTS_KEY)
        return {m.decode("utf-8") for m in mints}

    async def polling_loop(self):
        """The main polling loop to fetch and cache data."""
        logger.info("Starting stream data worker polling loop...")
        while True:
            try:
                # 1. Fetch live token data from the API
                live_api_mints, live_tokens_data = await self.fetch_live_token_data_from_api()
                logger.info(f"Fetched {len(live_api_mints)} live tokens from API.")

                # Temp: Cache the full token data for the frontend endpoint
                if live_tokens_data:
                    try:
                        await self.redis_client.set("live_tokens", json.dumps(live_tokens_data), ex=300)
                        logger.info(f"Temporarily cached {len(live_tokens_data)} full token objects for frontend.")
                    except Exception as e:
                        logger.error(f"Failed to cache full token data: {e}")

                # 2. Get the last known set of live mints from Redis
                known_live_mints = await self.get_known_live_mints_from_redis()
                logger.info(f"Retrieved {len(known_live_mints)} known live mints from Redis.")

                # 3. Detect state changes
                new_or_returning_mints = live_api_mints - known_live_mints
                ended_mints = known_live_mints - live_api_mints

                if new_or_returning_mints:
                    logger.info(f"New or returning streams ({len(new_or_returning_mints)})")
                if ended_mints:
                    logger.info(f"Ended streams ({len(ended_mints)})")

                # 7. Update Redis state for the next cycle
                if live_api_mints:
                    # Use a pipeline for atomic execution
                    async with self.redis_client.pipeline() as pipe:
                        pipe.delete(self.KNOWN_LIVE_MINTS_KEY)
                        pipe.sadd(self.KNOWN_LIVE_MINTS_KEY, *live_api_mints)
                        await pipe.execute()
                    logger.info(f"Updated known live mints in Redis with {len(live_api_mints)} mints.")

            except Exception as e:
                logger.error(f"Error in polling loop: {e}", exc_info=True)

            await asyncio.sleep(15)

    async def close(self):
        await self.http_client.aclose()
        await self.redis_client.aclose()


async def main():
    """Main worker loop to run the StreamDataWorkerService."""
    logger.info("Initializing stream data worker...")
    worker = None
    try:
        worker = StreamDataWorkerService()
        await worker.polling_loop()
    except Exception as e:
        logger.critical(f"Stream data worker main loop crashed: {e}", exc_info=True)
    finally:
        if worker:
            await worker.close()
        logger.info("Stream data worker has shut down.")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Stream data worker stopped manually.")
