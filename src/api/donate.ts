import apiClient from "./client";

export interface DonationData {
  amount_lamports: number;
  donor_pubkey: string;
  streamer_wallet: string;
  streamer_token_mint: string;
  message?: string;
}

export const sendDonation = async (data: DonationData) => {
  const response = await apiClient.post(`/donations/${data.streamer_token_mint}`, data);
  return response.data;
};

export const updateDonationSignature = async (donationId: string, signature: string) => {
  const response = await apiClient.patch(`/donations/${donationId}/signature`, {
    signature: signature,
  });
  return response.data;
};

export const cancelDonation = async (donationId: string) => {
  const response = await apiClient.post(`/donations/${donationId}/cancel`);
  return response.data;
};
