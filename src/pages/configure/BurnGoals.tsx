import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCheck } from "react-icons/fa";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";
import { TokenBurnColorPresetName, tokenBurnColorPresets } from "../../constants/color";
import { formatNumber } from "../../utils/currency";
import { checkboxCheckedSvg, checkboxEmptySvg } from "../../constants/svg";

const tokenBurnColorPresetOptions = Object.entries(tokenBurnColorPresets).map(([id, preset]) => ({
  id: id as TokenBurnColorPresetName,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  ...preset,
}));

type BurnGoal = {
  value: string;
  text: string;
};

const MAX_GOALS = 5;

export const BurnGoals = () => {
  const [tokenAddress, setTokenAddress] = useState("");
  const [initialValue, setInitialValue] = useState("");
  const [initialAmountBurned, setInitialAmountBurned] = useState("");
  const [goals, setGoals] = useState<BurnGoal[]>(() => Array(MAX_GOALS).fill({ value: "", text: "" }));

  const [selectedColorPresetId, setSelectedColorPresetId] = useState<TokenBurnColorPresetName>("light");
  const [addBackgroundOpacity, setAddBackgroundOpacity] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState("Complete the configuration to generate the widget link.");
  const [copyButtonText, setCopyButtonText] = useState("📋 Copy");
  const [initialAmountBurnedHelpText, setInitialAmountBurnedHelpText] = useState("");

  const handleGoalChange = (index: number, field: keyof BurnGoal, value: string) => {
    const newGoals = goals.map((g, i) => (i === index ? { ...g, [field]: value } : g));
    setGoals(newGoals);
  };

  const validateInputs = useCallback(() => {
    const messages: string[] = [];
    if (!tokenAddress.trim()) {
      messages.push("Token address is required.");
    }

    if (initialValue.trim()) {
      const val = parseFloat(initialValue.replace(/[^\d.-]/g, ""));
      if (isNaN(val) || val < 0) {
        messages.push("Initial value must be a non-negative number.");
      }
    }

    if (initialAmountBurned.trim()) {
      const val = parseFloat(initialAmountBurned.replace(/[^\d.-]/g, ""));
      if (isNaN(val) || val < 0) {
        messages.push("Initial amount burnt must be a non-negative number.");
      }
    }

    const goalValues: (number | null)[] = goals.map((g) => {
      if (g.value.trim() === "") return null;
      const val = parseFloat(g.value.replace(/[^\d.-]/g, ""));
      return isNaN(val) ? null : val;
    });

    const customTextValues = goals.map((g) => g.text.trim());

    for (let i = 0; i < MAX_GOALS; i++) {
      if (goals[i].value.trim() !== "" && (goalValues[i] === null || (goalValues[i] ?? 0) <= 0)) {
        messages.push(`Goal ${i + 1} must be a positive number.`);
      }
    }

    for (let i = 1; i < MAX_GOALS; i++) {
      if (goalValues[i] !== null && goalValues[i - 1] === null) {
        messages.push(`Goal ${i} must be set to use Goal ${i + 1}.`);
      }
      if (goalValues[i] !== null && goalValues[i - 1] !== null && goalValues[i]! <= goalValues[i - 1]!) {
        messages.push(`Goal ${i + 1} must be greater than Goal ${i}.`);
      }
    }

    const hasAnyCustomText = customTextValues.some((text) => text !== "");
    if (hasAnyCustomText) {
      for (let i = 0; i < MAX_GOALS; i++) {
        if (goalValues[i] !== null && customTextValues[i] === "") {
          messages.push(`If any custom text is set, all goals must have one. Check goal ${i + 1}.`);
        }
      }
    }

    return {
      isValid: messages.length === 0,
      errorMessages: messages,
    };
  }, [tokenAddress, initialValue, initialAmountBurned, goals]);

  useEffect(() => {
    const { isValid, errorMessages } = validateInputs();
    const canGenerateUrl = tokenAddress.trim() && isValid;

    if (canGenerateUrl) {
      const baseUrl = "https://www.streamdotfun.com/widget/burn";
      const params = new URLSearchParams();
      params.set("token", tokenAddress);

      if (initialValue.trim()) {
        const val = parseFloat(initialValue.replace(/[^\d.-]/g, ""));
        if (!isNaN(val) && val >= 0) {
          params.set("initialValue", String(val));
        }
      }

      if (initialAmountBurned.trim()) {
        const val = parseFloat(initialAmountBurned.replace(/[^\d.-]/g, ""));
        if (!isNaN(val) && val >= 0) {
          params.set("initialAmountBurned", String(val));
        }
      }

      goals.forEach((goal, i) => {
        const goalVal = parseFloat(goal.value.replace(/[^\d.-]/g, ""));
        if (!isNaN(goalVal) && goalVal > 0) {
          params.set(`burnGoal${i + 1}`, String(goalVal));
          if (goal.text.trim()) {
            params.set(`customText${i + 1}`, goal.text.trim());
          }
        }
      });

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
    goals,
    initialValue,
    initialAmountBurned,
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

  const fetchInitialBurnAmount = useCallback(async () => {
    if (!tokenAddress) {
      setInitialAmountBurnedHelpText("");
      return;
    }
    setInitialAmountBurnedHelpText("Fetching current burn amount...");

    try {
      const response = await fetch(`https://api.streamdotfun.com/v1/v1/token-info/token-supply/${tokenAddress}`);
      const data = await response.json();
      if (response.ok && data.result && data.result.value && typeof data.result.value.uiAmountString !== "undefined") {
        const currentSupply = parseFloat(data.result.value.uiAmountString);
        const initialSupply = 1_000_000_000;
        const currentBurnAmount = initialSupply - currentSupply;
        setInitialAmountBurned(currentBurnAmount.toFixed(0));
        setInitialAmountBurnedHelpText(
          `Auto-filled as ${currentBurnAmount.toLocaleString(undefined, {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          })} - this amount will be excluded from your burn tracker. You can adjust it if needed.`,
        );
      } else {
        setInitialAmountBurnedHelpText("Could not auto-fill burn amount. Please enter it manually.");
      }
    } catch (error) {
      console.error("Failed to fetch initial burn amount:", error);
      setInitialAmountBurnedHelpText("Error fetching burn amount. Please enter it manually.");
    }
  }, [tokenAddress]);

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchInitialBurnAmount();
    }, 500);

    return () => {
      clearTimeout(handler);
    };
  }, [tokenAddress, fetchInitialBurnAmount]);

  const { validation } = useMemo(() => ({ validation: validateInputs() }), [validateInputs]);

  return (
    <>
      <div
        className="container mx-auto mb-24 flex max-w-7xl flex-col items-start p-4 pt-8 lg:p-8 lg:pt-12 2xl:grid
          2xl:grid-cols-3 2xl:gap-x-10"
      >
        <div
          className="form-section order-2 mt-6 w-full space-y-8 rounded-xl border border-config-form-border
            bg-config-form-bg p-6 shadow-xl lg:mt-10 lg:p-8 2xl:order-1 2xl:col-span-2 2xl:mt-0"
        >
          <h1 className="text-center text-3xl font-bold text-white">Token Burn Widget Configuration</h1>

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
              {/* Basic error display */}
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
            <h2 className="mb-4 text-xl font-semibold text-white">2. Progress Bar Start Value (Optional)</h2>
            <div className="form-control w-full">
              <input
                type="text"
                placeholder="e.g., 500000"
                className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={initialValue}
                onChange={(e) => setInitialValue(e.target.value)}
              />
              {!validation.isValid && validation.errorMessages.some((m) => m.includes("Initial value")) && (
                <label className="label">
                  <span className="label-text-alt ml-2 text-base text-rose-500">
                    {validation.errorMessages.find((m) => m.includes("Initial value"))}
                  </span>
                </label>
              )}
            </div>
          </div>

          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">
              3. Amount of Previously Burned Tokens to Ignore (Optional)
            </h2>
            <div className="form-control w-full">
              <input
                type="text"
                placeholder="e.g., 1000000"
                className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                  placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                value={initialAmountBurned}
                onChange={(e) => setInitialAmountBurned(e.target.value)}
              />
              {initialAmountBurnedHelpText && (
                <label className="label">
                  <span className="label-text-alt ml-1 text-sm font-medium text-custom-pink">
                    {initialAmountBurnedHelpText}
                  </span>
                </label>
              )}
              {!validation.isValid && validation.errorMessages.some((m) => m.includes("Initial amount")) && (
                <label className="label">
                  <span className="label-text-alt ml-2 text-base text-rose-500">
                    {validation.errorMessages.find((m) => m.includes("Initial amount"))}
                  </span>
                </label>
              )}
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-xl font-semibold text-white">4. Set Token Burn Goals</h2>
            <p className="mb-4 mt-3 text-xs text-config-help-text">
              Set up to five token burn goals and optional custom text for each. Higher tier goals must be greater than
              lower ones.
            </p>
            <div className="space-y-4">
              {goals.map((goal, index) => (
                <div key={index}>
                  <div className="flex items-center space-x-4">
                    <input
                      type="text"
                      placeholder={`Burn goal ${index + 1}`}
                      className="input w-1/4 rounded-lg border border-config-input-border bg-config-input-bg text-white
                        placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                      value={goal.value}
                      onChange={(e) => handleGoalChange(index, "value", e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder={`Custom text ${index + 1}`}
                      className="input w-3/4 rounded-lg border border-config-input-border bg-config-input-bg text-white
                        placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
                      value={goal.text}
                      onChange={(e) => handleGoalChange(index, "text", e.target.value)}
                    />
                  </div>
                </div>
              ))}
              {!validation.isValid && validation.errorMessages.some((m) => m.toLowerCase().includes("goal")) && (
                <div className="label">
                  <span className="label-text-alt ml-2 text-base text-rose-500">
                    {validation.errorMessages.find((m) => m.toLowerCase().includes("goal"))}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">5. Choose Color & Style</h2>
            <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              {tokenBurnColorPresetOptions.map((preset) => (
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
          className="order-1 mt-6 grid w-full grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10 2xl:sticky 2xl:top-8
            2xl:order-2 2xl:col-span-1 2xl:mt-0 2xl:flex 2xl:flex-col 2xl:gap-4"
        >
          <PreviewCard title="Preview">
            <PreviewContent
              goals={goals}
              colorPresetId={selectedColorPresetId}
              addBackgroundOpacity={addBackgroundOpacity}
            />
          </PreviewCard>

          <WidgetUrlSection generatedUrl={generatedUrl} copyButtonText={copyButtonText} onCopy={copyToClipboard} />
        </div>
      </div>
    </>
  );
};

const SVG_SIZE = 48;

// A sub-component for the preview to contain its complex logic
const PreviewContent = ({
  goals,
  colorPresetId,
  addBackgroundOpacity,
}: {
  goals: BurnGoal[];
  colorPresetId: TokenBurnColorPresetName;
  addBackgroundOpacity: boolean;
}) => {
  const [previewStep, setPreviewStep] = useState(0);

  const previewData = useMemo(() => {
    const validGoals = goals
      .map((g, i) => ({
        value: parseFloat(g.value.replace(/[^\d.-]/g, "")),
        text: g.text,
        index: i,
      }))
      .filter((g) => !isNaN(g.value) && g.value > 0);

    const highestGoal = validGoals.reduce((max, goal) => (goal.value > max ? goal.value : max), 0) || 1000000;

    return { validGoals, highestGoal };
  }, [goals]);

  useEffect(() => {
    const animate = () => {
      setPreviewStep((prev) => (prev + 1) % 7);
    };
    const interval = setInterval(animate, 2000);
    return () => clearInterval(interval);
  }, []);

  const stepPercentage = previewStep / 6;
  const exampleBurnAmount = previewData.highestGoal * stepPercentage;

  const preset = tokenBurnColorPresets[colorPresetId];
  const isBasedd = colorPresetId === "basedd";
  const progress = Math.min((exampleBurnAmount / previewData.highestGoal) * 100, 100);

  const hasCustomTexts = useMemo(() => previewData.validGoals.some((g) => g.text), [previewData.validGoals]);

  const goalsList = (
    <div
      className={`text-base ${
        isBasedd
          ? `flex w-full ${hasCustomTexts ? "flex-col items-start space-y-2" : "flex-row items-start justify-between"}`
          : "space-y-1"
        }`}
    >
      {previewData.validGoals.map((goal) => {
        const isReached = exampleBurnAmount >= goal.value;
        if (isBasedd) {
          if (hasCustomTexts) {
            return (
              <div key={goal.index} className="flex w-full flex-col items-start">
                <div className="flex items-center space-x-2 text-left">
                  <div
                    className="flex-shrink-0"
                    dangerouslySetInnerHTML={{
                      __html: isReached ? checkboxCheckedSvg(SVG_SIZE) : checkboxEmptySvg(SVG_SIZE),
                    }}
                  />
                  <div
                    className="whitespace-normal break-words text-lg font-semibold"
                    style={{ color: preset.goalText }}
                  >
                    {goal.text}
                  </div>
                </div>
                <div
                  className="-mt-1 text-center text-sm font-semibold"
                  style={{ width: `${SVG_SIZE}px`, color: "#000000" }}
                >
                  {formatNumber(goal.value, 0)}
                </div>
              </div>
            );
          }
          return (
            <div key={goal.index} className="flex flex-col items-center">
              <div
                dangerouslySetInnerHTML={{
                  __html: isReached ? checkboxCheckedSvg(SVG_SIZE) : checkboxEmptySvg(SVG_SIZE),
                }}
              />
              <div className="-mt-1 text-sm font-semibold" style={{ color: "#000000" }}>
                {formatNumber(goal.value, 0)}
              </div>
            </div>
          );
        }
        return (
          <div
            key={goal.index}
            className="whitespace-normal break-words font-semibold"
            style={{
              color: isReached ? preset.goalReachedText : preset.goalText,
              textDecoration: isReached ? "line-through" : "none",
            }}
          >
            {formatNumber(goal.value, 0)} {goal.text && `- ${goal.text}`}
          </div>
        );
      })}
    </div>
  );

  const progressBar = previewData.validGoals.length > 0 && (
    <div className="flex w-full flex-col items-center justify-center">
      <div
        className={`my-1 overflow-hidden ${isBasedd ? "h-10 w-full" : "h-3 w-[70%] rounded-full"}`}
        style={{
          backgroundColor: isBasedd ? "#000000" : "#e5e7eb",
          border: isBasedd ? "2px solid #000000" : "none",
        }}
      >
        <div
          className={`h-full transition-all duration-500 ease-in-out ${
            isBasedd ? "flex items-center justify-end" : "flex items-center justify-center rounded-full" }`}
          style={{
            width: `${progress}%`,
            backgroundColor: preset.progressBarFill,
            position: isBasedd ? "relative" : "static",
            overflow: isBasedd ? "hidden" : "visible",
          }}
        >
          {isBasedd && (
            <img
              src="/images/BURN_text.png"
              className="h-8"
              style={{ imageRendering: "pixelated", width: "auto", maxWidth: "none" }}
              alt="Burn"
            />
          )}
        </div>
      </div>
      {!isBasedd && (
        <span className="mt-1 block text-lg font-semibold" style={{ color: preset.progressPercentText }}>
          {progress >= 100 ? "All Goals Reached!" : `${progress.toFixed(0)}%`}
        </span>
      )}
    </div>
  );

  return (
    <div
      className={`relative mx-auto flex w-full max-w-xs flex-col items-center justify-center rounded-lg border-2 p-4 ${
        isBasedd ? "aspect-auto" : "aspect-square" }`}
      style={{
        minHeight: isBasedd ? "auto" : "200px",
        fontFamily: isBasedd ? "Impact, sans-serif" : "inherit",
        borderColor: isBasedd ? "#000000" : "#af1f5a",
        backgroundColor: addBackgroundOpacity ? "rgba(255, 255, 255, 1)" : preset.previewBoxBG,
      }}
    >
      {addBackgroundOpacity && (
        <div
          className="absolute left-0 top-0 h-full w-full bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url("/images/opaque-background.png")`,
            zIndex: 5,
          }}
        />
      )}
      <div className="relative z-10 flex w-full flex-col items-center justify-center space-y-2 text-center">
        <div className="block text-2xl font-bold leading-tight" style={{ color: preset.tokenBurnText }}>
          {isBasedd
            ? `${formatNumber(exampleBurnAmount)} $BASEDD BURNT`
            : `Tokens Burnt: ${formatNumber(exampleBurnAmount)}`}
        </div>

        {isBasedd ? (
          <>
            {progressBar}
            {goalsList}
          </>
        ) : (
          <>
            {goalsList}
            {progressBar}
          </>
        )}
      </div>
    </div>
  );
};
