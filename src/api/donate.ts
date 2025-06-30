import axios from "axios";

const API_URL = "https://api.streamdotfun.com/v1";

export interface DonationData {
  donater_address: string;
  receiver_ca: string;
  sol_amount: number;
  message: string | null;
}

export const sendDonation = async (data: DonationData) => {
  try {
    const response = await axios.post(`${API_URL}/donations/${data.receiver_ca}`, data);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      throw error.response.data;
    }
    throw new Error("An unexpected error occurred.");
  }
};
