import asyncio
import json
import logging
from collections import defaultdict

import redis.asyncio as redis
from sqlmodel import Session

from ..models.donation import Donation, DonationState
from ..repositories.donation import DonationRepository
from ..settings import get_settings
from .audio import AudioService
from .donation_distribution import DonationDistributionService

settings = get_settings()
logger = logging.getLogger(__name__)


class DonationWorkerService:
    def __init__(self, db_session: "Session"):
        self.db_session = db_session
        self.distribution_service = DonationDistributionService()
        self.running = False
        self.donation_repo = DonationRepository(db_session)
        self.redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)
        self.audio_service = AudioService()

    async def start_worker(self):
        """Start the donation processing worker loop."""
        logger.info("🔄 Starting donation worker...")
        self.running = True

        while self.running:
            try:
                await self._process_pending_donations()

                # Wait before next poll (configurable)
                await asyncio.sleep(5)  # Check every 5 seconds

            except Exception as e:
                logger.error(f"Error in donation worker loop: {e}")
                await asyncio.sleep(30)  # Wait longer on error

    async def stop_worker(self):
        """Stop the donation processing worker."""
        logger.info("🛑 Stopping donation worker...")
        self.running = False

        # Clean up resources
        await self.distribution_service.close()
        self.audio_service.close()

    def _bundle_donations(self, donations: list[Donation]) -> dict[tuple[str, str], list[Donation]]:
        """Groups donations by streamer wallet and token mint."""
        bundles: dict[tuple[str, str], list[Donation]] = defaultdict(list)

        for donation in donations:
            bundle_key: tuple[str, str] = (donation.streamer_wallet, donation.streamer_token_mint)
            bundles[bundle_key].append(donation)

        return bundles

    async def _process_pending_donations(self):
        """Process all donations that are in RECEIVED state."""
        try:
            # Get all received donations
            received_donations = await self.get_received_donations()

            if not received_donations:
                logger.debug("No donations to process")
                return

            logger.info(f"Found {len(received_donations)} donations to process, bundling them...")

            bundles = self._bundle_donations(received_donations)
            logger.info(f"Bundled {len(received_donations)} donations into {len(bundles)} bundles.")

            for bundle_key, donations_in_bundle in bundles.items():
                total_lamports = sum(donation.lamports_in or 0 for donation in donations_in_bundle)
                streamer_wallet, streamer_token_mint = bundle_key

                if total_lamports == 0:
                    logger.warning(f"Skipping bundle for {streamer_wallet} with 0 total lamports.")
                    continue

                try:
                    logger.info(f"Processing donations with ids: {[donation.id for donation in donations_in_bundle]}")

                    logger.info(
                        (
                            f"Processing bundle for streamer {streamer_wallet} with {len(donations_in_bundle)} "
                            f"donations and total lamports {total_lamports}"
                        )
                    )
                    result = await self.distribution_service.process_received_donation(
                        donations_in_bundle, total_lamports, streamer_wallet, streamer_token_mint
                    )

                    if result:
                        total_lamports_streamer = result["lamports_streamer"]
                        total_lamports_fee_est = result["lamports_fee_est"]

                        for donation in donations_in_bundle:
                            if donation.lamports_in is None:
                                continue

                            proportion = donation.lamports_in / total_lamports
                            donation.lamports_streamer = int(total_lamports_streamer * proportion)
                            donation.lamports_fee_est = int(total_lamports_fee_est * proportion)
                            donation.state = DonationState.SETTLED
                            await self.donation_repo.update(donation)

                            asyncio.create_task(self._notify_streamer(donation))

                        logger.info(
                            (
                                f"✅ Successfully processed bundle for streamer {streamer_wallet} "
                                f"(donations ids: {[donation.id for donation in donations_in_bundle]})"
                            )
                        )
                    else:
                        logger.error(
                            (
                                f"❌ Failed to process bundle for streamer {streamer_wallet} "
                                f"(donation ids: {[donation.id for donation in donations_in_bundle]})"
                            )
                        )

                except Exception as e:
                    logger.error(
                        (
                            f"Error processing bundle for streamer {streamer_wallet} "
                            f"(donation ids: {[donation.id for donation in donations_in_bundle]}): {e}"
                        )
                    )

        except Exception as e:
            logger.error(f"Error getting received donations: {e}")

    async def get_received_donations(self) -> list[Donation]:
        """Get all donations that are in RECEIVED state and ready for processing."""
        return await self.donation_repo.get_by_state(DonationState.RECEIVED.value)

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
