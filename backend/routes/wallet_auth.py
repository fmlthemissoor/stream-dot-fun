"""
Wallet authentication endpoints.

Provides nonce generation, signature verification, and JWT token issuance
for Solana wallet-based authentication.
"""

import logging

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from fastapi.responses import JSONResponse
from jose import JWTError
from sqlmodel.ext.asyncio.session import AsyncSession

from ..db.session import get_async_session
from ..dependencies import get_current_user
from ..models.user import User
from ..repositories.auth_nonce import AuthNonceRepository
from ..repositories.user import UserRepository
from ..schemas.auth import AuthSuccessResponse, NonceRequest, NonceResponse, VerifySignatureRequest
from ..settings import get_settings
from ..utils.jwt import create_access_token, create_refresh_token, verify_token
from ..utils.signature import format_sign_in_message, verify_solana_signature

logger = logging.getLogger(__name__)
settings = get_settings()

router = APIRouter(prefix="/auth", tags=["Wallet Authentication"])


def set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    """
    Set httpOnly cookies for access and refresh tokens.

    This is the secure way to store tokens - they cannot be accessed by JavaScript,
    preventing XSS attacks.
    """
    # Access token (short-lived)
    response.set_cookie(
        key="access_token",
        value=access_token,
        max_age=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,  # Convert to seconds
        httponly=True,  # Cannot be accessed by JavaScript (XSS protection)
        secure=settings.COOKIE_SECURE,  # Only sent over HTTPS in production
        samesite=settings.COOKIE_SAMESITE,  # CSRF protection
        domain=settings.COOKIE_DOMAIN,  # Set for subdomain sharing if needed
    )

    # Refresh token (long-lived)
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        max_age=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,  # Convert to seconds
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        domain=settings.COOKIE_DOMAIN,
    )


def clear_auth_cookies(response: Response) -> None:
    """Clear authentication cookies on logout."""
    response.delete_cookie(key="access_token", domain=settings.COOKIE_DOMAIN, samesite=settings.COOKIE_SAMESITE)
    response.delete_cookie(key="refresh_token", domain=settings.COOKIE_DOMAIN, samesite=settings.COOKIE_SAMESITE)


@router.post("/nonce", response_model=NonceResponse, status_code=status.HTTP_200_OK)
async def request_nonce(request: NonceRequest, session: AsyncSession = Depends(get_async_session)) -> NonceResponse:
    """
    Generate a nonce for wallet authentication.

    The user must sign the returned message with their wallet's private key
    and then call /auth/verify with the signature.

    Nonces expire after 5 minutes and can only be used once.
    """
    try:
        nonce_repo = AuthNonceRepository(session)

        # Create new nonce
        nonce_obj = await nonce_repo.create(wallet_address=request.wallet_address)

        # Format the message that user needs to sign
        message = format_sign_in_message(nonce_obj.nonce)

        logger.info(f"Generated nonce for wallet: {request.wallet_address[:8]}...")

        return NonceResponse(nonce=nonce_obj.nonce, expires_at=nonce_obj.expires_at.isoformat(), message=message)

    except Exception as e:
        logger.error(f"Failed to generate nonce: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to generate authentication nonce"
        )


@router.post("/verify", response_model=AuthSuccessResponse, status_code=status.HTTP_200_OK)
async def verify_signature(
    request: VerifySignatureRequest, session: AsyncSession = Depends(get_async_session)
) -> JSONResponse:
    """
    Verify wallet signature and issue JWT tokens as httpOnly cookies.

    Tokens are NOT returned in the response body - they are set as secure httpOnly cookies
    that are automatically sent with subsequent requests.

    Steps:
    1. Verify nonce exists and hasn't expired
    2. Verify signature is valid
    3. Mark nonce as used (prevent replay)
    4. Create or get user by wallet address
    5. Issue access and refresh tokens as secure cookies
    """
    nonce_repo = AuthNonceRepository(session)
    user_repo = UserRepository(session)

    try:
        # 1. Get and validate nonce
        nonce_obj = await nonce_repo.get_by_wallet_and_nonce(wallet_address=request.wallet_address, nonce=request.nonce)

        if not nonce_obj:
            logger.warning(f"Nonce not found for wallet: {request.wallet_address[:8]}...")
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid nonce")

        if not nonce_obj.is_valid:
            logger.warning(f"Nonce expired or already used for wallet: {request.wallet_address[:8]}...")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail="Nonce has expired or already been used"
            )

        # 2. Verify signature
        message = format_sign_in_message(request.nonce)
        signature_valid = verify_solana_signature(
            message=message, signature=request.signature, public_key=request.wallet_address
        )

        if not signature_valid:
            logger.warning(f"Invalid signature for wallet: {request.wallet_address[:8]}...")
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid signature")

        # 3. Mark nonce as used
        await nonce_repo.mark_as_used(nonce_obj)

        # 4. Get or create user
        user = await user_repo.get_or_create_by_wallet(wallet_address=request.wallet_address)

        # 5. Create tokens
        access_token = create_access_token(wallet_address=user.wallet_address)
        refresh_token_str = create_refresh_token(wallet_address=user.wallet_address)

        logger.info(f"Successfully authenticated wallet: {request.wallet_address[:8]}...")

        # Create response and set cookies
        response = JSONResponse(content={"message": "Authentication successful", "wallet_address": user.wallet_address})
        set_auth_cookies(response, access_token, refresh_token_str)

        return response

    except HTTPException:
        # Re-raise HTTP exceptions
        raise
    except Exception as e:
        logger.error(f"Authentication error: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Authentication failed")


@router.post("/refresh", response_model=AuthSuccessResponse, status_code=status.HTTP_200_OK)
async def refresh_access_token(
    refresh_token: str | None = Cookie(None), session: AsyncSession = Depends(get_async_session)
) -> JSONResponse:
    """
    Get a new access token using a refresh token from httpOnly cookie.

    The refresh token is read from the httpOnly cookie (not request body).
    A new access token is issued and set as a cookie.

    This allows users to stay logged in without re-signing a message.
    """
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated - no refresh token found"
        )

    try:
        # Verify refresh token
        payload = verify_token(refresh_token, token_type="refresh")

        wallet_address = payload.get("sub")  # wallet_address is now the subject

        if not wallet_address:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

        # Verify user still exists
        user_repo = UserRepository(session)
        user = await user_repo.get_by_wallet(wallet_address)

        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

        # Create new access token (keep same refresh token)
        access_token = create_access_token(wallet_address=wallet_address)

        logger.info(f"Refreshed token for wallet: {wallet_address[:8]}...")

        # Create response and update access token cookie
        response = JSONResponse(content={"message": "Token refreshed successfully", "wallet_address": wallet_address})
        set_auth_cookies(response, access_token, refresh_token)

        return response

    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")

    except HTTPException:
        raise

    except Exception as e:
        logger.error(f"Token refresh error: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to refresh token")


@router.post("/logout", status_code=status.HTTP_200_OK)
async def logout() -> JSONResponse:
    """
    Logout endpoint - clears httpOnly authentication cookies.

    Since we're using stateless JWT tokens, logout is handled by clearing
    the httpOnly cookies. This immediately removes the user's session.

    Could be extended to maintain a token blacklist if needed.

    Returns:
        JSON response with success message
    """
    response = JSONResponse(content={"message": "Logged out successfully"})
    clear_auth_cookies(response)

    logger.info("User logged out - cookies cleared.")
    return response


@router.get("/me", status_code=status.HTTP_200_OK)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """
    Get current authenticated user info.

    Used to check if the user's session is still valid by verifying
    the httpOnly access token cookie.

    Returns:
        JSON response with wallet address
    """
    return {"wallet_address": current_user.wallet_address}
