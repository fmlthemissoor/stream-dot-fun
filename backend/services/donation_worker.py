import asyncio
import logging
from typing import TYPE_CHECKING

from ..models.donation import DonationState
from ..settings import get_settings
from .donation_distribution import DonationDistributionService

if TYPE_CHECKING:
    from sqlmodel import Session

settings = get_settings()
logger = logging.getLogger(__name__)


class DonationWorkerService:
    def __init__(self, db_session: "Session"):
        self.db_session = db_session
        self.distribution_service = DonationDistributionService(db_session)
        self.running = False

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

    async def _process_pending_donations(self):
        """Process all donations that are in RECEIVED state."""
        try:
            # Get all received donations
            received_donations = self.distribution_service.get_received_donations()

            if not received_donations:
                logger.debug("No donations to process")
                return

            logger.info(f"Found {len(received_donations)} donations to process")

            for donation in received_donations:
                try:
                    logger.info(f"Processing donation {donation.id} with token burns")
                    # Use the async version now
                    success = await self.distribution_service.process_received_donation(donation)

                    if success:
                        logger.info(f"✅ Successfully processed donation {donation.id} with token burns")
                    else:
                        logger.error(f"❌ Failed to process donation {donation.id}")

                except Exception as e:
                    logger.error(f"Error processing individual donation {donation.id}: {e}")

        except Exception as e:
            logger.error(f"Error getting received donations: {e}")
