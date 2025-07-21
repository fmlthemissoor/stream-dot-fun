from datetime import datetime, timezone

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.donation import Donation


class DonationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, donation: Donation) -> Donation:
        """Create a new donation in the database."""
        self.session.add(donation)
        await self.session.commit()
        await self.session.refresh(donation)

        return donation

    async def get_by_id(self, donation_id: str) -> Donation | None:
        """Get a donation by its UUID."""
        return await self.session.get(Donation, donation_id)

    async def get_by_state(self, state: str) -> list[Donation]:
        """Get all donations with a specific state."""
        statement = select(Donation).where(Donation.state == state)
        result = await self.session.execute(statement)
        return result.scalars().all()

    async def update(self, donation: Donation) -> Donation:
        """Update an existing donation."""
        donation.updated_at = datetime.now(timezone.utc)
        self.session.add(donation)
        await self.session.commit()
        await self.session.refresh(donation)

        return donation
