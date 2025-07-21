import axios from "axios";
import { handleApiError } from "../utils/api";

const API_URL = import.meta.env.VITE_API_URL || "https://api.streamdotfun.com/v1";

export interface DonationData {
  amount_lamports: number;
  donor_pubkey: string;
  streamer_wallet: string;
  streamer_token_mint: string;
  message?: string;
}

export const sendDonation = async (data: DonationData) => {
  try {
    const response = await axios.post(`${API_URL}/donations/${data.streamer_token_mint}`, data);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
};

export const updateDonationSignature = async (donationId: string, signature: string) => {
  try {
    const response = await axios.patch(`${API_URL}/donations/${donationId}/signature`, {
      signature: signature,
    });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
};

export const cancelDonation = async (donationId: string) => {
  try {
    const response = await axios.post(`${API_URL}/donations/${donationId}/cancel`);
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
};
