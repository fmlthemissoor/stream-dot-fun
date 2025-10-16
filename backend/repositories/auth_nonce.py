import secrets
from datetime import datetime, timedelta, timezone

from sqlmodel import delete, select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.auth_nonce import AuthNonce


class AuthNonceRepository:
    """Repository for AuthNonce database operations."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    @staticmethod
    def generate_nonce() -> str:
        """
        Generate a cryptographically secure random nonce.

        Uses secrets.token_urlsafe() which provides 256 bits of entropy.
        """
        return secrets.token_urlsafe(32)

    async def create(self, wallet_address: str, expiration_minutes: int = 5) -> AuthNonce:
        """
        Create a new nonce for a wallet address.

        Args:
            wallet_address: Solana wallet public key (base58)
            expiration_minutes: How long the nonce is valid (default: 5 minutes)

        Returns:
            The created AuthNonce
        """
        now = datetime.now(timezone.utc)
        nonce = AuthNonce(
            wallet_address=wallet_address,
            nonce=self.generate_nonce(),
            created_at=now,
            expires_at=now + timedelta(minutes=expiration_minutes),
            used=False,
        )
        self.session.add(nonce)
        await self.session.commit()
        await self.session.refresh(nonce)
        return nonce

    async def get_by_nonce(self, nonce: str) -> AuthNonce | None:
        """Get a nonce by its value."""
        statement = select(AuthNonce).where(AuthNonce.nonce == nonce)
        result = await self.session.exec(statement)
        return result.first()

    async def get_by_wallet_and_nonce(self, wallet_address: str, nonce: str) -> AuthNonce | None:
        """Get a nonce by wallet address and nonce value."""
        statement = select(AuthNonce).where(AuthNonce.wallet_address == wallet_address, AuthNonce.nonce == nonce)
        result = await self.session.exec(statement)
        return result.first()

    async def mark_as_used(self, nonce_obj: AuthNonce) -> AuthNonce:
        """
        Mark a nonce as used to prevent replay attacks.

        This should be called in the same transaction as user verification.
        """
        nonce_obj.used = True
        self.session.add(nonce_obj)
        await self.session.commit()
        await self.session.refresh(nonce_obj)
        return nonce_obj

    # TODO: Add this to a cron job
    async def cleanup_expired(self, older_than_minutes: int = 10) -> int:
        """
        Delete nonces that expired more than X minutes ago.

        This prevents database bloat. Should be called periodically
        (e.g., via cron job or startup task).

        Args:
            older_than_minutes: Delete nonces expired before this many minutes ago

        Returns:
            Number of deleted nonces
        """
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=older_than_minutes)
        statement = delete(AuthNonce).where(AuthNonce.expires_at < cutoff)
        result = await self.session.exec(statement)
        await self.session.commit()
        return result.rowcount  # type: ignore
