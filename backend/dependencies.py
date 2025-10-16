"""
FastAPI dependencies for authentication and authorization.

Provides the `get_current_user` dependency for protected routes.
Tokens are stored in httpOnly cookies for security (immune to XSS).
"""

import logging

import httpx
from fastapi import Cookie, Depends, HTTPException, Request, status
from jose import JWTError
from sqlmodel.ext.asyncio.session import AsyncSession

from .db.session import get_async_session
from .models.user import User
from .repositories.user import UserRepository
from .utils.jwt import verify_token

logger = logging.getLogger(__name__)

# A shared client instance with a longer timeout that will be
# initialized and closed by the main application's lifespan events.
client: httpx.AsyncClient | None = None


async def get_http_client(request: Request) -> httpx.AsyncClient:
    return request.app.state.http_client


async def get_current_user(
    access_token: str | None = Cookie(None), session: AsyncSession = Depends(get_async_session)
) -> User:
    """
    FastAPI dependency to get the current authenticated user from a JWT token stored in an httpOnly cookie.

    This function:
    1. Extracts the JWT token from the access_token cookie
    2. Verifies the token signature and expiration
    3. Retrieves the user from the database by wallet address
    4. Returns the User object

    Usage:
        @router.get("/protected")
        async def protected_route(current_user: User = Depends(get_current_user)):
            return {"wallet_address": current_user.wallet_address}

    Args:
        access_token: JWT token from httpOnly cookie
        session: Database session

    Returns:
        User object from database

    Raises:
        HTTPException: If authentication fails (401) or user not found (404)
    """
    if not access_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated", headers={"WWW-Authenticate": "Bearer"}
        )

    try:
        # Verify the JWT token
        payload = verify_token(access_token, token_type="access")

        wallet_address = payload.get("sub")  # Subject claim contains wallet address

        if not wallet_address:
            logger.error("Token payload missing 'sub' claim")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token: missing user identifier",
                headers={"WWW-Authenticate": "Bearer"},
            )

        # Retrieve user from database
        user_repo = UserRepository(session)
        user = await user_repo.get_by_wallet(wallet_address)

        if not user:
            logger.warning(f"User not found for wallet: {wallet_address[:8]}...")
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        return user

    except JWTError as e:
        logger.warning(f"JWT verification failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    except HTTPException:
        # Re-raise HTTP exceptions
        raise

    except Exception as e:
        logger.error(f"Unexpected error during authentication: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication error",
        )
