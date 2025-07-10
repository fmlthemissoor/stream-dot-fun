from sqlmodel import Session, select

from ..models.donation_link import DonationLink


class DonationLinkRepository:
    def __init__(self, session: Session):
        self.session = session

    def create(self, donation_link: DonationLink) -> DonationLink:
        """Create a new donation link in the database."""
        self.session.add(donation_link)
        self.session.commit()
        self.session.refresh(donation_link)

        return donation_link

    def get_by_link_name(self, link_name: str) -> DonationLink | None:
        """Get a donation link by its unique link name."""
        statement = select(DonationLink).where(DonationLink.link_name == link_name)
        return self.session.exec(statement).first()

    def get_by_token_mint(self, streamer_token_mint: str) -> DonationLink | None:
        """Get a donation link by its unique token mint."""
        statement = select(DonationLink).where(DonationLink.streamer_token_mint == streamer_token_mint)
        return self.session.exec(statement).first()

    def get_by_streamer_wallet(self, streamer_wallet: str) -> list[DonationLink]:
        """Get all donation links for a given streamer wallet."""
        statement = select(DonationLink).where(DonationLink.streamer_wallet == streamer_wallet)
        return list(self.session.exec(statement).all())

    def update(self, donation_link: DonationLink) -> DonationLink:
        """Update an existing donation link."""
        self.session.add(donation_link)
        self.session.commit()
        self.session.refresh(donation_link)

        return donation_link

    def link_name_exists(self, link_name: str) -> bool:
        """Check if a donation link with the given link name already exists."""
        statement = select(DonationLink.id).where(DonationLink.link_name == link_name)
        return self.session.exec(statement).first() is not None
