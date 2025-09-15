import { ReactNode, useCallback, useEffect, useState } from "react";
import { validateBetaToken } from "../../api/auth";

const BETA_AUTH_STATE_KEY = "beta_auth_state";
const EXPIRATION_TIME_MS = 60 * 60 * 1000; // 1 hour

interface BetaAuthWallProps {
  children: ReactNode;
  inline?: boolean;
  title?: string;
  description?: string;
}

export const BetaAuthWall = ({
  children,
  inline = false,
  title = "Beta Access Required",
  description = "This feature is currently in private beta. Please enter your access token to continue.",
}: BetaAuthWallProps) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  const checkToken = useCallback(async (token: string) => {
    setIsChecking(true);
    setError(null);
    const isValid = await validateBetaToken(token);
    if (isValid) {
      const authState = {
        token: token,
        timestamp: Date.now(),
      };
      localStorage.setItem(BETA_AUTH_STATE_KEY, JSON.stringify(authState));
      setIsAuthenticated(true);
    } else {
      localStorage.removeItem(BETA_AUTH_STATE_KEY);
      setError("Invalid access token. Please try again.");
    }
    setIsChecking(false);
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tokenFromUrl = urlParams.get("beta_access_token");

    if (tokenFromUrl) {
      // Clean URL
      urlParams.delete("beta_access_token");
      const newUrl = `${window.location.pathname}?${urlParams.toString()}`;
      window.history.replaceState({}, document.title, newUrl.endsWith("?") ? newUrl.slice(0, -1) : newUrl);
      checkToken(tokenFromUrl);
    } else {
      const storedStateJSON = localStorage.getItem(BETA_AUTH_STATE_KEY);
      if (storedStateJSON) {
        try {
          const storedState = JSON.parse(storedStateJSON);
          const { token, timestamp } = storedState;

          if (token && timestamp && Date.now() - timestamp < EXPIRATION_TIME_MS) {
            checkToken(token);
          } else {
            // Expired or invalid format
            localStorage.removeItem(BETA_AUTH_STATE_KEY);
            setIsChecking(false);
          }
        } catch (e) {
          localStorage.removeItem(BETA_AUTH_STATE_KEY);
          setIsChecking(false);
        }
      } else {
        setIsChecking(false);
      }
    }
  }, [checkToken]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (tokenInput.trim()) {
      await checkToken(tokenInput.trim());
    }
  };

  if (isChecking) {
    const spinner = <span className="loading loading-spinner loading-lg text-custom-pink"></span>;
    if (inline) {
      return <div className="flex w-full items-center justify-center p-8">{spinner}</div>;
    }
    return <div className="absolute inset-0 z-50 flex items-center justify-center backdrop-blur-md">{spinner}</div>;
  }

  if (isAuthenticated) {
    return <>{children}</>;
  }

  const form = (
    <div className="w-full rounded-lg border border-config-form-border bg-config-form-bg p-8 shadow-xl">
      <h1 className="mb-6 text-center text-3xl font-bold">{title}</h1>
      <p className="mb-6 text-center text-config-help-text">{description}</p>
      <form onSubmit={handleSubmit} className="space-y-6">
        <input
          type="text"
          placeholder="Enter your Beta Access Token"
          className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
            placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
          value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
        />
        {error && <p className="text-center text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          className="btn w-full border-none bg-custom-pink bg-opacity-75 text-white transition-colors
            hover:bg-custom-pink/50 disabled:bg-custom-pink/25 disabled:text-white"
          disabled={!tokenInput.trim() || isChecking}
        >
          {isChecking ? "Verifying..." : "Enter"}
        </button>
      </form>
    </div>
  );

  if (inline) {
    return form;
  }

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-transparent text-white
        backdrop-blur-md"
    >
      <div className="w-full max-w-md">{form}</div>
    </div>
  );
};
