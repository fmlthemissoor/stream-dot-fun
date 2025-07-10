import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "https://api.streamdotfun.com/v1";

export interface DonationLinkData {
  link_name: string;
  streamer_wallet: string;
  streamer_token_mint: string;
  streamer_token_name: string;
}

export interface DonationLinkUpdateData {
  new_link_name: string;
  streamer_wallet: string;
}

const handleApiError = (error: unknown) => {
  if (axios.isAxiosError(error) && error.response) {
    // Re-throw the specific error from the backend
    throw error.response.data;
  }
  // Throw a generic error for other cases
  throw new Error("An unexpected error occurred.");
};

/**
 * Creates a new donation link.
 */
export const createDonationLink = async (data: DonationLinkData) => {
  try {
    const response = await axios.post(`${API_URL}/donation-links/`, data);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
};

/**
 * Updates the link name for an existing donation link.
 */
export const updateDonationLink = async (tokenMint: string, data: DonationLinkUpdateData) => {
  try {
    const response = await axios.patch(`${API_URL}/donation-links/${tokenMint}`, data);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
};

/**
 * Fetches a donation link by its unique link name.
 */
export const getDonationLinkByName = async (linkName: string): Promise<DonationLinkData | null> => {
  try {
    const response = await axios.get(`${API_URL}/donation-links/${linkName}`);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    handleApiError(error);
    return null; // Should not be reached
  }
};

/**
 * Fetches a donation link by its associated token mint.
 */
export const getDonationLinkByMint = async (tokenMint: string): Promise<DonationLinkData | null> => {
  try {
    const response = await axios.get(`${API_URL}/donation-links/by-mint/${tokenMint}`);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    handleApiError(error);
    return null; // Should not be reached
  }
};

/**
 * Fetches all donation links created by a specific wallet.
 */
export const getDonationLinksByWallet = async (walletAddress: string): Promise<DonationLinkData[]> => {
  try {
    const response = await axios.get(`${API_URL}/donation-links/by-wallet/${walletAddress}`);
    return response.data;
  } catch (error) {
    handleApiError(error);
    return []; // Return empty array on error
  }
};

/**
 * Checks if a donation link name is already taken.
 */
export const checkLinkNameAvailability = async (linkName: string): Promise<{ exists: boolean }> => {
  try {
    const response = await axios.get(`${API_URL}/donation-links/check-link/${linkName}`);
    return response.data;
  } catch (error) {
    handleApiError(error);
    // This part should not be reached if handleApiError throws, but needed for type safety
    return { exists: true }; // Assume exists on error to be safe
  }
};
