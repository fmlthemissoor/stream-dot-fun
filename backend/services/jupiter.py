import logging

import httpx

from ..settings import get_settings

settings = get_settings()

logger = logging.getLogger(__name__)

# Jupiter API constants
JUPITER_QUOTE_API = "https://quote-api.jup.ag/v6"
SOL_MINT = "So11111111111111111111111111111111111111112"


class JupiterService:
    def __init__(self):
        self.base_url = JUPITER_QUOTE_API
        self.http_client = httpx.AsyncClient(timeout=30.0)

    async def get_swap_quote(
        self,
        input_mint: str,
        output_mint: str,
        amount: int,
        slippage_bps: int = 300,  # 3% default slippage
    ) -> dict | None:
        """
        Get a quote for swapping tokens using Jupiter API.

        Args:
            input_mint: Source token mint address
            output_mint: Destination token mint address
            amount: Amount in token's smallest unit (lamports for SOL)
            slippage_bps: Slippage tolerance in basis points

        Returns:
            Quote response dict or None if failed
        """
        try:
            params = {
                "inputMint": input_mint,
                "outputMint": output_mint,
                "amount": str(amount),
                "slippageBps": str(slippage_bps),
                "onlyDirectRoutes": "false",
                "asLegacyTransaction": "false",
            }

            response = await self.http_client.get(f"{self.base_url}/quote", params=params)
            response.raise_for_status()

            quote_data = response.json()
            logger.info(f"Got Jupiter quote: {amount} {input_mint} -> {quote_data.get('outAmount')} {output_mint}")
            return quote_data

        except Exception as e:
            logger.error(f"Failed to get Jupiter quote: {e}")
            return None

    async def get_swap_instructions(
        self,
        quote_response: dict,
        user_public_key: str,
        destination_token_account: str | None = None,
    ) -> dict | None:
        """
        Get swap instructions from Jupiter API.

        Args:
            quote_response: Quote response from get_swap_quote
            user_public_key: User's wallet public key (the authority performing the swap)
            destination_token_account: Optional destination token account

        Returns:
            Instructions response dict or None if failed
        """
        try:
            payload = {
                "quoteResponse": quote_response,
                "userPublicKey": user_public_key,
                "wrapAndUnwrapSol": True,
                "computeUnitPriceMicroLamports": "auto",
                "dynamicComputeUnitLimit": True,
                "skipUserAccountsRpcCalls": True,
            }

            if destination_token_account:
                payload["destinationTokenAccount"] = destination_token_account

            response = await self.http_client.post(
                f"{self.base_url}/swap-instructions",
                json=payload,
                headers={"Content-Type": "application/json"},
            )
            response.raise_for_status()

            instructions_data = response.json()
            logger.info("Got Jupiter swap instructions for quote")
            return instructions_data

        except Exception as e:
            logger.error(f"Failed to get Jupiter swap instructions: {e}")
            return None

    async def get_sol_to_token_quote(self, token_mint: str, sol_amount_lamports: int) -> dict | None:
        """
        Get a quote for swapping SOL to a specific token.

        Args:
            token_mint: Target token mint address
            sol_amount_lamports: Amount of SOL in lamports

        Returns:
            Quote response dict or None if failed
        """
        return await self.get_swap_quote(
            input_mint=SOL_MINT,
            output_mint=token_mint,
            amount=sol_amount_lamports,
            slippage_bps=1000,  # 10% slippage for burns to ensure they go through
        )

    async def get_sol_to_token_instructions(
        self,
        token_mint: str,
        sol_amount_lamports: int,
        user_public_key: str,
        destination_token_account: str | None = None,
    ) -> dict | None:
        """
        Get instructions for swapping SOL to a specific token.

        Args:
            token_mint: Target token mint address
            sol_amount_lamports: Amount of SOL in lamports
            user_public_key: User's wallet public key
            destination_token_account: Optional destination token account

        Returns:
            Instructions response dict or None if failed
        """
        # First get quote
        quote = await self.get_sol_to_token_quote(token_mint, sol_amount_lamports)
        if not quote:
            return None

        # Then get instructions
        return await self.get_swap_instructions(quote, user_public_key, destination_token_account)

    async def close(self):
        """Close the HTTP client."""
        await self.http_client.aclose()
