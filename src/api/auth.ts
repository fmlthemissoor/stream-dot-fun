import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "https://api.streamdotfun.com/v1";

export const validateBetaToken = async (token: string): Promise<boolean> => {
  try {
    const response = await axios.post(`${API_URL}/auth/validate-token`, { token });
    return response.data.valid === true;
  } catch (error) {
    console.error("Beta token validation failed:", error);
    return false;
  }
};
