import apiClient from "./client";

/**
 * Validates a beta access token with the backend.
 * Returns true if the token is valid, false otherwise.
 */
export const validateBetaToken = async (token: string): Promise<boolean> => {
  const response = await apiClient.post("/auth/validate-token", { token });
  return response.data.valid === true;
};
