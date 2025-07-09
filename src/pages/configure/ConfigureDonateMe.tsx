import { useCallback, useEffect, useState } from "react";
import { FaCheck } from "react-icons/fa";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";
import { DonationCardPreview } from "../../components/widget-cards/DonationCardPreview";
import { buyBotColorPresets, type ColorPresetName } from "../../constants/color";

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

export const ConfigureDonateMe = () => {
  const [devWallet, setDevWallet] = useState("");
  const [tokenAddress, setTokenAddress] = useState("");
  const [tokenName, setTokenName] = useState("");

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

  const [currentDonation, setCurrentDonation] = useState(DUMMY_DONATIONS[0]);
  const [isDonationVisible, setIsDonationVisible] = useState(false);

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

      const donateMeUrlParams = new URLSearchParams();
      donateMeUrlParams.set("devWallet", devWallet);
      donateMeUrlParams.set("token", tokenAddress);
      if (tokenName.trim()) {
        donateMeUrlParams.set("tokenName", tokenName);
      }
      setGeneratedDonateMeUrl(`https://www.streamdotfun.com/donate-me?${donateMeUrlParams.toString()}`);
    } else {
      const message = errorMessages[0] || "Complete the configuration to generate the links.";
      setGeneratedWidgetUrl(message);
      setGeneratedDonateMeUrl(message);
    }
  }, [devWallet, tokenAddress, tokenName, selectedColorPresetId, addBackgroundOpacity, validateInputs]);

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
    <div
      className="container mx-auto flex max-w-7xl flex-col items-start p-4 pt-8 md:p-8 md:pt-12 xl:grid xl:grid-cols-3
        xl:gap-x-10"
    >
      <div
        className="form-section order-2 mt-6 w-full space-y-8 rounded-xl border border-config-form-border
          bg-config-form-bg p-6 shadow-xl md:mt-10 md:p-8 xl:order-1 xl:col-span-2 xl:mt-0"
      >
        <h1 className="text-center text-3xl font-bold text-white">Donation Widget Configuration</h1>

        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">1. Configure Your Details</h2>
          <p className="mb-4 mt-3 text-xs text-config-help-text">
            Enter your wallet address for receiving donations and your token's details. These will be used to generate
            your unique donation links.
          </p>
          <div className="space-y-4">
            <input
              type="text"
              placeholder="Your receiving wallet address"
              className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={devWallet}
              onChange={(e) => setDevWallet(e.target.value)}
            />
            <input
              type="text"
              placeholder="Your token's contract address (CA)"
              className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={tokenAddress}
              onChange={(e) => setTokenAddress(e.target.value)}
            />
            <input
              type="text"
              placeholder="Your token's name (e.g., MyCoolToken)"
              className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
            />
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">2. Choose Color & Style</h2>
          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {colorPresetOptions.map((preset) => (
              <button
                key={preset.id}
                className={`text-md group btn relative h-16 flex-1 rounded-lg border bg-config-input-bg font-semibold
                normal-case text-white hover:border-custom-pink/70 ${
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
        className="order-1 mt-6 grid w-full grid-cols-1 gap-6 md:grid-cols-2 md:gap-10 xl:sticky xl:top-8 xl:order-2
          xl:col-span-1 xl:mt-0 xl:flex xl:flex-col xl:gap-4"
      >
        <PreviewCard title="Preview">
          <div
            className="relative mx-auto flex aspect-square w-full max-w-xs items-center justify-center overflow-hidden
              rounded-lg border-2 border-custom-pink p-4"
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
    </div>
  );
};
