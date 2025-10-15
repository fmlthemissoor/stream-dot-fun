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

// Store Auth0 token getter function (will be set by App)
let getAuth0Token: (() => Promise<string | undefined>) | null = null;

export const setAuth0TokenGetter = (getter: () => Promise<string | undefined>) => {
  getAuth0Token = getter;
};

const getAuth0Headers = async () => {
  if (!getAuth0Token) return {};

  try {
    const token = await getAuth0Token();
    if (token) {
      return { Authorization: `Bearer ${token}` };
    }
  } catch (e) {
    console.error("Failed to get Auth0 token", e);
  }
  return {};
};

// --- The Central API Client ---

const apiClient = axios.create({
  baseURL: API_URL,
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

    // Add Auth0 headers
    const auth0Headers = await getAuth0Headers();
    for (const key in auth0Headers) {
      config.headers.set(key, auth0Headers[key as keyof typeof auth0Headers]);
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

      // FastAPI validation errors have a 'detail' array
      if (Array.isArray(errorData.detail)) {
        const message = errorData.detail.map((d: any) => d.msg).join(", ");
        // We throw a new error with the cleaner message.
        throw new Error(message);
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
