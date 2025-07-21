import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { FaCheck, FaChevronDown, FaInfoCircle } from "react-icons/fa";
import {
  checkLinkNameAvailability,
  createDonationLink,
  getDonationLinkByMint,
  updateDonationLink,
  type DonationLinkData,
} from "../../api/donationLink";
import { getAssetsByCreator, type HeliusAsset } from "../../api/helius";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";
import { ConfigureSubMenu } from "../../components/configure/ConfigureSubMenu";
import { BetaAuthWall } from "../../components/auth/BetaAuthWall";
import { DonationCardPreview } from "../../components/widget-cards/DonationCardPreview";
import { buyBotColorPresets, type ColorPresetName } from "../../constants/color";
import { validateBetaToken } from "../../api/beta";

const useClickOutside = <T extends HTMLElement>(ref: React.RefObject<T | null>, callback: () => void) => {
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        callback();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [ref, callback]);
};

const colorPresetOptions = Object.entries(buyBotColorPresets).map(([id, preset]) => ({
  id: id as ColorPresetName,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  ...preset,
}));

const DUMMY_DONATIONS = [
  { donaterAddress: "4fZb3q", solAmount: 0.5, message: "Great stream! To the moon!" },
  { donaterAddress: "G9c3aF", solAmount: 1.2, message: "LFG!" },
  { donaterAddress: "Hq7b2u", solAmount: 0.25, message: "Here's some SOL for the grind" },
];

// PortalOverlay component
const PortalOverlay = ({ children }: { children: React.ReactNode }) => {
  if (typeof window === "undefined") return null;
  return ReactDOM.createPortal(children, document.body);
};

export const ConfigureDonateMe = () => {
  const { publicKey } = useWallet();
  const [devWallet, setDevWallet] = useState("");
  const [tokenAddress, setTokenAddress] = useState("");
  const [tokenName, setTokenName] = useState("");
  const [linkName, setLinkName] = useState("");
  const [linkNameError, setLinkNameError] = useState<string | null>(null);
  const [initialLinkName, setInitialLinkName] = useState<string | null>(null);
  const [availabilityStatus, setAvailabilityStatus] = useState<"idle" | "checking" | "available" | "taken" | "error">(
    "idle",
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const [createdTokens, setCreatedTokens] = useState<HeliusAsset[]>([]);
  const [isFetchingTokens, setIsFetchingTokens] = useState(false);

  const [selectedColorPresetId, setSelectedColorPresetId] = useState<ColorPresetName>("light");
  const [addBackgroundOpacity, setAddBackgroundOpacity] = useState(false);
  const [generatedWidgetUrl, setGeneratedWidgetUrl] = useState(
    "Complete the configuration to generate the widget link.",
  );
  const [generatedDonateMeUrl, setGeneratedDonateMeUrl] = useState(
    "Complete the configuration to generate the donation link.",
  );
  const [copyWidgetUrlButtonText, setCopyWidgetUrlButtonText] = useState("📋 Copy");
  const [copyDonateMeUrlButtonText, setCopyDonateMeUrlButtonText] = useState("📋 Copy");

  const detailsRef = useRef<HTMLDetailsElement>(null);

  const [currentDonation, setCurrentDonation] = useState(DUMMY_DONATIONS[0]);
  const [isDonationVisible, setIsDonationVisible] = useState(false);

  // Beta auth state
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  // Beta auth functions
  const BETA_AUTH_STATE_KEY = "beta_auth_state";
  const EXPIRATION_TIME_MS = 60 * 60 * 1000; // 1 hour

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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (tokenInput.trim()) {
      await checkToken(tokenInput.trim());
    }
  };

  useClickOutside(detailsRef, () => {
    if (detailsRef.current?.open) {
      detailsRef.current.open = false;
    }
  });

  useEffect(() => {
    setDevWallet(publicKey?.toBase58() ?? "");
  }, [publicKey]);

  useEffect(() => {
    if (!devWallet) {
      setCreatedTokens([]);
      setTokenAddress("");
      setTokenName("");
      return;
    }

    const fetchTokens = async () => {
      setIsFetchingTokens(true);
      try {
        const assets = await getAssetsByCreator(devWallet);
        setCreatedTokens(assets);

        if (assets.length > 0) {
          setTokenAddress(assets[0].id);
          setTokenName(assets[0].name);
        } else {
          setTokenAddress("");
          setTokenName("");
        }
      } catch (error) {
        console.error("Failed to fetch created tokens:", error);
        setCreatedTokens([]);
        setTokenAddress("");
        setTokenName("");
      } finally {
        setIsFetchingTokens(false);
      }
    };

    fetchTokens();
  }, [devWallet]);

  // Beta auth useEffect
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

  useEffect(() => {
    if (!tokenAddress) {
      setLinkName("");
      return;
    }

    const fetchDonationLink = async () => {
      try {
        const linkData = await getDonationLinkByMint(tokenAddress);
        if (linkData) {
          setLinkName(linkData.link_name);
          setInitialLinkName(linkData.link_name);
          setAvailabilityStatus("idle");
        } else {
          setLinkName("");
          setInitialLinkName(null);
          setAvailabilityStatus("idle");
        }
      } catch (error) {
        console.error("Failed to fetch donation link:", error);
        setLinkName("");
        setInitialLinkName(null);
        setAvailabilityStatus("error");
      }
    };

    fetchDonationLink();
  }, [tokenAddress]);

  useEffect(() => {
    const handler = setTimeout(async () => {
      if (!linkName || linkNameError || linkName === initialLinkName) {
        setAvailabilityStatus("idle");
        return;
      }

      setAvailabilityStatus("checking");
      try {
        const result = await checkLinkNameAvailability(linkName);
        setAvailabilityStatus(result.exists ? "taken" : "available");
      } catch (error) {
        console.error("Failed to check link name availability:", error);
        setAvailabilityStatus("error");
      }
    }, 1000); // 1-second debounce

    return () => {
      clearTimeout(handler);
    };
  }, [linkName, linkNameError, initialLinkName]);

  useEffect(() => {
    const showNextDonation = (index: number) => {
      setCurrentDonation(DUMMY_DONATIONS[index]);
      setIsDonationVisible(true);
      setTimeout(() => {
        setIsDonationVisible(false);
      }, 3000); // Donation visible for 3s
    };

    let donationIndex = 0;
    const interval = setInterval(() => {
      showNextDonation(donationIndex);
      donationIndex = (donationIndex + 1) % DUMMY_DONATIONS.length;
    }, 4000); // 3s visible + 1s delay

    // Initial call
    showNextDonation(donationIndex);
    donationIndex++;

    return () => clearInterval(interval);
  }, []);

  const handleTokenSelect = (token: HeliusAsset) => {
    setTokenAddress(token.id);
    setTokenName(token.name);
    if (detailsRef.current) {
      detailsRef.current.open = false;
    }
  };

  const handleLinkNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setLinkName(newName);
    setSaveError(null); // Clear save error on new input

    const regex = /^[a-zA-Z0-9-]*$/;
    if (newName && !regex.test(newName)) {
      setLinkNameError("Only letters, numbers, and dashes are allowed.");
    } else {
      setLinkNameError(null);
    }
  };

  const handleSave = async () => {
    if (!devWallet || !tokenAddress || !tokenName || !linkName || linkNameError || availabilityStatus !== "available") {
      setSaveError("Cannot save. Please ensure the link name is valid and available.");
      return;
    }

    setSaveError(null);

    try {
      let result: DonationLinkData;
      if (initialLinkName !== null) {
        // This is an update
        result = await updateDonationLink(tokenAddress, {
          new_link_name: linkName,
          streamer_wallet: devWallet,
        });
      } else {
        // This is a new creation
        result = await createDonationLink({
          link_name: linkName,
          streamer_wallet: devWallet,
          streamer_token_mint: tokenAddress,
          streamer_token_name: tokenName,
        });
      }

      // On success, update the state to reflect the saved name
      setInitialLinkName(result.link_name);
      setAvailabilityStatus("idle");
      console.log("Successfully saved donation link:", result);
    } catch (error: any) {
      console.error("Failed to save donation link:", error);
      let errorMessage = "An unexpected error occurred during save.";
      if (error?.detail && Array.isArray(error.detail)) {
        // Handle FastAPI validation errors
        errorMessage = error.detail.map((d: any) => d.msg).join(", ");
      } else if (error?.detail) {
        // Handle other string-based detail errors
        errorMessage = error.detail;
      }
      setSaveError(errorMessage);
    }
  };

  const validateInputs = useCallback(() => {
    const messages: string[] = [];
    if (!devWallet.trim()) messages.push("Developer Wallet address is required.");
    if (!tokenAddress.trim()) messages.push("Token Address is required.");
    return {
      isValid: messages.length === 0,
      errorMessages: messages,
    };
  }, [devWallet, tokenAddress]);

  useEffect(() => {
    const { isValid, errorMessages } = validateInputs();

    if (isValid) {
      const widgetUrlParams = new URLSearchParams();
      widgetUrlParams.set("token", tokenAddress);
      widgetUrlParams.set("colorPreset", selectedColorPresetId);
      widgetUrlParams.set("bgOpacity", String(addBackgroundOpacity));
      setGeneratedWidgetUrl(`https://www.streamdotfun.com/widget/donation?${widgetUrlParams.toString()}`);

      const tokenNamePath = linkName.trim() ? `/${encodeURIComponent(linkName.trim())}` : "";
      setGeneratedDonateMeUrl(`https://www.streamdotfun.com/donate-me${tokenNamePath}`);
    } else {
      const message = errorMessages[0] || "Complete the configuration to generate the links.";
      setGeneratedWidgetUrl(message);
      setGeneratedDonateMeUrl(message);
    }
  }, [devWallet, tokenAddress, linkName, selectedColorPresetId, addBackgroundOpacity, validateInputs]);

  const handleCopyToClipboard = async (url: string, setButtonText: React.Dispatch<React.SetStateAction<string>>) => {
    try {
      await navigator.clipboard.writeText(url);
      setButtonText("✅ Copied!");
      setTimeout(() => setButtonText("📋 Copy"), 2000);
    } catch (err) {
      console.error("Failed to copy: ", err);
      setButtonText("Error");
    }
  };

  const selectedPreset = buyBotColorPresets[selectedColorPresetId];

  return (
    <div className="flex">
      <div
        className="container mx-auto flex max-w-7xl flex-col items-start p-4 pt-8 md:p-8 md:pt-12 xl:grid xl:grid-cols-3
          xl:gap-x-10"
      >
        {isChecking ? (
          <div className="col-span-full flex items-center justify-center">
            <span className="loading loading-spinner loading-lg text-custom-pink"></span>
          </div>
        ) : !isAuthenticated ? (
          <PortalOverlay>
            <div
              className="fixed inset-0 z-30 flex h-screen w-screen items-center justify-center md:inset-y-0 md:left-64
                md:right-0 md:h-screen md:w-[calc(100vw-16rem)]"
            >
              <div
                className="mx-aut w-full max-w-md rounded-lg border border-config-form-border bg-config-form-bg p-8
                  shadow-xl md:absolute md:left-1/2 md:top-1/2 md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2"
              >
                <h1 className="mb-6 text-center text-3xl font-bold text-white">Beta Access Required</h1>
                <p className="mb-6 text-center text-config-help-text">
                  This feature is currently in private beta. Please enter your access token to continue.
                </p>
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
            </div>
          </PortalOverlay>
        ) : (
          <>
            <div
              className="form-section order-2 mt-6 w-full space-y-8 rounded-xl border border-config-form-border
                bg-config-form-bg p-6 shadow-xl md:mt-10 md:p-8 xl:order-1 xl:col-span-2 xl:mt-0"
            >
              <h1 className="text-center text-3xl font-bold text-white">Donation Widget Configuration</h1>

              <div>
                <h2 className="mb-4 text-xl font-semibold text-white">1. Configure Your Details</h2>
                <div className="mb-4 flex">
                  <WalletMultiButton />
                </div>

                <div className="mb-4 rounded-lg bg-blue-900/20 p-4">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-blue-300">
                    <FaInfoCircle /> Important Information
                  </h3>

                  <p className="text-xs text-blue-200">
                    To generate a donation widget, we ask you to connect your wallet so we can verify you're the creator
                    of the token. We only check your public wallet address to prevent impersonation.
                  </p>

                  <p className="mt-2 text-xs text-blue-200">
                    The connection request is handled securely through Phantom's verified wallet adapter, and we'll
                    never ask for your private keys.
                  </p>
                </div>

                <div className="space-y-4">
                  <input
                    type="text"
                    placeholder="Connect your wallet to set the wallet address"
                    className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                      placeholder-config-placeholder-text disabled:cursor-default disabled:border-config-input-border
                      disabled:bg-gray-700/50 disabled:text-gray-400 disabled:placeholder-gray-500"
                    value={devWallet}
                    disabled
                  />

                  <details className="dropdown w-full" ref={detailsRef}>
                    <summary
                      className={`btn w-full justify-between rounded-lg border border-config-input-border
                        bg-config-input-bg font-normal text-white hover:border-custom-pink hover:bg-config-input-bg ${
                        (isFetchingTokens || !devWallet) && "btn-disabled" }`}
                    >
                      <span className="truncate">
                        {tokenAddress
                          ? `${tokenName} (${tokenAddress.slice(0, 4)}...${tokenAddress.slice(-4)})`
                          : isFetchingTokens
                            ? "Loading your tokens..."
                            : devWallet && createdTokens.length > 0
                              ? "Select your token"
                              : devWallet
                                ? "No tokens found for this wallet."
                                : "Connect wallet to see your tokens"}
                      </span>
                      <FaChevronDown className="text-gray-400" />
                    </summary>

                    <ul
                      className="w-fill dropdown-content z-[1] mt-2 flex max-h-60 w-full flex-col space-y-2
                        overflow-y-auto rounded-lg border border-custom-pink bg-black p-2 text-sm shadow"
                    >
                      {createdTokens.length > 0 ? (
                        createdTokens.map((token) => (
                          <li key={token.id}>
                            <a
                              onClick={() => handleTokenSelect(token)}
                              className={`block rounded-lg border bg-config-input-bg p-3 transition-colors
                                hover:border-custom-pink/70 ${
                                token.id === tokenAddress && createdTokens.length > 1
                                    ? "border-custom-pink bg-custom-pink/20"
                                    : "border-config-input-border"
                                }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-medium text-white">{token.name}</span>
                                {token.id === tokenAddress && createdTokens.length > 1 && (
                                  <FaCheck className="text-custom-pink" />
                                )}
                              </div>
                              <p className="mt-1 text-xs text-gray-400">{token.id}</p>
                            </a>
                          </li>
                        ))
                      ) : (
                        <li className="p-3 text-center text-gray-400">No tokens found</li>
                      )}
                    </ul>
                  </details>
                </div>
              </div>

              <div>
                <h2 className="mb-4 text-xl font-semibold text-white">2. Choose Color & Style</h2>
                <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {colorPresetOptions.map((preset) => (
                    <button
                      key={preset.id}
                      className={`text-md group btn relative h-16 flex-1 rounded-lg border bg-config-input-bg
                        font-semibold normal-case text-white hover:border-custom-pink/70 ${
                        preset.id === selectedColorPresetId
                            ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                            : "border-config-input-border hover:bg-custom-pink/10"
                        }`}
                      onClick={() => setSelectedColorPresetId(preset.id)}
                    >
                      {preset.name}
                      {preset.id === selectedColorPresetId && (
                        <div
                          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full
                            bg-custom-pink p-0.5 text-xs text-white"
                        >
                          <FaCheck />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
                <div className="form-control">
                  <label className="flex cursor-pointer items-center space-x-2">
                    <input
                      type="checkbox"
                      className="checkbox-custom-pink checkbox checkbox-sm border border-config-input-border"
                      checked={addBackgroundOpacity}
                      onChange={(e) => setAddBackgroundOpacity(e.target.checked)}
                    />
                    <span className="text-sm text-white">Add background opacity</span>
                  </label>
                </div>
              </div>
            </div>

            <div
              className="order-1 mt-6 grid w-full grid-cols-1 gap-6 md:grid-cols-2 md:gap-10 xl:sticky xl:top-8
                xl:order-2 xl:col-span-1 xl:mt-0 xl:flex xl:flex-col xl:gap-4"
            >
              <PreviewCard title="Preview">
                <div
                  className="relative mx-auto flex aspect-square w-full max-w-xs items-center justify-center
                    overflow-hidden rounded-lg border-2 border-custom-pink p-4"
                  style={{
                    minHeight: "200px",
                    backgroundColor: addBackgroundOpacity ? "rgba(255, 255, 255, 1)" : selectedPreset?.previewBoxBG,
                  }}
                >
                  {addBackgroundOpacity && isDonationVisible && <div id="widgetBackgroundOpacityOverlay" />}
                  <div className="relative z-10 flex w-full flex-col items-center justify-center text-center">
                    <DonationCardPreview
                      {...currentDonation}
                      colorPreset={selectedColorPresetId}
                      isVisible={isDonationVisible}
                    />
                  </div>
                </div>
              </PreviewCard>

              <div className="flex flex-col gap-6 xl:gap-4">
                <WidgetUrlSection
                  title="1. Donation Widget URL (for streaming)"
                  generatedUrl={generatedWidgetUrl}
                  copyButtonText={copyWidgetUrlButtonText}
                  onCopy={() => handleCopyToClipboard(generatedWidgetUrl, setCopyWidgetUrlButtonText)}
                />
                <WidgetUrlSection
                  title="2. Donate Me Page URL (for sharing)"
                  generatedUrl={generatedDonateMeUrl}
                  copyButtonText={copyDonateMeUrlButtonText}
                  onCopy={() => handleCopyToClipboard(generatedDonateMeUrl, setCopyDonateMeUrlButtonText)}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
