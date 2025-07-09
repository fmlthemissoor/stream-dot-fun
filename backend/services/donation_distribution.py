import asyncio
import base64
import json
import logging

import redis.asyncio as redis
from solana.rpc.api import Client
from solana.rpc.types import TxOpts
from solders.instruction import AccountMeta, Instruction
from solders.keypair import Keypair
from solders.message import MessageV0
from solders.pubkey import Pubkey
from solders.system_program import TransferParams, transfer
from solders.transaction import VersionedTransaction
from spl.token.constants import TOKEN_PROGRAM_ID
from spl.token.instructions import BurnParams, burn, get_associated_token_address

from ..models.donation import Donation, DonationState
from ..repositories.donation import DonationRepository
from ..settings import get_settings
from .audio import AudioService
from .jupiter import JupiterService

settings = get_settings()

logger = logging.getLogger(__name__)


class DonationDistributionService:
    def __init__(self, db_session):
        self.db_session = db_session
        self.donation_repo = DonationRepository(db_session)
        self.rpc = Client(settings.SOLANA_RPC_URL)
        self.jupiter = JupiterService()
        self.audio_service = AudioService()

        # Load dev wallet private key
        self.dev_keypair = Keypair.from_base58_string(settings.DEV_PRIVATE_KEY)
        self.dev_pubkey = self.dev_keypair.pubkey()

        # Setup Redis client for notifications
        self.redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)

        logger.info(f"DonationDistributionService initialized with dev wallet: {self.dev_pubkey}")

    async def _notify_streamer(self, donation: Donation):
        """
        Send notification to the streamer's room about the successful donation.

        Args:
            donation: The processed donation
        """
        try:
            # Use streamer_token_mint as room_id (this identifies the streamer)
            room_id = donation.streamer_token_mint
            channel = f"donations:{room_id}"

            # Generate audio if message exists
            audio_data = None
            if donation.message and donation.message.strip():
                try:
                    logger.info(f"Generating audio for donation message: '{donation.message}'")
                    audio_data = self.audio_service.generate_audio_base64(donation.message)
                    if audio_data:
                        logger.info(f"Audio generated successfully for donation {donation.id}")
                    else:
                        logger.warning(
                            f"Failed to generate audio for donation {donation.id} - continuing without audio"
                        )
                except Exception as e:
                    logger.error(f"Error generating audio for donation {donation.id}: {e}")
                    logger.info("Donation processing will continue without audio")
                    audio_data = None

            # Create notification payload
            notification_data = {
                "donor_pubkey": donation.donor_pubkey,
                "amount_lamports": donation.lamports_in,
                "message": donation.message,
            }

            # Add audio data if available
            if audio_data:
                notification_data["audio"] = audio_data

            # Publish to Redis channel
            await self.redis_client.publish(channel, json.dumps(notification_data))
            logger.info(f"Sent donation notification to channel {channel} for donation {donation.id}")

        except Exception as e:
            logger.error(f"Error sending donation notification: {e}")

    async def process_received_donation(self, donation: Donation) -> bool:
        """
        Process a received donation by splitting it:
        - 80% to streamer wallet (minus proportional fees)
        - 10% will be used to burn dev token (minus swap + burn fees)
        - 10% will be used to burn streamer token (minus swap + burn fees)

        Args:
            donation: The donation to process

        Returns:
            bool: True if successful, False otherwise
        """
        try:
            if donation.state != DonationState.RECEIVED:
                logger.warning(f"Donation {donation.id} is not in RECEIVED state: {donation.state}")
                return False

            if donation.lamports_in is None:
                logger.error(f"Donation {donation.id} has no lamports_in amount")
                return False

            logger.info(f"Processing donation {donation.id}: {donation.lamports_in} lamports")

            # Calculate amounts with NEW 80/10/10 split
            total_amount = donation.lamports_in

            # Calculate fees for each operation
            streamer_fee = 5000  # Single transfer transaction
            dev_burn_fee = 5000  # Combined swap + burn transaction
            streamer_burn_fee = 5000  # Combined swap + burn transaction
            total_fees = streamer_fee + dev_burn_fee + streamer_burn_fee  # 15000 total

            # Check if we have enough funds to cover all fees
            if total_amount < total_fees:
                logger.error(f"Donation too small to cover fees. Need {total_fees}, have {total_amount}")
                return False

            # Calculate amounts after deducting respective fees
            streamer_amount = int(total_amount * 0.8) - streamer_fee
            dev_token_burn_amount = int(total_amount * 0.1) - dev_burn_fee
            streamer_token_burn_amount = int(total_amount * 0.1) - streamer_burn_fee

            # Verify all amounts are positive
            if streamer_amount <= 0:
                logger.error(f"Streamer amount too small after fees: {streamer_amount}")
                return False

            if dev_token_burn_amount <= 0:
                logger.error(f"Dev token burn amount too small after fees: {dev_token_burn_amount}")
                return False

            if streamer_token_burn_amount <= 0:
                logger.error(f"Streamer token burn amount too small after fees: {streamer_token_burn_amount}")
                return False

            # Verify math: total distributed + fees should equal total_amount
            total_distributed = streamer_amount + dev_token_burn_amount + streamer_token_burn_amount + total_fees

            if total_distributed != total_amount:
                logger.error(f"Math error: distributed {total_distributed}, have {total_amount}")
                return False

            # Updated logging to show the 80/10/10 split with correct fees
            logger.info("Distribution calculation (80/10/10 split with proper fees):")
            logger.info(f"  Total: {total_amount} lamports")
            logger.info(f"  Streamer amount (80%): {streamer_amount} lamports")
            logger.info(f"  Dev token burn amount (10%): {dev_token_burn_amount} lamports")
            logger.info(f"  Streamer token burn amount (10%): {streamer_token_burn_amount} lamports")

            # Execute the 80/10/10 split with token burns
            logger.info("🔥 Executing donation split with token burns...")

            success = await self._execute_donation_split(
                donation, streamer_amount, dev_token_burn_amount, streamer_token_burn_amount
            )

            if success:
                # Update donation record
                donation.lamports_streamer = streamer_amount
                donation.lamports_fee_est = total_fees
                donation.state = DonationState.SETTLED

                self.donation_repo.update(donation)

                # Send notification to streamer
                asyncio.create_task(self._notify_streamer(donation))

                logger.info(f"Successfully processed donation {donation.id} with 80/10/10 split")
                return True
            else:
                logger.error(f"Failed to send payment to streamer for donation {donation.id}")
                return False

        except Exception as e:
            logger.error(f"Error processing donation {donation.id}: {e}")
            return False

    def _send_to_streamer(self, donation: Donation, amount_lamports: int, fee_lamports: int) -> bool:
        """
        Send lamports to the streamer wallet.

        Args:
            donation: The donation record
            amount_lamports: Amount to send to streamer
            fee_lamports: Expected fee (for logging)

        Returns:
            bool: True if successful, False otherwise
        """
        try:
            logger.info(f"Sending {amount_lamports} lamports to streamer: {donation.streamer_wallet}")

            streamer_pk = Pubkey.from_string(donation.streamer_wallet)

            # Create transfer instruction
            transfer_ix = transfer(
                TransferParams(
                    from_pubkey=self.dev_pubkey,
                    to_pubkey=streamer_pk,
                    lamports=amount_lamports,
                )
            )

            # Get recent blockhash
            blockhash_resp = self.rpc.get_latest_blockhash()
            recent_hash = blockhash_resp.value.blockhash

            # Create message
            message = MessageV0.try_compile(
                payer=self.dev_pubkey,
                instructions=[transfer_ix],
                address_lookup_table_accounts=[],
                recent_blockhash=recent_hash,
            )

            # Create and sign transaction
            transaction = VersionedTransaction(message, [self.dev_keypair])

            # Send transaction
            response = self.rpc.send_transaction(
                transaction, opts=TxOpts(skip_preflight=False, preflight_commitment="processed", max_retries=3)
            )

            signature = response.value  # Keep as Signature object
            signature_str = str(signature)  # Convert to string for logging/storage
            logger.info(f"Transaction sent with signature: {signature_str}")

            # Wait for confirmation - use the Signature object, not string
            confirm_response = self.rpc.confirm_transaction(signature, commitment="confirmed")

            if confirm_response.value[0].err is None:
                logger.info(f"Transaction confirmed: {signature_str}")

                # Store the outgoing signature as string
                donation.sig_out = signature_str

                return True
            else:
                logger.error(f"Transaction failed: {confirm_response.value[0].err}")
                return False

        except Exception as e:
            logger.error(f"Error sending to streamer: {e}")
            return False

    def get_received_donations(self) -> list[Donation]:
        """Get all donations that are in RECEIVED state and ready for processing."""
        return self.donation_repo.get_by_state(DonationState.RECEIVED.value)

    async def _execute_donation_split(
        self, donation: Donation, streamer_amount: int, dev_token_burn_amount: int, streamer_token_burn_amount: int
    ) -> bool:
        """
        Execute the 80/10/10 donation split:
        - 80% to streamer wallet
        - 10% to buy dev token
        - 10% to buy streamer token

        Args:
            donation: The donation to process
            streamer_amount: Amount to send to streamer (80%)
            dev_token_burn_amount: Amount to use for dev token purchase (10%)
            streamer_token_burn_amount: Amount to use for streamer token purchase (10%)

        Returns:
            bool: True if successful, False otherwise
        """
        try:
            # Step 1: Send 80% to streamer (existing logic)
            logger.info(f"💰 Sending 80% ({streamer_amount} lamports) to streamer...")
            streamer_success = self._send_to_streamer(donation, streamer_amount, 5000)

            if not streamer_success:
                logger.error("❌ Failed to send payment to streamer")
                return False

            logger.info("✅ Streamer payment successful")

            # Step 2: Buy dev token (10%)
            dev_buy_success = True
            if hasattr(settings, "DEV_TOKEN_MINT") and settings.DEV_TOKEN_MINT:
                logger.info(f"🔥 Buying dev token with {dev_token_burn_amount} lamports...")
                dev_buy_success = await self._buy_token(settings.DEV_TOKEN_MINT, dev_token_burn_amount, "dev token")

                if dev_buy_success:
                    logger.info("✅ Dev token purchase successful")
                else:
                    logger.warning("⚠️ Dev token purchase failed")
            else:
                logger.warning("⚠️ DEV_TOKEN_MINT not configured - skipping dev token purchase")

            # Step 3: Buy streamer token (10%)
            logger.info(f"🔥 Buying streamer token with {streamer_token_burn_amount} lamports...")
            streamer_buy_success = await self._buy_token(
                donation.streamer_token_mint, streamer_token_burn_amount, "streamer token"
            )

            if streamer_buy_success:
                logger.info("✅ Streamer token purchase successful")
            else:
                logger.warning("⚠️ Streamer token purchase failed")

            # Consider overall success if streamer payment succeeded
            # (token purchases are bonus features, streamer payment is essential)
            overall_success = streamer_success

            logger.info("📊 Donation split summary:")
            logger.info(f"   Streamer payment: {'✅' if streamer_success else '❌'}")
            logger.info(f"   Dev token purchase: {'✅' if dev_buy_success else '❌'}")
            logger.info(f"   Streamer token purchase: {'✅' if streamer_buy_success else '❌'}")

            return overall_success

        except Exception as e:
            logger.error(f"Error in donation split execution: {e}")
            return False

    async def _buy_token(self, token_mint: str, sol_amount: int, token_name: str) -> bool:
        """
        Buy tokens with SOL using Jupiter swap, then burn all acquired tokens in a single transaction.

        Args:
            token_mint: Token mint address
            sol_amount: Amount of SOL to use for buying tokens
            token_name: Human-readable token name for logging

        Returns:
            bool: True if successful, False otherwise
        """
        try:
            logger.info(f"🔥 Starting {token_name} token purchase and burn...")

            # First get Jupiter quote to know expected output amount
            quote_response = await self.jupiter.get_sol_to_token_quote(token_mint, sol_amount)
            if not quote_response:
                logger.error(f"❌ Failed to get Jupiter quote for {token_name}")
                return False

            expected_output_amount = int(quote_response.get("outAmount", 0))
            logger.info(f"📊 Expected {token_name} output amount: {expected_output_amount}")

            # Get Jupiter swap instructions
            instructions_data = await self.jupiter.get_swap_instructions(
                quote_response=quote_response,
                user_public_key=str(self.dev_pubkey),
                destination_token_account=None,  # Let Jupiter handle ATA creation
            )

            if not instructions_data:
                logger.error(f"❌ Failed to get Jupiter instructions for {token_name}")
                return False

            # Execute combined swap and burn transaction
            transaction_success = await self._execute_swap_and_burn_transaction(
                instructions_data, token_mint, token_name, expected_output_amount
            )

            if transaction_success:
                logger.info(f"✅ Successfully bought and burned {token_name} tokens in single transaction!")
                return True
            else:
                logger.error(f"❌ {token_name} swap and burn transaction failed")
                return False

        except Exception as e:
            logger.error(f"Error buying and burning {token_name} tokens: {e}")
            return False

    async def _execute_swap_and_burn_transaction(
        self, instructions_data: dict, token_mint: str, token_name: str, expected_output_amount: int
    ) -> bool:
        """
        Execute a combined Jupiter swap and token burn transaction.

        Args:
            instructions_data: Instructions data from Jupiter API
            token_mint: Token mint address
            token_name: Human-readable token name for logging
            expected_output_amount: Expected token output amount from Jupiter quote

        Returns:
            bool: True if successful, False otherwise
        """
        try:
            logger.info(f"🚀 Executing combined {token_name} swap and burn transaction...")

            # Get all Jupiter instructions
            jupiter_instructions = []

            # 1. Add compute budget instructions (if any)
            if "computeBudgetInstructions" in instructions_data:
                for compute_ix in instructions_data["computeBudgetInstructions"]:
                    jupiter_instructions.append(self._convert_jupiter_instruction(compute_ix))

            # 2. Add setup instructions
            if "setupInstructions" in instructions_data:
                for setup_ix in instructions_data["setupInstructions"]:
                    jupiter_instructions.append(self._convert_jupiter_instruction(setup_ix))

            # 3. Add the main swap instruction
            swap_instruction = self._convert_jupiter_instruction(instructions_data["swapInstruction"])
            jupiter_instructions.append(swap_instruction)

            # 4. Add cleanup instruction (if any)
            if "cleanupInstruction" in instructions_data and instructions_data["cleanupInstruction"]:
                cleanup_ix = self._convert_jupiter_instruction(instructions_data["cleanupInstruction"])
                jupiter_instructions.append(cleanup_ix)

            # 5. Create and add burn instruction using expected output amount
            burn_instruction_dict = await self._create_burn_instruction_with_amount(
                token_mint, token_name, expected_output_amount
            )
            if not burn_instruction_dict:
                logger.error(f"❌ Failed to create burn instruction for {token_name}")
                return False

            jupiter_instructions.append(burn_instruction_dict)

            # Execute the combined transaction
            success = await self._execute_combined_transaction(jupiter_instructions, token_name)

            return success

        except Exception as e:
            logger.error(f"Error executing combined swap and burn for {token_name}: {e}")
            return False

    async def _create_burn_instruction_with_amount(
        self, token_mint: str, token_name: str, burn_amount: int
    ) -> dict | None:
        """
        Create a burn instruction with a specific amount.

        Args:
            token_mint: Token mint address
            token_name: Human-readable token name for logging
            burn_amount: Exact amount of tokens to burn

        Returns:
            dict: Burn instruction data or None if failed
        """
        try:
            # Get the ATA address for this token mint and dev wallet
            token_mint_pubkey = Pubkey.from_string(token_mint)
            ata_address = get_associated_token_address(self.dev_pubkey, token_mint_pubkey)

            logger.info(f"🔥 Creating burn instruction for {burn_amount} {token_name} tokens at ATA: {ata_address}")

            # Create burn instruction with the specific amount
            burn_instruction = burn(
                BurnParams(
                    program_id=TOKEN_PROGRAM_ID,
                    account=ata_address,
                    mint=token_mint_pubkey,
                    owner=self.dev_pubkey,
                    amount=burn_amount,
                    signers=[],
                )
            )

            # Convert to our instruction format
            burn_instruction_dict = {
                "program_id": str(burn_instruction.program_id),
                "accounts": [
                    {
                        "pubkey": str(account.pubkey),
                        "isSigner": account.is_signer,
                        "isWritable": account.is_writable,
                    }
                    for account in burn_instruction.accounts
                ],
                "data": base64.b64encode(burn_instruction.data).decode(),
            }

            return burn_instruction_dict

        except Exception as e:
            logger.error(f"Error creating burn instruction for {token_name}: {e}")
            return None

    async def _execute_combined_transaction(self, instructions: list, token_name: str) -> bool:
        """
        Execute a combined transaction with Jupiter swap and token burn instructions.

        Args:
            instructions: List of instruction dictionaries (Jupiter + burn)
            token_name: Human-readable token name for logging

        Returns:
            bool: True if successful, False otherwise
        """
        try:
            # Convert all instructions to Solana format
            solana_instructions = []

            for i, instruction_data in enumerate(instructions):
                try:
                    # Extract instruction components
                    program_id = Pubkey.from_string(instruction_data["program_id"])
                    instruction_bytes = base64.b64decode(instruction_data["data"])

                    # Convert account metas
                    account_metas = []
                    for account in instruction_data["accounts"]:
                        pubkey = Pubkey.from_string(account["pubkey"])
                        is_signer = account.get("isSigner", False)
                        is_writable = account.get("isWritable", False)
                        account_metas.append(AccountMeta(pubkey, is_signer, is_writable))

                    # Create Solana instruction
                    solana_instruction = Instruction(program_id, instruction_bytes, account_metas)
                    solana_instructions.append(solana_instruction)

                except Exception as ix_error:
                    logger.error(f"Failed to build instruction {i}: {ix_error}")
                    return False

            # Get fresh blockhash and build transaction
            blockhash_resp = self.rpc.get_latest_blockhash()
            recent_hash = blockhash_resp.value.blockhash

            # Create message
            message = MessageV0.try_compile(
                payer=self.dev_pubkey,
                instructions=solana_instructions,
                address_lookup_table_accounts=[],
                recent_blockhash=recent_hash,
            )

            # Create and sign transaction
            transaction = VersionedTransaction(message, [self.dev_keypair])

            # Send transaction
            response = self.rpc.send_transaction(
                transaction, opts=TxOpts(skip_preflight=False, preflight_commitment="processed", max_retries=3)
            )

            signature = response.value
            signature_str = str(signature)
            logger.info(f"💫 Combined {token_name} swap and burn transaction sent: {signature_str}")

            # Confirm transaction
            max_retries = 10
            retry_count = 0

            while retry_count < max_retries:
                try:
                    confirm_response = self.rpc.confirm_transaction(signature, commitment="confirmed")

                    if confirm_response.value[0].err is None:
                        logger.info(f"✅ Combined {token_name} swap and burn transaction confirmed!")
                        return True
                    else:
                        logger.error(f"❌ Combined {token_name} transaction failed: {confirm_response.value[0].err}")
                        return False

                except Exception as confirm_error:
                    retry_count += 1
                    if retry_count < max_retries:
                        logger.warning(f"⚠️ {token_name} confirmation attempt {retry_count} failed, retrying...")
                        await asyncio.sleep(2)
                    else:
                        logger.error(
                            f"❌ {token_name} confirmation failed after {max_retries} attempts: {confirm_error}"
                        )
                        return False

            return False

        except Exception as e:
            logger.error(f"Error executing combined {token_name} transaction: {e}")
            return False

    def _convert_jupiter_instruction(self, jupiter_ix: dict) -> dict:
        """
        Convert a Jupiter instruction format to our internal format.

        Args:
            jupiter_ix: Instruction from Jupiter API

        Returns:
            dict: Instruction data for transaction building
        """
        return {"program_id": jupiter_ix["programId"], "accounts": jupiter_ix["accounts"], "data": jupiter_ix["data"]}

    async def close(self):
        """Clean up resources."""
        await self.jupiter.close()
        self.audio_service.close()
