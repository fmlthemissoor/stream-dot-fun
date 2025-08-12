import asyncio
import json
import logging

import redis.asyncio as redis
from solana.rpc.commitment import Confirmed
from solana.rpc.websocket_api import connect
from solders.signature import Signature
from sqlalchemy.orm import sessionmaker
from sqlmodel.ext.asyncio.session import AsyncSession

from backend.db.session import engine
from backend.models.donation import Donation, DonationState
from backend.repositories.donation import DonationRepository
from backend.services.audio import AudioService
from backend.services.streamer_token_burn import StreamerTokenBurnService
from backend.settings import get_settings

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

settings = get_settings()


class ChainWatcherService:
    def __init__(self, db_session: AsyncSession):
        self.ws_url = settings.SOLANA_RPC_URL.replace("http", "ws")
        self.db_session = db_session
        self.donation_repo = DonationRepository(db_session)
        self.burn_service = StreamerTokenBurnService(db_session)
        self.audio_service = AudioService()
        self.redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)

    async def poll_and_process_donations(self):
        """Periodically poll the database and process signed donations sequentially."""
        logger.info("Starting chain watcher poll (sequential processing)...")
        while True:
            try:
                # 1. Poll for all signed donations
                signed_donations = await self.donation_repo.get_by_state(DonationState.SIGNED.value)

                if signed_donations:
                    logger.info(f"Found {len(signed_donations)} signed donations to process.")

                    # 2. Process them one by one in a simple loop
                    for donation in signed_donations:
                        await self._process_signed_donation(donation)

                # 3. Wait before polling again
                await asyncio.sleep(1)

            except Exception as e:
                logger.error(f"Error in chain watcher polling loop: {e}", exc_info=True)
                await asyncio.sleep(30)  # Wait longer on error

    async def _process_signed_donation(self, donation: Donation):
        """Process a single signed donation: wait for confirmation, then trigger next steps."""
        logger.info(f"Processing signed donation {donation.id} with signature {donation.sig_in}")

        # This check provides robustness in case the worker is ever scaled horizontally
        if donation.state != DonationState.SIGNED:
            logger.warning(f"Donation {donation.id} is no longer in SIGNED state ({donation.state}). Skipping.")
            return

        # 1. Wait for the user's transaction to be confirmed
        if not donation.sig_in:
            logger.error(f"Donation {donation.id} is signed but has no signature. Skipping.")
            return

        confirmed = await self._wait_for_signature_confirmation(donation.sig_in)
        if not confirmed:
            logger.error(f"Transaction {donation.sig_in} for donation {donation.id} failed or timed out.")
            donation.state = DonationState.FAILED
            await self.donation_repo.update(donation)
            return

        logger.info(f"User transaction {donation.sig_in} for donation {donation.id} is confirmed.")
        donation.state = DonationState.CONFIRMED
        await self.donation_repo.update(donation)

        # Handle special streamer - they get 100%, so we skip the streamer token burn
        if donation.streamer_wallet in settings.SPECIAL_STREAMER_WALLETS:
            logger.info(
                f"Donation for special streamer {donation.streamer_wallet} detected. "
                "Skipping platform-paid streamer token burn."
            )
            donation.state = DonationState.SETTLED
            await self.donation_repo.update(donation)
            logger.info(f"Donation {donation.id} is SETTLED.")
            await self._notify_streamer(donation)
            return

        # 2. Trigger the platform-paid streamer token swap-and-burn
        # The donation has 10% of its value in the platform wallet for this
        if donation.lamports_in is None:
            logger.error(f"Confirmed donation {donation.id} has no lamports_in value. Cannot burn.")
            return
        burn_amount_lamports = int(donation.lamports_in * 0.1)

        success, burn_signature = await self.burn_service.swap_and_burn_streamer_token(
            donation.streamer_token_mint, burn_amount_lamports
        )

        # Store the burn signature regardless of outcome for debugging.
        donation.sig_out = burn_signature[:88] if burn_signature else None

        if not success:
            logger.error(f"Failed to burn streamer token for donation {donation.id}. Signature/Error: {burn_signature}")
            donation.state = DonationState.FAILED
            await self.donation_repo.update(donation)

        else:
            logger.info(f"Successfully submitted streamer token burn for donation {donation.id}. Tx: {burn_signature}")
            # 3. Mark donation as SETTLED and notify the streamer
            donation.state = DonationState.SETTLED
            await self.donation_repo.update(donation)
            logger.info(f"Donation {donation.id} is fully settled.")

        await self._notify_streamer(donation)

    async def _wait_for_signature_confirmation(self, signature: str) -> bool:
        """Wait for a transaction signature to be confirmed using WebSockets."""
        try:
            signature_obj = Signature.from_string(signature)
            async with connect(self.ws_url) as websocket:
                await websocket.signature_subscribe(signature_obj, Confirmed)
                # First message is subscription confirmation
                await asyncio.wait_for(websocket.recv(), timeout=60.0)
                # Second message is the result
                response = await asyncio.wait_for(websocket.recv(), timeout=120.0)

            # Check if the transaction was successful
            if response[0].result.value.err is None:
                logger.info(f"Signature {signature} confirmed successfully.")
                return True
            else:
                logger.error(f"Transaction failed for signature {signature}: {response[0].result.value.err}")
                return False

        except asyncio.TimeoutError:
            logger.warning(f"Timeout waiting for confirmation of signature {signature}.")
            return False

        except Exception as e:
            logger.error(f"Error in signature subscription for {signature}: {e}", exc_info=True)
            return False

    async def _notify_streamer(self, donation: Donation):
        """Send notification to the streamer's widget about the successful donation."""
        try:
            room_id = donation.streamer_token_mint
            channel = f"donations:{room_id}"
            audio_data = None
            if donation.message and donation.message.strip():
                try:
                    audio_data = self.audio_service.generate_audio_base64(donation.message)
                except Exception as e:
                    logger.error(f"Error generating audio for donation {donation.id}: {e}")

            notification_data = {
                "donor_pubkey": donation.donor_pubkey,
                "amount_lamports": donation.lamports_in,
                "message": donation.message,
                "audio": audio_data,
            }
            await self.redis_client.publish(channel, json.dumps(notification_data))
            logger.info(f"Sent notification to channel {channel} for donation {donation.id}")

        except Exception as e:
            logger.error(f"Error sending donation notification: {e}")

    async def close(self):
        await self.burn_service.close()
        self.audio_service.close()
        await self.redis_client.close()


async def main():
    """Main worker loop to run the ChainWatcherService."""
    logger.info("Initializing chain watcher worker...")
    watcher = None
    try:
        db_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)()
        watcher = ChainWatcherService(db_session)
        await watcher.poll_and_process_donations()

    except Exception as e:
        logger.critical(f"Chain watcher main loop crashed: {e}", exc_info=True)

    finally:
        if watcher:
            await watcher.close()
        logger.info("Chain watcher worker has shut down.")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Chain watcher worker stopped manually.")
