import asyncio
import json
import logging
import os
import time

import redis.asyncio as redis
from playwright.async_api import async_playwright
from playwright_stealth import Stealth

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")

COOKIE_KEY = "cf_cookies"
COOKIE_TTL_SECONDS = 60 * 60  # 1 hour
REFRESH_INTERVAL_SECONDS = 60 * 55  # 55 minutes, to refresh before expiry


async def get_cf_cookies() -> dict[str, str]:
    """
    Launches a headless browser with Playwright to solve Cloudflare's challenge
    and retrieve the necessary cookies.
    """
    logging.info("Attempting to fetch Cloudflare cookies...")
    async with Stealth().use_async(async_playwright()) as p:
        browser = await p.chromium.launch(headless=True, args=["--no-sandbox"])
        ctx = await browser.new_context(locale="en-US", timezone_id="America/New_York")
        page = await ctx.new_page()
        try:
            await page.goto("https://gmgn.ai", wait_until="networkidle", timeout=30000)

            deadline = time.time() + 25
            while time.time() < deadline:
                cookies = await ctx.cookies()
                wanted_cookies = {
                    c["name"]: c["value"] for c in cookies if c["name"] in {"cf_clearance", "__cf_clearance"}
                }
                if wanted_cookies:
                    logging.info("Successfully fetched Cloudflare cookies.")
                    await browser.close()
                    return wanted_cookies
                await asyncio.sleep(0.5)

            raise RuntimeError("Failed to get Cloudflare cookies within the time limit.")
        finally:
            await browser.close()


async def main():
    """
    Main worker loop to refresh and store Cloudflare cookies in Redis.
    """
    redis_url = os.getenv("REDIS_URL", "redis://redis:6379/0")
    redis_client = redis.from_url(redis_url)

    while True:
        try:
            cookies = await get_cf_cookies()
            await redis_client.set(COOKIE_KEY, json.dumps(cookies), ex=COOKIE_TTL_SECONDS)
            logging.info(f"Cloudflare cookies refreshed. Next refresh in {REFRESH_INTERVAL_SECONDS / 60} minutes.")
        except Exception as e:
            logging.error(f"An error occurred while refreshing cookies: {e}")

        await asyncio.sleep(REFRESH_INTERVAL_SECONDS)


if __name__ == "__main__":
    logging.info("Starting Cloudflare cookie refresher worker.")
    # In python 3.10+ we should handle the case where the event loop is closed on shutdown
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logging.info("Worker stopped.")
