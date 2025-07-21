import asyncio
import base64
import logging

import httpx
from solana.rpc.api import Client
from solana.rpc.core import RPCException
from solana.rpc.types import TxOpts
from solders.instruction import AccountMeta, Instruction
from solders.keypair import Keypair
from solders.message import Message, MessageV0
from solders.pubkey import Pubkey
from solders.transaction import VersionedTransaction
from spl.token.constants import TOKEN_PROGRAM_ID
from spl.token.instructions import BurnParams, burn, get_associated_token_address
from sqlmodel.ext.asyncio.session import AsyncSession

from ..settings import get_settings
from .jupiter import JupiterService
from .token_info import TokenInfoService

settings = get_settings()
logger = logging.getLogger(__name__)


# ── Constants for Pump.fun integration ───────────────────────────────────────
PUMP_API_URL = "https://pumpportal.fun/api/trade-local"
NETWORK_FEE_BUFFER_LAMPORTS = 10_000
PUMP_PORTAL_FEE_BPS = 50  # 0.5% in basis points (50 / 10000)
SLIPPAGE_PERCENT = 99  # 25% slippage tolerance for volatile tokens


class StreamerTokenBurnService:
    """
    This service is responsible for performing a swap from SOL to a streamer's token
    and then burning the acquired tokens. This action is paid for by the platform's dev wallet.
    """

    def __init__(self, db_session: AsyncSession):
        self.rpc = Client(settings.SOLANA_RPC_URL)
        self.jupiter = JupiterService()
        self.token_info_service = TokenInfoService(db_session)
        self.dev_keypair = Keypair.from_base58_string(settings.DEV_PRIVATE_KEY)
        self.dev_pubkey = self.dev_keypair.pubkey()
        logger.info(f"StreamerTokenBurnService initialized with dev wallet: {self.dev_pubkey}")

    def _convert_jupiter_instruction(self, jupiter_ix: dict) -> Instruction:
        """Converts a Jupiter API instruction into a solders Instruction."""
        program_id = Pubkey.from_string(jupiter_ix["programId"])
        accounts = [
            AccountMeta(Pubkey.from_string(acc["pubkey"]), acc["isSigner"], acc["isWritable"])
            for acc in jupiter_ix["accounts"]
        ]
        data = base64.b64decode(jupiter_ix["data"])
        return Instruction(program_id, data, accounts)

    async def swap_and_burn_streamer_token(self, token_mint: str, sol_amount: int) -> tuple[bool, str | None]:
        """
        Checks if a token is migrated and routes to the appropriate swap and burn method.
        """
        try:
            is_migrated = await self.token_info_service.check_and_update_migration_status(token_mint)

            if is_migrated:
                logger.info(f"Token {token_mint} is migrated. Using Jupiter for swap and burn.")
                return await self._swap_with_jupiter_and_burn(token_mint, sol_amount)
            else:
                logger.info(f"Token {token_mint} is not migrated. Using PumpPortal for swap and burn.")
                return await self._swap_with_pumpportal_and_burn(token_mint, sol_amount)

        except Exception as e:
            logger.exception(f"Error in swap_and_burn_streamer_token dispatcher for mint {token_mint}")
            return False, str(e)

    async def _get_token_balance(self, token_mint: str) -> int:
        """Get the token balance for the dev wallet's ATA for a given mint."""
        try:
            token_mint_pk = Pubkey.from_string(token_mint)
            ata_address = get_associated_token_address(self.dev_pubkey, token_mint_pk)

            # This will raise an RPCException if the account doesn't exist
            balance_response = self.rpc.get_token_account_balance(ata_address, commitment="confirmed")
            return int(balance_response.value.amount)

        except RPCException as e:
            # A common "error" is that the account doesn't exist, which means a balance of 0.
            if "Account not found" in str(e) or "could not find account" in str(e):
                return 0
            logger.error(f"RPC error getting token balance for {token_mint}: {e}")
            raise  # Re-raise other unexpected RPC errors

        except Exception as e:
            logger.error(f"Unexpected error getting token balance for {token_mint}: {e}")
            raise

    async def _swap_with_pumpportal_and_burn(self, token_mint: str, sol_amount: int) -> tuple[bool, str | None]:
        """
        Swaps SOL for a non-migrated token via PumpPortal and then burns the acquired tokens.
        This involves two separate transactions.
        """
        # 1. Fee Calculation
        if sol_amount <= NETWORK_FEE_BUFFER_LAMPORTS:
            logger.warning(f"Aborting PumpPortal swap: SOL amount {sol_amount} is too low to cover network fees.")
            return False, "SOL amount too low to cover network fees"

        sol_after_network_fees = sol_amount - NETWORK_FEE_BUFFER_LAMPORTS
        pump_fee = (sol_after_network_fees * PUMP_PORTAL_FEE_BPS) // 10000
        purchase_amount_lamports = sol_after_network_fees - pump_fee

        if purchase_amount_lamports <= 0:
            logger.warning(f"Aborting PumpPortal swap: SOL amount {sol_amount} is too low after subtracting fees.")
            return False, "SOL amount too low after fees"

        logger.info(
            f"Attempting PumpPortal swap for {token_mint}. "
            f"Initial SOL: {sol_amount}, "
            f"Purchase Amount: {purchase_amount_lamports}"
        )

        # 2. Get pre-swap token balance
        try:
            pre_swap_balance = await self._get_token_balance(token_mint)
            logger.info(f"Pre-swap token balance for {token_mint}: {pre_swap_balance}")
        except Exception as e:
            return False, f"Failed to get pre-swap balance: {e}"

        # 3. Use PumpPortal API to perform the swap
        swap_tx_signature = None
        try:
            payload = {
                "publicKey": str(self.dev_pubkey),
                "action": "buy",
                "mint": token_mint,
                "amount": str(purchase_amount_lamports),
                "denominatedInSol": "true",
                "slippage": str(SLIPPAGE_PERCENT),
                "priorityFee": "0",  # We've already budgeted for network fees
                "pool": "pump",  # Be explicit since we know it's not migrated
            }

            async with httpx.AsyncClient() as client:
                response = await client.post(PUMP_API_URL, data=payload)

            if response.status_code != 200:
                err_msg = f"PumpPortal API failed ({response.status_code}): {response.text}"
                logger.error(err_msg)
                return False, err_msg

            # 1. Refresh the blockhash to prevent "Blockhash not found" errors.
            # The transaction from the API has a blockhash that is likely stale.
            tx_from_api = VersionedTransaction.from_bytes(response.content)
            blockhash_resp = self.rpc.get_latest_blockhash()
            fresh_blockhash = blockhash_resp.value.blockhash

            # 2. Rebuild the transaction message with the fresh blockhash.
            # We use `Message.new_with_compiled_instructions` because the API
            # gives us a message with already-compiled instructions.
            msg = tx_from_api.message
            refreshed_message = Message.new_with_compiled_instructions(
                num_required_signatures=msg.header.num_required_signatures,
                num_readonly_signed_accounts=msg.header.num_readonly_signed_accounts,
                num_readonly_unsigned_accounts=msg.header.num_readonly_unsigned_accounts,
                account_keys=msg.account_keys,
                instructions=msg.instructions,
                recent_blockhash=fresh_blockhash,
            )

            # 3. Create and sign the final transaction.
            refreshed_tx = VersionedTransaction(refreshed_message, [self.dev_keypair])

            send_tx_resp = self.rpc.send_transaction(refreshed_tx, opts=TxOpts(skip_preflight=False))
            swap_tx_signature = str(send_tx_resp.value)
            logger.info(f"Sent PumpPortal swap transaction with refreshed blockhash: {swap_tx_signature}")

            confirm_response = self.rpc.confirm_transaction(send_tx_resp.value, commitment="confirmed")
            if confirm_response.value[0].err:
                err_msg = f"PumpPortal swap tx failed to confirm: {confirm_response.value[0].err}"
                logger.error(err_msg)
                return False, swap_tx_signature

            logger.info(f"✅ Confirmed PumpPortal swap tx: {swap_tx_signature}")

        except Exception as e:
            logger.exception(f"Error during PumpPortal swap for {token_mint}")
            return False, swap_tx_signature or str(e)

        # 4. Get post-swap balance to determine how much to burn
        await asyncio.sleep(5)  # Wait for RPC to settle
        try:
            post_swap_balance = await self._get_token_balance(token_mint)
            logger.info(f"Post-swap token balance for {token_mint}: {post_swap_balance}")
        except Exception as e:
            return False, f"Failed to get post-swap balance for {token_mint}: {e}"

        acquired_token_amount = post_swap_balance - pre_swap_balance
        if acquired_token_amount <= 0:
            logger.warning(f"No tokens were acquired for {token_mint}. Nothing to burn.")
            return True, swap_tx_signature

        logger.info(f"Acquired {acquired_token_amount} of {token_mint}. Proceeding to burn.")

        # 5. Create and send the burn transaction
        burn_tx_signature = None
        try:
            token_mint_pk = Pubkey.from_string(token_mint)
            ata_address = get_associated_token_address(self.dev_pubkey, token_mint_pk)
            burn_ix = burn(
                BurnParams(
                    program_id=TOKEN_PROGRAM_ID,
                    account=ata_address,
                    mint=token_mint_pk,
                    owner=self.dev_pubkey,
                    amount=acquired_token_amount,
                )
            )

            blockhash_resp = self.rpc.get_latest_blockhash()
            message = MessageV0.try_compile(
                payer=self.dev_pubkey,
                instructions=[burn_ix],
                address_lookup_table_accounts=[],
                recent_blockhash=blockhash_resp.value.blockhash,
            )
            burn_tx = VersionedTransaction(message, [self.dev_keypair])

            send_burn_resp = self.rpc.send_transaction(burn_tx, opts=TxOpts(skip_preflight=False))
            burn_tx_signature = str(send_burn_resp.value)
            logger.info(f"Sent token burn transaction: {burn_tx_signature}")

            burn_confirm_resp = self.rpc.confirm_transaction(send_burn_resp.value, commitment="confirmed")
            if burn_confirm_resp.value[0].err:
                err_msg = f"Burn tx failed to confirm: {burn_confirm_resp.value[0].err}"
                logger.error(err_msg)
                return False, burn_tx_signature

            logger.info(f"✅ Confirmed token burn transaction: {burn_tx_signature}")
            return True, burn_tx_signature

        except Exception as e:
            logger.exception(f"Error during token burn for {token_mint}")
            return False, burn_tx_signature or str(e)

    async def _swap_with_jupiter_and_burn(self, token_mint: str, sol_amount: int) -> tuple[bool, str | None]:
        """
        Swaps a given amount of SOL for the streamer's token using Jupiter and burns it.
        This method is for tokens that have migrated to Raydium.
        """
        token_name = "streamer token"
        signature_str = None
        try:
            logger.info(f"🔥 Starting Jupiter {token_name} swap and burn with {sol_amount} lamports...")

            # 1. Get quote from Jupiter to determine expected output
            quote_response = await self.jupiter.get_sol_to_token_quote(token_mint, sol_amount)
            if not quote_response:
                logger.error(f"❌ Failed to get Jupiter quote for {token_name} ({token_mint})")
                return False, "Failed to get Jupiter quote"

            expected_output_amount = int(quote_response.get("outAmount", 0))
            if expected_output_amount <= 0:
                logger.warning(f"⚠️ Jupiter quote resulted in 0 tokens. Aborting burn for mint {token_mint}.")
                return True, "Skipped due to zero amount"

            # 2. Get swap instructions from Jupiter
            swap_instructions_data = await self.jupiter.get_swap_instructions(
                quote_response=quote_response,
                user_public_key=str(self.dev_pubkey),  # The platform wallet is the authority
            )
            if not swap_instructions_data:
                logger.error(f"❌ Failed to get Jupiter swap instructions for {token_name} ({token_mint})")
                return False, "Failed to get Jupiter swap instructions"

            # 3. Assemble all instructions for the transaction
            instructions = []
            for ix_data in swap_instructions_data.get("setupInstructions", []):
                instructions.append(self._convert_jupiter_instruction(ix_data))
            instructions.append(self._convert_jupiter_instruction(swap_instructions_data["swapInstruction"]))
            if swap_instructions_data.get("cleanupInstruction"):
                instructions.append(self._convert_jupiter_instruction(swap_instructions_data["cleanupInstruction"]))

            # 4. Create and add the burn instruction
            token_mint_pk = Pubkey.from_string(token_mint)
            ata_address = get_associated_token_address(self.dev_pubkey, token_mint_pk)
            ix_burn = burn(
                BurnParams(
                    program_id=TOKEN_PROGRAM_ID,
                    account=ata_address,
                    mint=token_mint_pk,
                    owner=self.dev_pubkey,
                    amount=expected_output_amount,
                )
            )
            instructions.append(ix_burn)

            # 5. Build and send the transaction
            blockhash_resp = self.rpc.get_latest_blockhash()
            message = MessageV0.try_compile(
                payer=self.dev_pubkey,
                instructions=instructions,
                address_lookup_table_accounts=[],
                recent_blockhash=blockhash_resp.value.blockhash,
            )
            transaction = VersionedTransaction(message, [self.dev_keypair])

            response = self.rpc.send_transaction(
                transaction, opts=TxOpts(skip_preflight=False, preflight_commitment="processed")
            )
            signature = response.value
            signature_str = str(signature)

            logger.info(f"💫 Sent {token_name} swap-and-burn transaction: {signature_str}")
            # Wait for confirmation and handle potential errors
            confirm_response = self.rpc.confirm_transaction(signature, commitment="confirmed")
            if confirm_response.value[0].err:
                logger.error(f"❌ Transaction {signature_str} failed to confirm: {confirm_response.value[0].err}")
                return False, signature_str

            logger.info(f"✅ Confirmed {token_name} swap-and-burn transaction: {signature_str}")
            return True, signature_str

        except Exception as e:
            logger.exception(f"Error swapping and burning {token_name} with Jupiter ({token_mint})")
            return False, signature_str if signature_str else str(e)

    async def close(self):
        await self.jupiter.close()
