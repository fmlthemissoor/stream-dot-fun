import { AxiosError } from "axios";
import apiClient from "./client";

export interface DonationLinkData {
  link_name: string;
  streamer_wallet: string;
  streamer_token_mint: string;
  streamer_token_name: string;
  min_donation_amount?: number;
}

export interface DonationLinkUpdateData {
  new_link_name?: string;
  streamer_wallet: string;
  min_donation_amount?: number;
}

/**
 * Creates a new donation link.
 */
export const createDonationLink = async (data: DonationLinkData) => {
  const response = await apiClient.post("/donation-links/", data);
  return response.data;
};

/**
 * Updates the link name for an existing donation link.
 */
export const updateDonationLink = async (tokenMint: string, data: DonationLinkUpdateData) => {
  const response = await apiClient.patch(`/donation-links/${tokenMint}`, data);
  return response.data;
};

/**
 * Fetches a donation link by its unique link name.
 */
export const getDonationLinkByName = async (linkName: string): Promise<DonationLinkData | null> => {
  try {
    const response = await apiClient.get<DonationLinkData>(`/donation-links/${linkName}`);
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError && error.response?.status === 404) {
      return null;
    }
    // Re-throw other errors to be handled by the interceptor or caller
    throw error;
  }
};

/**
 * Fetches a donation link by its associated token mint.
 */
export const getDonationLinkByMint = async (tokenMint: string): Promise<DonationLinkData | null> => {
  try {
    const response = await apiClient.get<DonationLinkData>(`/donation-links/by-mint/${tokenMint}`);
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

/**
 * Fetches all donation links created by a specific wallet.
 */
export const getDonationLinksByWallet = async (walletAddress: string): Promise<DonationLinkData[]> => {
  const response = await apiClient.get(`/donation-links/by-wallet/${walletAddress}`);
  return response.data;
};

/**
 * Checks if a donation link name is already taken.
 */
export const checkLinkNameAvailability = async (linkName: string): Promise<{ exists: boolean }> => {
  const response = await apiClient.get(`/donation-links/check-link/${linkName}`);
  return response.data;
};
