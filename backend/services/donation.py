import logging

from fastapi import Depends, HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession

from ..db.session import get_async_session
from ..models.donation import Donation, DonationState
from ..repositories.donation import DonationRepository
from ..settings import get_settings
from .solana import SolanaService

settings = get_settings()
logger = logging.getLogger(__name__)


class DonationService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = DonationRepository(db)
        self.solana_service = SolanaService()

    async def create_donation(
        self,
        donor_pubkey: str,
        streamer_wallet: str,
        streamer_token_mint: str,
        amount_lamports: int,
        message: str | None = None,
    ) -> Donation:
        """Create a new donation record."""
        logger.info(f"Creating donation: {amount_lamports} lamports from {donor_pubkey}")

        # Create donation with initial state
        donation = Donation(
            donor_pubkey=donor_pubkey,
            streamer_wallet=streamer_wallet,
            streamer_token_mint=streamer_token_mint,
            lamports_in=amount_lamports,
            message=message,
            state=DonationState.PENDING,
        )

        # Save to database
        created_donation = await self.repo.create(donation)
        logger.info(f"Created donation with ID: {created_donation.id}")

        return created_donation

    async def get_donation(self, donation_id: str) -> Donation | None:
        """Get a donation by its ID."""
        return await self.repo.get_by_id(donation_id)

    async def get_donations_by_state(self, state: DonationState) -> list[Donation]:
        """Get all donations with a specific state."""
        return await self.repo.get_by_state(state.value)

    async def create_donation_transaction(self, donation: Donation) -> dict:
        """Create a Solana transaction for the donation."""
        try:
            # Create memo with donation ID for tracking
            memo = f"donation:{donation.id}"

            # Create transaction using Solana service
            if donation.lamports_in is None:
                raise ValueError("Donation amount is required")

            transaction_data = await self.solana_service.create_donation_transaction(
                donor_pubkey=donation.donor_pubkey,
                streamer_wallet=donation.streamer_wallet,
                amount_lamports=donation.lamports_in,
                memo=memo,
            )

            # Include donation ID in the response
            transaction_data["donation_id"] = str(donation.id)

            logger.info(f"Transaction created for donation {donation.id}")
            return transaction_data

        except Exception as e:
            logger.error(f"Error creating transaction for donation {donation.id}: {e}")
            raise

    async def cancel_donation(self, donation_id: str) -> Donation | None:
        """Update a donation state to CANCELLED."""
        try:
            donation = await self.repo.get_by_id(donation_id)
            if not donation:
                logger.error(f"Donation {donation_id} not found for cancellation")
                raise HTTPException(status_code=404, detail="Donation not found")

            # Only pending donations can be cancelled.
            if donation.state != DonationState.PENDING:
                logger.warning(
                    f"Attempted to cancel donation {donation_id} which is already in state '{donation.state}'."
                )
                return donation

            donation.state = DonationState.CANCELLED
            updated_donation = await self.repo.update(donation)
            logger.info(f"Updated donation {donation_id} state to CANCELLED")

            return updated_donation

        except Exception as e:
            logger.error(f"Error cancelling donation {donation_id}: {e}")
            raise

    async def update_donation_with_signature(self, donation_id: str, signature: str) -> Donation | None:
        """Update a donation with the transaction signature after user signs it."""
        try:
            # Get the donation
            donation = await self.repo.get_by_id(donation_id)
            if not donation:
                logger.error(f"Donation {donation_id} not found")
                raise HTTPException(status_code=404, detail="Donation not found")

            # Update the donation with signature and change state to SIGNED
            donation.sig_in = signature
            donation.state = DonationState.SIGNED

            # Save to database
            updated_donation = await self.repo.update(donation)
            logger.info(f"Updated donation {donation_id} with signature and state SIGNED")

            return updated_donation

        except Exception as e:
            logger.error(f"Error updating donation signature for {donation_id}: {e}")
            raise


def get_donation_service(db: AsyncSession = Depends(get_async_session)) -> DonationService:
    return DonationService(db)
