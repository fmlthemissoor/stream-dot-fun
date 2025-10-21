"""
Pydantic schemas for wallet authentication endpoints.
"""

from pydantic import BaseModel, Field


class NonceRequest(BaseModel):
    """Request schema for nonce generation."""

    wallet_address: str = Field(..., min_length=32, max_length=44, description="Solana wallet public key (base58)")


class NonceResponse(BaseModel):
    """Response schema for nonce generation."""

    nonce: str = Field(..., description="Random challenge string to sign")
    expires_at: str = Field(..., description="ISO timestamp when nonce expires")
    message: str = Field(..., description="The exact message to sign with wallet")


class VerifySignatureRequest(BaseModel):
    """Request schema for signature verification."""

    wallet_address: str = Field(..., min_length=32, max_length=44, description="Solana wallet public key (base58)")
    signature: str = Field(..., description="Signature in base58 format")
    nonce: str = Field(..., description="The nonce that was signed")


class AuthSuccessResponse(BaseModel):
    """Response schema for successful authentication (tokens are in httpOnly cookies)."""

    message: str = Field(..., description="Success message")
    wallet_address: str = Field(..., description="User's wallet address")
