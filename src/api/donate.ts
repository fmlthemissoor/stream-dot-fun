import axios from "axios";

// const API_URL = "https://api.streamdotfun.com/v1";
const API_URL = "http://localhost:8000";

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
    if (axios.isAxiosError(error) && error.response) {
      throw error.response.data;
    }
    throw new Error("An unexpected error occurred.");
  }
};

export const updateDonationSignature = async (donationId: string, signature: string) => {
  try {
    const response = await axios.patch(`${API_URL}/donations/${donationId}/signature`, {
      signature: signature,
    });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      throw error.response.data;
    }
    throw new Error("An unexpected error occurred.");
  }
};
