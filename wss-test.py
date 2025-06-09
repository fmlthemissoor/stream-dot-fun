import argparse
import asyncio
import json
import time

import aiohttp
import websockets

# --- CoinGecko Price Fetching (from widget.html) ---
sol_price_cache = {"price": 150.0, "timestamp": 0}
SOL_PRICE_CACHE_DURATION = 60  # Cache SOL price for 1 minute
coingecko_lock = asyncio.Lock()


async def get_sol_price_usd() -> float:
    """
    Fetches and caches the price of Solana in USD from CoinGecko.
    """
    now = time.time()
    # Return from cache if fresh
    if now - sol_price_cache["timestamp"] < SOL_PRICE_CACHE_DURATION:
        return sol_price_cache["price"]

    async with coingecko_lock:
        # Re-check cache inside lock to prevent race conditions
        now = time.time()
        if now - sol_price_cache["timestamp"] < SOL_PRICE_CACHE_DURATION:
            return sol_price_cache["price"]

        url = "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd"
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(url) as response:
                    response.raise_for_status()
                    data = await response.json()
                    price = data.get("solana", {}).get("usd")
                    if price:
                        sol_price_cache["price"] = float(price)
                        sol_price_cache["timestamp"] = now
                        # print(f"\nUpdated SOL price from CoinGecko: ${sol_price_cache['price']:.2f}")
                        return sol_price_cache["price"]
        except Exception as e:
            print(f"Error fetching SOL price from CoinGecko: {e}")

        # Return stale price on error, or None if never fetched
        return sol_price_cache["price"]


async def subscribe(token_address: str):
    uri = "wss://ws.gmgn.mobi/quotation"
    try:
        async with websockets.connect(uri) as websocket:
            subscribe_message = {
                "action": "subscribe",
                "channel": "token_activity",
                "data": [{"chain": "sol", "addresses": token_address}],
            }

            # Subscribe to price + activity
            await websocket.send(json.dumps(subscribe_message))
            print(f"> Subscribed to token_activity for {token_address}\n")

            while True:
                try:
                    raw_msg = await websocket.recv()
                    message = json.loads(raw_msg)

                    if message.get("channel") == "token_activity":
                        for tx in message.get("data", []):
                            # Filter out sandwich bot and non-buy transactions
                            if "sandwich_bot" in tx.get("ts", []) or tx.get("e") != "buy":
                                continue

                            # --- Extract data from transaction ---
                            tx_signature = tx.get("m")
                            unit_price_usd = float(tx.get("pu", 0))
                            sol_amount_total = float(tx.get("qa", 0))
                            usd_value_total = float(tx.get("au", 0))
                            token_amount = float(tx.get("ba", 0))

                            if unit_price_usd == 0:
                                continue

                            # --- Calculate Market Cap ---
                            sol_price_in_usd = await get_sol_price_usd()
                            print(f"SOL price in USD: {sol_price_in_usd}")
                            market_cap_usd = unit_price_usd * 1_000_000_000

                            # --- Print Buy Info ---
                            print(f"> BUY DETECTED [{time.strftime('%H:%M:%S')}]")
                            print(f"  Tx: {tx_signature}")
                            print(
                                f"  Amount: {token_amount:,.2f} tokens for {sol_amount_total:.4f} SOL "
                                f"(${usd_value_total:,.2f})"
                            )
                            print(f"  Market Cap: ${market_cap_usd:,.2f}\n")

                except websockets.exceptions.ConnectionClosed:
                    print("Connection with server closed.")
                    break

                except json.JSONDecodeError:
                    print(f"Could not decode JSON: {raw_msg}")

    except Exception as e:
        print(f"An error occurred: {e}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Subscribe to token activity for a given Solana token address.")
    parser.add_argument("--token", help="The Solana token address to monitor.")
    args = parser.parse_args()

    asyncio.run(subscribe(args.token))
