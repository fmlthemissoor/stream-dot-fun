from datetime import datetime, timezone

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.user import User


class UserRepository:
    """Repository for User database operations."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_wallet(self, wallet_address: str) -> User | None:
        """Get a user by their wallet address (primary key)."""
        statement = select(User).where(User.wallet_address == wallet_address)
        result = await self.session.exec(statement)
        return result.first()

    async def create(self, user: User) -> User:
        """Create a new user in the database."""
        self.session.add(user)
        await self.session.commit()
        await self.session.refresh(user)
        return user

    async def update(self, user: User) -> User:
        """Update an existing user."""
        user.updated_at = datetime.now(timezone.utc)
        self.session.add(user)
        await self.session.commit()
        await self.session.refresh(user)
        return user

    async def get_or_create_by_wallet(self, wallet_address: str) -> User:
        """
        Get a user by wallet address, or create a new one if not found.
        
        Args:
            wallet_address: Solana wallet public key (base58)
            
        Returns:
            User object (existing or newly created)
        """
        user = await self.get_by_wallet(wallet_address)

        if user is None:
            # Create new wallet-authenticated user
            user = User(wallet_address=wallet_address)
            user = await self.create(user)
        
        return user
