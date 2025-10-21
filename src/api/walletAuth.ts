import apiClient from "./client";

// --- Types ---

export interface NonceResponse {
  nonce: string;
  expires_at: string;
  message: string;
}

export interface AuthSuccessResponse {
  message: string;
  wallet_address: string;
}

// --- API Functions ---

/**
 * Request a nonce for wallet authentication.
 * The user must sign the returned message with their wallet.
 */
export const requestNonce = async (walletAddress: string): Promise<NonceResponse> => {
  const response = await apiClient.post<NonceResponse>("/auth/nonce", { wallet_address: walletAddress });
  return response.data;
};

/**
 * Verify the signed message and authenticate.
 * Sets httpOnly cookies with access and refresh tokens.
 */
export const verifySignature = async (
  walletAddress: string,
  signature: string,
  nonce: string,
): Promise<AuthSuccessResponse> => {
  const response = await apiClient.post<AuthSuccessResponse>("/auth/verify", {
    wallet_address: walletAddress,
    signature,
    nonce,
  });
  return response.data;
};

/**
 * Refresh the access token using the refresh token cookie.
 * Browser automatically sends the refresh_token cookie.
 */
export const refreshToken = async (): Promise<AuthSuccessResponse> => {
  const response = await apiClient.post<AuthSuccessResponse>("/auth/refresh");
  return response.data;
};

/**
 * Logout and clear authentication cookies.
 */
export const logout = async (): Promise<void> => {
  await apiClient.post("/auth/logout");
};
