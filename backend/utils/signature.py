"""
Solana signature verification utilities.

Solana uses Ed25519 signatures. This module verifies that a signature
was created by the holder of a specific wallet's private key.
"""

import base58
import nacl.signing
from nacl.exceptions import BadSignatureError


def verify_solana_signature(message: str, signature: str, public_key: str) -> bool:
    """
    Verify a Solana wallet signature.

    Args:
        message: The original message that was signed (UTF-8 string)
        signature: The signature in base58 format
        public_key: The wallet's public key in base58 format

    Returns:
        True if signature is valid, False otherwise

    Example:
        >>> message = "Sign in to streamdotfun.com: 1760539294232"
        >>> signature = "base58_encoded_signature"
        >>> public_key = "ABC123...XYZ789"
        >>> verify_solana_signature(message, signature, public_key)
        True
    """
    try:
        # Decode public key from base58
        public_key_bytes = base58.b58decode(public_key)

        # Decode signature from base58
        signature_bytes = base58.b58decode(signature)

        # Convert message to bytes
        message_bytes = message.encode("utf-8")

        # Create verify key from public key
        verify_key = nacl.signing.VerifyKey(public_key_bytes)

        # Verify the signature
        verify_key.verify(message_bytes, signature_bytes)

        return True

    except (BadSignatureError, ValueError, TypeError):
        # BadSignatureError: Invalid signature
        # ValueError: Invalid base58 encoding
        # TypeError: Wrong types provided
        return False


def format_sign_in_message(nonce: str, domain: str = "streamdotfun.com") -> str:
    """
    Format the message that users sign for authentication.

    This creates a standardized message format similar to Sign-In with Ethereum (SIWE).

    Args:
        nonce: The unique nonce for this authentication attempt
        domain: Your domain name (default: streamdotfun.com)

    Returns:
        The formatted message to sign

    Example:
        >>> format_sign_in_message("1760539294232")
        'Sign in to streamdotfun.com: 1760539294232'
    """
    return f"Sign in to {domain}: {nonce}"
