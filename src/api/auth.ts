import axios from "axios";

import { API_URL } from "../constants/api";

export const validateBetaToken = async (token: string): Promise<boolean> => {
  try {
    const response = await axios.post(`${API_URL}/auth/validate-token`, { token });
    return response.data.valid === true;
  } catch (error) {
    console.error("Beta token validation failed:", error);
    return false;
  }
};
