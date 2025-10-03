import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCheck } from "react-icons/fa";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";
import { SubathonColorPresetName, subathonColorPresets } from "../../constants/color";

const subathonColorPresetOptions = Object.entries(subathonColorPresets).map(([id, preset]) => ({
  id: id as SubathonColorPresetName,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  ...preset,
}));

export const Subathon = () => {
  const [tokenAddress, setTokenAddress] = useState("");
  const [initialHours, setInitialHours] = useState("");
  const [initialMinutes, setInitialMinutes] = useState("");
  const [initialSeconds, setInitialSeconds] = useState("");
  const [secondsPerSolBuy, setSecondsPerSolBuy] = useState("");
  const [secondsPerSolSell, setSecondsPerSolSell] = useState("0");
  const [minBuy, setMinBuy] = useState("0");

  const [selectedColorPresetId, setSelectedColorPresetId] = useState<SubathonColorPresetName>("light");
  const [addBackgroundOpacity, setAddBackgroundOpacity] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState("Complete the configuration to generate the widget link.");
  const [copyButtonText, setCopyButtonText] = useState("📋 Copy");

  const validateInputs = useCallback(() => {
    const messages: string[] = [];
    if (!tokenAddress.trim()) {
      messages.push("Token address is required.");
    }

    const hours = parseInt(initialHours.trim() || "0", 10);
    const minutes = parseInt(initialMinutes.trim() || "0", 10);
    const seconds = parseInt(initialSeconds.trim() || "0", 10);

    if (isNaN(hours) || isNaN(minutes) || isNaN(seconds) || hours < 0 || minutes < 0 || seconds < 0) {
      messages.push("All time values must be valid, non-negative numbers.");
    } else if (hours === 0 && minutes === 0 && seconds === 0) {
      messages.push("Initial duration must be greater than 0 seconds.");
    }

    const perSolBuy = parseFloat(secondsPerSolBuy.trim());
    if (isNaN(perSolBuy) || perSolBuy < 0) {
      messages.push("Seconds per SOL buy must be a non-negative number.");
    }

    if (secondsPerSolSell.trim() !== "") {
      const perSolSell = parseFloat(secondsPerSolSell.trim());
      if (isNaN(perSolSell) || perSolSell < 0) {
        messages.push("If set, seconds per sell must be a non-negative number.");
      }
    }

    if (minBuy.trim() !== "") {
      const min = parseFloat(minBuy.trim());
      if (isNaN(min) || min < 0) {
        messages.push("If set, minimum transaction value must be a non-negative number.");
      }
    }

    return {
      isValid: messages.length === 0,
      errorMessages: messages,
    };
  }, [tokenAddress, initialHours, initialMinutes, initialSeconds, secondsPerSolBuy, secondsPerSolSell, minBuy]);

  useEffect(() => {
    const { isValid, errorMessages } = validateInputs();
    const canGenerateUrl = tokenAddress.trim() && isValid;

    if (canGenerateUrl) {
      const baseUrl = "https://www.streamdotfun.com/widget/subathon";
      const params = new URLSearchParams();
      params.set("token", tokenAddress);
      params.set("initialHours", initialHours.trim() || "0");
      params.set("initialMinutes", initialMinutes.trim() || "0");
      params.set("initialSeconds", initialSeconds.trim() || "0");
      params.set("secondsPerSolBuy", secondsPerSolBuy.trim());
      params.set("secondsPerSolSell", secondsPerSolSell.trim() || "0");
      params.set("minBuy", minBuy.trim() || "0");
      params.set("colorPreset", selectedColorPresetId);
      params.set("bgOpacity", String(addBackgroundOpacity));

      setGeneratedUrl(`${baseUrl}?${params.toString()}`);
    } else {
      let message = "Complete the configuration to generate the widget link.";
      if (!tokenAddress.trim()) {
        message = "Enter the token address.";
      } else if (!isValid) {
        message = errorMessages[0] || "Please fix input errors.";
      }
      setGeneratedUrl(message);
    }
  }, [
    tokenAddress,
    initialHours,
    initialMinutes,
    initialSeconds,
    secondsPerSolBuy,
    secondsPerSolSell,
    minBuy,
    selectedColorPresetId,
    addBackgroundOpacity,
    validateInputs,
  ]);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopyButtonText("✅ Copied!");
      setTimeout(() => setCopyButtonText("📋 Copy"), 2000);
    } catch (err) {
      console.error("Failed to copy: ", err);
      setCopyButtonText("Error");
    }
  };

  const { validation } = useMemo(() => ({ validation: validateInputs() }), [validateInputs]);
  const selectedPreset = subathonColorPresets[selectedColorPresetId];

  return (
    <div
      className="container mx-auto mb-24 flex max-w-7xl flex-col items-start p-4 pt-8 lg:p-8 lg:pt-12 2xl:grid
        2xl:grid-cols-3 2xl:gap-x-10"
    >
      <div
        className="form-section order-2 mt-6 w-full space-y-8 rounded-xl border border-config-form-border
          bg-config-form-bg p-6 shadow-xl lg:mt-10 lg:p-8 2xl:order-1 2xl:col-span-2 2xl:mt-0"
      >
        <h1 className="text-center text-3xl font-bold text-white">Subathon Timer Widget Configuration</h1>
        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">1. Enter Token's CA</h2>
          <div className="form-control w-full">
            <input
              type="text"
              id="tokenAddress"
              placeholder="e.g., 9hAv86Yo..."
              className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={tokenAddress}
              onChange={(e) => setTokenAddress(e.target.value)}
            />
            {!validation.isValid && validation.errorMessages.some((m) => m.includes("Token address")) && (
              <label className="label">
                <span className="label-text-alt ml-2 text-base text-rose-500">
                  {validation.errorMessages.find((m) => m.includes("Token address"))}
                </span>
              </label>
            )}
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">2. Set Initial Timer Duration</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="form-control w-full">
              <label className="label">
                <span className="label-text text-white">Hours</span>
              </label>
              <input
                type="text"
                id="initialHours"
                placeholder="e.g., 12"
                className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={initialHours}
                onChange={(e) => setInitialHours(e.target.value)}
              />
            </div>
            <div className="form-control w-full">
              <label className="label">
                <span className="label-text text-white">Minutes</span>
              </label>
              <input
                type="text"
                id="initialMinutes"
                placeholder="e.g., 30"
                className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={initialMinutes}
                onChange={(e) => setInitialMinutes(e.target.value)}
              />
            </div>
            <div className="form-control w-full">
              <label className="label">
                <span className="label-text text-white">Seconds</span>
              </label>
              <input
                type="text"
                id="initialSeconds"
                placeholder="e.g., 0"
                className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={initialSeconds}
                onChange={(e) => setInitialSeconds(e.target.value)}
              />
            </div>
          </div>
          {!validation.isValid && validation.errorMessages.some((m) => m.includes("duration")) && (
            <label className="label">
              <span className="label-text-alt ml-2 text-base text-rose-500">
                {validation.errorMessages.find((m) => m.includes("duration"))}
              </span>
            </label>
          )}
          <p className="ml-1 mt-2 text-xs text-config-help-text">
            Set the starting time for the subathon timer. At least one field must be greater than 0.
          </p>
        </div>

        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">3. Set Time Added per Buy</h2>
          <div className="form-control w-full">
            <label className="label">
              <span className="label-text text-white">Seconds added per 1 SOL buy</span>
            </label>
            <input
              type="text"
              id="secondsPerSolBuy"
              placeholder="e.g., 60"
              className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={secondsPerSolBuy}
              onChange={(e) => setSecondsPerSolBuy(e.target.value)}
            />
            {!validation.isValid && validation.errorMessages.some((m) => m.includes("buy")) && (
              <label className="label">
                <span className="label-text-alt ml-2 text-base text-rose-500">
                  {validation.errorMessages.find((m) => m.includes("buy"))}
                </span>
              </label>
            )}
            <p className="ml-1 mt-2 text-xs text-config-help-text">
              Specify how many seconds to add to the timer for each 1 SOL worth of tokens purchased.
            </p>
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">4. Set Time Removed per Sell</h2>
          <div className="form-control w-full">
            <label className="label">
              <span className="label-text text-white">Seconds removed per 1 SOL sell</span>
            </label>
            <input
              type="text"
              id="secondsPerSolSell"
              placeholder="e.g., 30"
              className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={secondsPerSolSell}
              onChange={(e) => setSecondsPerSolSell(e.target.value)}
            />
            {!validation.isValid && validation.errorMessages.some((m) => m.includes("sell")) && (
              <label className="label">
                <span className="label-text-alt ml-2 text-base text-rose-500">
                  {validation.errorMessages.find((m) => m.includes("sell"))}
                </span>
              </label>
            )}
            <p className="ml-1 mt-2 text-xs text-config-help-text">
              Specify how many seconds to remove from the timer for each 1 SOL worth of tokens sold. Leave blank or set
              to 0 if sells should not affect the timer.
            </p>
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">5. Set Minimum Transaction Value</h2>
          <div className="form-control w-full">
            <label className="label">
              <span className="label-text text-white">Minimum SOL transaction to affect timer</span>
            </label>
            <input
              type="text"
              id="minBuy"
              placeholder="e.g., 0.1"
              className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={minBuy}
              onChange={(e) => setMinBuy(e.target.value)}
            />
            {!validation.isValid && validation.errorMessages.some((m) => m.includes("minimum")) && (
              <label className="label">
                <span className="label-text-alt ml-2 text-base text-rose-500">
                  {validation.errorMessages.find((m) => m.includes("minimum"))}
                </span>
              </label>
            )}
            <p className="ml-1 mt-2 text-xs text-config-help-text">
              Only buys and sells greater than or equal to this SOL value will affect the timer. Leave blank or set to 0
              to include all transactions.
            </p>
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">6. Choose Color & Style</h2>
          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {subathonColorPresetOptions.map((preset) => (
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
                    className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full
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
        className="order-1 mt-6 grid w-full grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10 2xl:sticky 2xl:top-8 2xl:order-2
          2xl:col-span-1 2xl:mt-0 2xl:flex 2xl:flex-col 2xl:gap-4"
      >
        <PreviewCard title="Preview">
          <SubathonPreview
            selectedPreset={selectedPreset}
            addBackgroundOpacity={addBackgroundOpacity}
            initialHours={initialHours}
            initialMinutes={initialMinutes}
            initialSeconds={initialSeconds}
            secondsPerSolBuy={secondsPerSolBuy}
            secondsPerSolSell={secondsPerSolSell}
          />
        </PreviewCard>

        <WidgetUrlSection generatedUrl={generatedUrl} copyButtonText={copyButtonText} onCopy={copyToClipboard} />
      </div>
    </div>
  );
};

type SubathonPreviewProps = {
  selectedPreset: {
    titleText: string;
    timerText: string;
    previewBoxBG: string;
  };
  addBackgroundOpacity: boolean;
  initialHours: string;
  initialMinutes: string;
  initialSeconds: string;
  secondsPerSolBuy: string;
  secondsPerSolSell: string;
};

const SubathonPreview = ({
  selectedPreset,
  addBackgroundOpacity,
  initialHours,
  initialMinutes,
  initialSeconds,
  secondsPerSolBuy,
  secondsPerSolSell,
}: SubathonPreviewProps) => {
  const [time, setTime] = useState("00:00:00");

  useEffect(() => {
    const h = parseInt(initialHours.trim() || "0", 10);
    const m = parseInt(initialMinutes.trim() || "0", 10);
    const s = parseInt(initialSeconds.trim() || "0", 10);
    let totalSeconds = h * 3600 + m * 60 + s;

    if (totalSeconds <= 0) {
      setTime("00:00:00");
      return;
    }

    const interval = setInterval(() => {
      if (totalSeconds <= 0) {
        clearInterval(interval);
        setTime("00:00:00");
        return;
      }
      totalSeconds--;
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      setTime(
        `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [initialHours, initialMinutes, initialSeconds]);

  return (
    <div
      className="relative mx-auto flex aspect-square w-full max-w-xs flex-col items-center justify-center rounded-lg
        border-2 border-custom-pink p-4"
      style={{
        minHeight: "200px",
        backgroundColor: addBackgroundOpacity ? "rgba(255, 255, 255, 1)" : selectedPreset?.previewBoxBG,
      }}
    >
      {addBackgroundOpacity && (
        <div
          className="absolute left-0 top-0 h-full w-full bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url("/images/opaque-background.png")`, zIndex: 5 }}
        />
      )}
      <div className="relative z-10 flex w-full flex-col items-center justify-center space-y-2 text-center">
        <div className="text-xl font-semibold uppercase tracking-wider" style={{ color: selectedPreset.titleText }}>
          Time Left
        </div>
        <div className="font-mono text-5xl font-bold tracking-tight" style={{ color: selectedPreset.timerText }}>
          {time}
        </div>
        {secondsPerSolBuy.trim() && (
          <div className="mt-1 text-base font-semibold opacity-80" style={{ color: selectedPreset.titleText }}>
            +{secondsPerSolBuy}s per 1 SOL buy
          </div>
        )}
        {secondsPerSolSell.trim() && parseFloat(secondsPerSolSell) > 0 && (
          <div className="text-base font-semibold opacity-80" style={{ color: selectedPreset.titleText }}>
            -{secondsPerSolSell}s per 1 SOL sell
          </div>
        )}
      </div>
    </div>
  );
};
