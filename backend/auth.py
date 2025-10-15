"""
Auth0 authentication middleware for FastAPI.

This module provides JWT token validation and user authentication
using Auth0's RS256 signing algorithm.
"""

import logging
from typing import Any

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from jose.exceptions import ExpiredSignatureError, JWTClaimsError
from sqlmodel.ext.asyncio.session import AsyncSession

from .db.session import get_async_session
from .models.user import User
from .repositories.user import UserRepository
from .settings import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# Security scheme for extracting Bearer tokens from Authorization header
security = HTTPBearer()

# Cache for Auth0's public keys (JWKS)
_jwks_cache: dict[str, Any] | None = None


async def get_jwks() -> dict[str, Any]:
    """
    Fetch Auth0's JSON Web Key Set (JWKS) for token verification.

    This contains the public keys used to verify JWT signatures.
    Results are cached to avoid repeated network calls.
    """
    global _jwks_cache

    if _jwks_cache is not None:
        return _jwks_cache

    jwks_url = f"https://{settings.AUTH0_DOMAIN}/.well-known/jwks.json"

    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(jwks_url, timeout=10.0)
            response.raise_for_status()
            jwks_data = response.json()
            _jwks_cache = jwks_data
            logger.info("Successfully fetched and cached Auth0 JWKS")
            return jwks_data
    except Exception as e:
        logger.error(f"Failed to fetch JWKS from Auth0: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to verify authentication. Please try again later.",
        )


def verify_token(token: str) -> dict[str, Any]:
    """
    Verify and decode a JWT token from Auth0.

    Args:
        token: The JWT token string to verify

    Returns:
        Decoded token payload containing user information

    Raises:
        HTTPException: If token is invalid, expired, or malformed
    """
    try:
        # Decode the token header to get the key ID (kid)
        unverified_header = jwt.get_unverified_header(token)
    except JWTError as e:
        logger.warning(f"Invalid token header: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token format",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # The JWKS endpoint is synchronous, so we need to have fetched it already
    # In production, you might want to implement async JWKS fetching
    if _jwks_cache is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service not ready",
        )

    # Find the correct key from JWKS using the kid from token header
    rsa_key = {}
    for key in _jwks_cache.get("keys", []):
        if key["kid"] == unverified_header.get("kid"):
            rsa_key = {
                "kty": key["kty"],
                "kid": key["kid"],
                "use": key["use"],
                "n": key["n"],
                "e": key["e"],
            }
            break

    if not rsa_key:
        logger.warning(f"No matching key found for kid: {unverified_header.get('kid')}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unable to verify authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        # Verify the token signature and decode payload
        payload = jwt.decode(
            token,
            rsa_key,
            algorithms=[settings.AUTH0_ALGORITHMS],
            audience=settings.AUTH0_API_AUDIENCE,
            issuer=f"https://{settings.AUTH0_DOMAIN}/",
        )
        return payload

    except ExpiredSignatureError:
        logger.warning("Token has expired")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )

    except JWTClaimsError as e:
        logger.warning(f"Invalid token claims: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token claims",
            headers={"WWW-Authenticate": "Bearer"},
        )

    except JWTError as e:
        logger.warning(f"Token verification failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    session: AsyncSession = Depends(get_async_session),
) -> User:
    """
    FastAPI dependency to get the current authenticated user.

    This function:
    1. Extracts the JWT token from the Authorization header
    2. Verifies the token with Auth0
    3. Gets or creates the user in the database
    4. Returns the User object

    Usage:
        @router.get("/protected")
        async def protected_route(current_user: User = Depends(get_current_user)):
            return {"user_id": current_user.id}

    Args:
        credentials: Automatically extracted from Authorization: Bearer <token>
        session: Database session

    Returns:
        User object from database

    Raises:
        HTTPException: If authentication fails
    """
    # Verify the token
    payload = verify_token(credentials.credentials)

    # Extract user info from token
    auth0_id = payload.get("sub")  # Subject claim contains Auth0 user ID
    email = payload.get("email")

    if not auth0_id:
        logger.error("Token payload missing 'sub' claim")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token: missing user identifier",
        )

    # Get or create user in database
    user_repo = UserRepository(session)
    user = await user_repo.get_or_create_by_auth0_id(
        auth0_id=auth0_id,
        email=email,
    )

    return user


async def init_auth():
    """
    Initialize authentication by fetching Auth0's JWKS.

    This should be called during application startup to cache
    the public keys needed for token verification.
    """
    await get_jwks()
    logger.info("Authentication initialized successfully")
