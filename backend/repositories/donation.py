from sqlmodel import Session, select

from ..models.donation import Donation


class DonationRepository:
    def __init__(self, session: Session):
        self.session = session

    def create(self, donation: Donation) -> Donation:
        """Create a new donation in the database."""
        self.session.add(donation)
        self.session.commit()
        self.session.refresh(donation)
        return donation

    def get_by_id(self, donation_id: str) -> Donation | None:
        """Get a donation by its UUID."""
        return self.session.get(Donation, donation_id)

    def get_by_state(self, state: str) -> list[Donation]:
        """Get all donations with a specific state."""
        statement = select(Donation).where(Donation.state == state)
        return list(self.session.exec(statement).all())

    def update(self, donation: Donation) -> Donation:
        """Update an existing donation."""
        self.session.add(donation)
        self.session.commit()
        self.session.refresh(donation)
        return donation
