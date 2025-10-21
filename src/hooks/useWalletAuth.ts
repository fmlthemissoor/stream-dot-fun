import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { requestNonce, verifySignature, logout as logoutApi } from "../api/walletAuth";
import apiClient from "../api/client";

interface UseWalletAuthReturn {
  isAuthenticated: boolean;
  isAuthenticating: boolean;
  walletAddress: string | null;
  logout: () => Promise<void>;
  error: string | null;
}

/**
 * Hook for wallet-based authentication.
 *
 * Handles the authentication flow:
 * 1. Auto-detects when wallet connects
 * 2. Requests nonce from backend
 * 3. Signs nonce with wallet
 * 4. Verifies signature and gets httpOnly cookies
 * 5. Restores auth state on page reload
 *
 * Authentication state is maintained via httpOnly cookies,
 * so there's no token storage in JavaScript.
 */
export const useWalletAuth = (): UseWalletAuthReturn => {
  const { publicKey, signMessage, connected, disconnect } = useWallet();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasAttemptedRestore, setHasAttemptedRestore] = useState(false);
  const [sessionWalletAddress, setSessionWalletAddress] = useState<string | null>(null);

  // Track if we've already attempted auth for this connection
  const hasAttemptedAuthRef = useRef(false);

  // Prefer actual wallet address if connected, otherwise use session wallet address
  const walletAddress = publicKey?.toBase58() || sessionWalletAddress;

  // Check if user has valid session on mount
  useEffect(() => {
    const checkSession = async () => {
      try {
        // Try to fetch user info - if cookies are valid, this will succeed
        const response = await apiClient.get("/auth/me");
        setSessionWalletAddress(response.data.wallet_address);
        setIsAuthenticated(true);
      } catch (err) {
        // No valid session, user needs to authenticate
        setIsAuthenticated(false);
        setSessionWalletAddress(null);
      } finally {
        setHasAttemptedRestore(true);
      }
    };

    if (!hasAttemptedRestore) {
      checkSession();
    }
  }, [hasAttemptedRestore]);

  // Reset auth attempt flag when wallet disconnects
  useEffect(() => {
    if (!connected) {
      hasAttemptedAuthRef.current = false;
    }
  }, [connected]);

  // Perform the actual authentication (sign message + verify)
  const performAuth = useCallback(async () => {
    if (!connected || !publicKey || !signMessage) {
      return;
    }

    setError(null);
    setIsAuthenticating(true);
    hasAttemptedAuthRef.current = true;

    try {
      const walletAddressStr = publicKey.toBase58();

      // Step 1: Request nonce from backend
      const { nonce, message } = await requestNonce(walletAddressStr);

      // Step 2: Sign the message with wallet
      const messageBytes = new TextEncoder().encode(message);
      const signatureBytes = await signMessage(messageBytes);
      const signature = bs58.encode(signatureBytes);

      // Step 3: Verify signature and authenticate
      await verifySignature(walletAddressStr, signature, nonce);

      // Success! httpOnly cookies are now set
      setIsAuthenticated(true);
      setSessionWalletAddress(walletAddressStr);
      setError(null);
    } catch (err) {
      console.error("Authentication error:", err);
      // Don't show errors in UI, just log them
      setIsAuthenticated(false);
    } finally {
      setIsAuthenticating(false);
    }
  }, [connected, publicKey, signMessage]);

  // Auto-authenticate when wallet connects (if not already authenticated)
  // Only attempt once per connection to avoid retry loops
  useEffect(() => {
    if (connected && !isAuthenticated && !isAuthenticating && hasAttemptedRestore && !hasAttemptedAuthRef.current) {
      performAuth();
    }
  }, [connected, isAuthenticated, isAuthenticating, hasAttemptedRestore, performAuth]);

  const logout = useCallback(async () => {
    try {
      await logoutApi();
      await disconnect();
      setIsAuthenticated(false);
      setSessionWalletAddress(null);
      setError(null);
      hasAttemptedAuthRef.current = false;
    } catch (err) {
      console.error("Logout error:", err);
      // Don't show errors in UI, just log them
    }
  }, [disconnect]);

  return {
    isAuthenticated,
    isAuthenticating,
    walletAddress,
    logout,
    error,
  };
};
