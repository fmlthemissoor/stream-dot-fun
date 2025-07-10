from datetime import datetime
from uuid import UUID, uuid4

from sqlmodel import Field, SQLModel


class DonationLink(SQLModel, table=True):
    __tablename__ = "donation_links"

    id: UUID = Field(default_factory=uuid4, primary_key=True)

    # The user-defined, unique name for the donation link URL e.g., "my-cool-token" in /donate-me/my-cool-token
    link_name: str = Field(max_length=50, unique=True, index=True)

    # Configuration for the donation
    streamer_wallet: str = Field(max_length=44, index=True)
    streamer_token_mint: str = Field(max_length=44, index=True, unique=True)
    streamer_token_name: str = Field(max_length=50)

    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    updated_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)

    def __repr__(self) -> str:
        return f"<DonationLink {self.id} - {self.link_name}>"
