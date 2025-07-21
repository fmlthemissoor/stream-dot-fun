from datetime import datetime, timezone

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.token_info import TokenInfo


class TokenInfoRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, token_info: TokenInfo) -> TokenInfo:
        """Create a new token info entry in the database."""
        self.session.add(token_info)
        await self.session.commit()
        await self.session.refresh(token_info)

        return token_info

    async def get_by_link_name(self, link_name: str) -> TokenInfo | None:
        """Get token info by its unique link name."""
        statement = select(TokenInfo).where(TokenInfo.link_name == link_name)
        result = await self.session.exec(statement)
        return result.first()

    async def get_by_token_mint(self, streamer_token_mint: str) -> TokenInfo | None:
        """Get a donation link by its unique token mint."""
        statement = select(TokenInfo).where(TokenInfo.streamer_token_mint == streamer_token_mint)
        result = await self.session.exec(statement)
        return result.first()

    async def get_by_streamer_wallet(self, streamer_wallet: str) -> list[TokenInfo]:
        """Get all token info entries for a given streamer wallet."""
        statement = select(TokenInfo).where(TokenInfo.streamer_wallet == streamer_wallet)
        result = await self.session.exec(statement)
        return list(result.all())

    async def update(self, token_info: TokenInfo) -> TokenInfo:
        """Update an existing token info entry."""
        token_info.updated_at = datetime.now(timezone.utc)
        self.session.add(token_info)
        await self.session.commit()
        await self.session.refresh(token_info)

        return token_info

    async def link_name_exists(self, link_name: str) -> bool:
        """Check if a token info entry with the given link name already exists."""
        statement = select(TokenInfo.id).where(TokenInfo.link_name == link_name)
        result = await self.session.exec(statement)
        return result.first() is not None
