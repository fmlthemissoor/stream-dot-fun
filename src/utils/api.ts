import axios from "axios";

export const getAuthHeaders = () => {
  try {
    const authState = localStorage.getItem("beta-auth-state");
    if (authState) {
      const { token } = JSON.parse(authState);
      if (token) {
        return { "beta-access-token": token };
      }
    }
  } catch (e) {
    console.error("Failed to parse auth state from localStorage", e);
  }
  return {};
};

export const handleApiError = (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.data) {
    const errorData = error.response.data;

    // Custom handler for HTTPException wraps detail in 'message'
    if (typeof errorData.message === "string") {
      throw new Error(errorData.message);
    }

    // FastAPI validation errors have a 'detail' array
    if (Array.isArray(errorData.detail)) {
      const message = errorData.detail.map((d: any) => d.msg).join(", ");
      throw new Error(message);
    }
  }

  // Throw a generic error for other cases
  throw new Error("An unexpected error occurred.");
};
