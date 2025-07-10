import logging
from datetime import datetime

from sqlmodel import Session

from ..models.donation_link import DonationLink
from ..repositories.donation_link import DonationLinkRepository

logger = logging.getLogger(__name__)


class DonationLinkService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = DonationLinkRepository(db)

    def create_donation_link(
        self, link_name: str, streamer_wallet: str, streamer_token_mint: str, streamer_token_name: str
    ) -> DonationLink | None:
        """Create a new donation link if the link_name is not taken."""
        logger.info(f"Attempting to create donation link with link_name: {link_name}")

        # Check if link_name already exists
        if self.repo.link_name_exists(link_name):
            logger.warning(f"Failed to create donation link. Link name '{link_name}' already exists.")
            return None

        current_time = datetime.utcnow()
        donation_link = DonationLink(
            link_name=link_name,
            streamer_wallet=streamer_wallet,
            streamer_token_mint=streamer_token_mint,
            streamer_token_name=streamer_token_name,
            created_at=current_time,
            updated_at=current_time,
        )

        created_link = self.repo.create(donation_link)
        logger.info(f"Successfully created donation link with ID: {created_link.id}")
        return created_link

    def update_link_name(self, token_mint: str, new_link_name: str, current_streamer_wallet: str) -> DonationLink | str:
        """Update the link_name for a donation link, with ownership and availability checks."""
        logger.info(f"Attempting to update link_name for token {token_mint} to '{new_link_name}'")

        # 1. Find the existing link
        link_to_update = self.repo.get_by_token_mint(token_mint)
        if not link_to_update:
            return "not_found"

        # 2. Verify ownership
        if link_to_update.streamer_wallet != current_streamer_wallet:
            logger.warning(
                f"Auth error: Wallet {current_streamer_wallet} attempted to update link for token {token_mint}"
            )
            return "auth_error"

        # 3. If name is unchanged, do nothing
        if link_to_update.link_name == new_link_name:
            return link_to_update

        # 4. Check if the new link name is already taken
        if self.repo.link_name_exists(new_link_name):
            logger.warning(f"Failed to update link name. New name '{new_link_name}' is already taken.")
            return "name_taken"

        # 5. Perform the update
        link_to_update.link_name = new_link_name
        link_to_update.updated_at = datetime.utcnow()
        updated_link = self.repo.update(link_to_update)

        logger.info(f"Successfully updated link for token {token_mint}. New link_name: '{new_link_name}'")
        return updated_link

    def get_by_link_name(self, link_name: str) -> DonationLink | None:
        """Get a donation link by its link name."""
        return self.repo.get_by_link_name(link_name)

    def get_by_token_mint(self, token_mint: str) -> DonationLink | None:
        """Get a donation link by its token mint."""
        return self.repo.get_by_token_mint(token_mint)

    def get_by_streamer_wallet(self, streamer_wallet: str) -> list[DonationLink]:
        """Get all donation links for a given streamer wallet."""
        return self.repo.get_by_streamer_wallet(streamer_wallet)
