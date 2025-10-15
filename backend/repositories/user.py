from datetime import datetime, timezone

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.user import User


class UserRepository:
    """Repository for User database operations."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_id(self, user_id: str) -> User | None:
        """Get a user by their UUID."""
        statement = select(User).where(User.id == user_id)
        result = await self.session.exec(statement)
        return result.first()

    async def get_by_auth0_id(self, auth0_id: str) -> User | None:
        """Get a user by their Auth0 ID."""
        statement = select(User).where(User.auth0_id == auth0_id)
        result = await self.session.exec(statement)
        return result.first()

    async def get_by_email(self, email: str) -> User | None:
        """Get a user by their email address."""
        statement = select(User).where(User.email == email)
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

    async def get_or_create_by_auth0_id(self, auth0_id: str, email: str | None = None) -> User:
        """
        Get a user by Auth0 ID, or create if doesn't exist.

        This is the primary method used during authentication.
        If the user doesn't exist, they're automatically created.

        Args:
            auth0_id: The Auth0 user identifier (from token's 'sub' claim)
            email: User's email (from token's 'email' claim, if available)

        Returns:
            User object (existing or newly created)
        """
        # Try to find existing user
        user = await self.get_by_auth0_id(auth0_id)

        if user:
            # Update email if it changed in Auth0
            if email and user.email != email:
                user.email = email
                await self.update(user)

            return user

        # Create new user
        user = User(auth0_id=auth0_id, email=email)
        return await self.create(user)
