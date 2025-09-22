import apiClient from "./client";

export interface DonationData {
  amount_lamports: number;
  donor_pubkey: string;
  streamer_wallet: string;
  streamer_token_mint: string;
  message?: string;
}

export interface DonationResponse {
  transaction: string; // This is a base64 encoded transaction
  donation_id: string;
  message: string;
}

export interface UpdateDonationSignatureResponse {
  status: "success";
  donation_id: string;
}

export interface CancelDonationResponse {
  status: "success";
  message: string;
}

export const sendDonation = async (data: DonationData): Promise<DonationResponse> => {
  const response = await apiClient.post<DonationResponse>(`/donations/${data.streamer_token_mint}`, data);
  return response.data;
};

export const updateDonationSignature = async (
  donationId: string,
  signature: string,
): Promise<UpdateDonationSignatureResponse> => {
  const response = await apiClient.patch<UpdateDonationSignatureResponse>(`/donations/${donationId}/signature`, {
    signature: signature,
  });
  return response.data;
};

export const cancelDonation = async (donationId: string): Promise<CancelDonationResponse> => {
  const response = await apiClient.post<CancelDonationResponse>(`/donations/${donationId}/cancel`);
  return response.data;
};
