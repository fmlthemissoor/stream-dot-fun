import axios from "axios";

const API_URL = "https://api.streamdotfun.com/v1";

export interface DonationData {
  donater_wallet_address: string;
  streamer_token_address: string;
  streamer_dev_wallet_address: string;
  sol_amount: number;
  message?: string;
}

export const sendDonation = async (data: DonationData) => {
  try {
    const response = await axios.post(`${API_URL}/donations/${data.streamer_token_address}`, data);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      throw error.response.data;
    }
    throw new Error("An unexpected error occurred.");
  }
};
