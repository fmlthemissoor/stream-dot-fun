import axios, { AxiosError } from "axios";
import { API_URL } from "../constants/api";

// --- Helper Functions ---

const getAuthHeaders = () => {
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

// --- The Central API Client ---

const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Required for httpOnly cookies (wallet auth)
});

/**
 * Request Interceptor
 * -------------------
 * This interceptor runs before each request is sent. It's the perfect place
 * to dynamically add headers, like our authentication token.
 */
apiClient.interceptors.request.use(
  async (config) => {
    // Add beta auth headers
    const authHeaders = getAuthHeaders();
    for (const key in authHeaders) {
      config.headers.set(key, authHeaders[key as keyof typeof authHeaders]);
    }

    return config;
  },
  (error) => {
    // This part handles errors that occur before the request is sent,
    // which is rare but good practice to include.
    return Promise.reject(error);
  },
);

/**
 * Response Interceptor
 * --------------------
 * This interceptor runs after a response is received. It's the ideal place
 * to handle errors globally and consistently.
 */
apiClient.interceptors.response.use(
  // The first function is for successful (2xx) responses. We just
  // return the response as is.
  (response) => response,

  // The second function is for error responses.
  (error: AxiosError) => {
    // If the error has a response and data, we can parse it for a better message.
    if (error.response?.data) {
      const errorData = error.response.data as any;

      // FastAPI/Pydantic validation errors have a 'detail' array with 'loc' and 'msg'
      if (Array.isArray(errorData.detail)) {
        // Format validation errors more nicely
        const messages = errorData.detail.map((d: any) => {
          // Extract field name from 'loc' array (e.g., ['body', 'config_name'] -> 'config_name')
          const field = d.loc && d.loc.length > 1 ? d.loc[d.loc.length - 1] : "field";
          // Convert snake_case to readable format
          const readableField = field.replace(/_/g, " ");
          return `${readableField}: ${d.msg}`;
        });
        throw new Error(messages.join("; "));
      }

      // FastAPI HTTPException returns 'detail' as a string
      if (typeof errorData.detail === "string") {
        throw new Error(errorData.detail);
      }

      // Our custom HTTPException handler wraps the detail in 'message'
      if (typeof errorData.message === "string") {
        throw new Error(errorData.message);
      }
    }

    // For network errors or other unexpected issues, we reject the promise
    // with the original error, allowing the caller to handle it if needed.
    return Promise.reject(error);
  },
);

export default apiClient;
