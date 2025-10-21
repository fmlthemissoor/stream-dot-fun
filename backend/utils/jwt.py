"""
JWT token creation and verification utilities.

Handles creating access tokens and refresh tokens for authenticated users.
"""

from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt

from ..settings import get_settings

settings = get_settings()


def create_access_token(wallet_address: str, expires_delta: timedelta | None = None) -> str:
    """
    Create a JWT access token for an authenticated user.

    Args:
        wallet_address: The user's wallet address (primary key)
        expires_delta: Optional custom expiration time

    Returns:
        Encoded JWT token string
    """
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub": wallet_address,  # Subject (wallet address is now the primary key)
        "type": "access",  # Token type
        "exp": expire,  # Expiration time
        "iat": datetime.now(timezone.utc),  # Issued at
    }

    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(wallet_address: str) -> str:
    """
    Create a JWT refresh token for long-term authentication.

    Refresh tokens have a longer lifetime and can be used to get new access tokens.

    Args:
        wallet_address: The user's wallet address (primary key)

    Returns:
        Encoded JWT token string
    """
    expire = datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS)

    payload = {
        "sub": wallet_address,
        "type": "refresh",
        "exp": expire,
        "iat": datetime.now(timezone.utc),
    }

    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def verify_token(token: str, token_type: str = "access") -> dict[str, Any]:
    """
    Verify and decode a JWT token.

    Args:
        token: The JWT token string
        token_type: Expected token type ("access" or "refresh")

    Returns:
        Decoded token payload

    Raises:
        JWTError: If token is invalid, expired, or wrong type
    """
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])

        # Verify token type matches
        if payload.get("type") != token_type:
            raise JWTError(f"Invalid token type. Expected {token_type}, got {payload.get('type')}")

        return payload

    except JWTError:
        raise
