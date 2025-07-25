import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCheck } from "react-icons/fa";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";
import { ColorPresetName, marketCapColorPresets } from "../../constants/color";
import { formatCurrency } from "../../utils/currency";

const marketCapColorPresetOptions = Object.entries(marketCapColorPresets).map(([id, preset]) => ({
  id: id as ColorPresetName,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  ...preset,
}));

type MarketCapGoal = {
  value: string;
  text: string;
};

export const MarketCap = () => {
  const [tokenAddress, setTokenAddress] = useState("");
  const [goals, setGoals] = useState<MarketCapGoal[]>([
    { value: "", text: "" },
    { value: "", text: "" },
    { value: "", text: "" },
  ]);

  const [selectedColorPresetId, setSelectedColorPresetId] = useState<ColorPresetName>("light");
  const [addBackgroundOpacity, setAddBackgroundOpacity] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState("Complete the configuration to generate the widget link.");
  const [copyButtonText, setCopyButtonText] = useState("📋 Copy");

  const handleGoalChange = (index: number, field: keyof MarketCapGoal, value: string) => {
    const newGoals = [...goals];
    newGoals[index][field] = value;
    setGoals(newGoals);
  };

  const validateInputs = useCallback(() => {
    const messages: string[] = [];

    const goalValues: (number | null)[] = goals.map((g) => {
      if (g.value.trim() === "") return null;
      const val = parseFloat(g.value.replace(/[^\d.-]/g, ""));
      return isNaN(val) ? null : val;
    });

    for (let i = 0; i < 3; i++) {
      if (goals[i].value.trim() !== "" && (goalValues[i] === null || (goalValues[i] ?? 0) <= 0)) {
        messages.push(`Goal ${i + 1} must be a positive number.`);
      }
    }

    if (goalValues[1] !== null && goalValues[0] === null) {
      messages.push("Goal 1 must be set to use Goal 2.");
    }
    if (goalValues[2] !== null && (goalValues[0] === null || goalValues[1] === null)) {
      messages.push("Goal 1 & 2 must be set to use Goal 3.");
    }
    if (goalValues[0] !== null && goalValues[1] !== null && goalValues[1] <= goalValues[0]) {
      messages.push("Goal 2 must be > Goal 1.");
    }
    if (goalValues[1] !== null && goalValues[2] !== null && goalValues[2] <= goalValues[1]) {
      messages.push("Goal 3 must be > Goal 2.");
    }

    return {
      isValid: messages.length === 0,
      errorMessages: messages,
    };
  }, [goals]);

  const validation = useMemo(() => validateInputs(), [validateInputs]);

  useEffect(() => {
    const { isValid, errorMessages } = validation;
    const canGenerateUrl = tokenAddress.trim() && isValid;

    if (canGenerateUrl) {
      const baseUrl = "https://www.streamdotfun.com/widget/market-cap";
      const params = new URLSearchParams();
      params.set("token", tokenAddress);

      goals.forEach((goal, i) => {
        const goalVal = parseFloat(goal.value.replace(/[^\d.-]/g, ""));
        if (!isNaN(goalVal) && goalVal > 0) {
          params.set(`capGoal${i + 1}`, String(goalVal));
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
  }, [tokenAddress, goals, selectedColorPresetId, addBackgroundOpacity, validation]);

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

  const previewData = useMemo(() => {
    const validGoals = goals
      .map((g, i) => ({
        value: parseFloat(g.value.replace(/[^\d.-]/g, "")),
        text: g.text,
        index: i,
      }))
      .filter((g) => !isNaN(g.value) && g.value > 0);

    let exampleMarketCap = 250000;
    if (validGoals.length > 0) {
      if (validGoals.length > 1 && validGoals[0].value < validGoals[1].value) {
        exampleMarketCap = validGoals[0].value + (validGoals[1].value - validGoals[0].value) * 0.5;
      } else {
        exampleMarketCap = validGoals[0].value * 0.5;
      }
    }

    const formattedMarketCap = formatCurrency(exampleMarketCap);
    let nextGoal: { value: number; text: string } | null = null;
    let progress = 0;
    let allGoalsReached = false;

    for (const goal of validGoals) {
      if (exampleMarketCap < goal.value && !nextGoal) {
        nextGoal = goal;
      }
    }

    if (nextGoal) {
      const rawPercentage = (exampleMarketCap / nextGoal.value) * 100;
      progress = Math.max(0, Math.min(rawPercentage, 100));
    } else if (validGoals.length > 0) {
      allGoalsReached = true;
      progress = 100;
    }

    return {
      formattedMarketCap,
      validGoals,
      exampleMarketCap,
      progress,
      allGoalsReached,
      formatCurrency,
    };
  }, [goals]);

  const selectedPreset = marketCapColorPresets[selectedColorPresetId];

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
          <h1 className="text-center text-3xl font-bold text-white">Market Cap Widget Configuration</h1>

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
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-xl font-semibold text-white">2. Set Market Cap Goals (USD)</h2>
            <p className="mb-4 mt-3 text-xs text-config-help-text">
              Set up to three market capitalization goals and optional custom text for each. Higher tier goals must be
              greater than lower ones.
            </p>
            <div className="space-y-4">
              {goals.map((goal, index) => (
                <div key={index}>
                  <div className="flex items-center space-x-4">
                    <input
                      type="text"
                      placeholder={`Market cap goal ${index + 1}`}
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
              {!validation.isValid && validation.errorMessages.find((m) => m.toLowerCase().includes("goal")) && (
                <label className="label">
                  <span className="label-text-alt ml-2 text-base text-rose-500">
                    {validation.errorMessages.find((m) => m.toLowerCase().includes("goal"))}
                  </span>
                </label>
              )}
            </div>
          </div>

          <div>
            <h2 className="mb-4 text-xl font-semibold text-white">3. Choose Color & Style</h2>
            <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {marketCapColorPresetOptions.map((preset) => (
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
            <div
              className="relative mx-auto flex aspect-square w-full max-w-xs flex-col items-center justify-center
                rounded-lg border-2 border-custom-pink p-4"
              style={{
                minHeight: "200px",
                backgroundColor: addBackgroundOpacity ? "rgba(255, 255, 255, 1)" : selectedPreset?.previewBoxBG,
              }}
            >
              {addBackgroundOpacity && <div id="widgetBackgroundOpacityOverlay" />}
              <div className="relative z-10 flex w-full flex-col items-center justify-center space-y-4 text-center">
                <div
                  className="block text-2xl font-bold leading-tight"
                  style={{ color: selectedPreset?.marketCapText }}
                >
                  Market Cap: ${previewData.formattedMarketCap}
                </div>

                <div className="space-y-1 text-base">
                  {previewData.validGoals.map((goal) => {
                    const isReached = previewData.exampleMarketCap >= goal.value;
                    return (
                      <div
                        key={goal.index}
                        className="font-semibold"
                        style={{
                          color: isReached ? selectedPreset?.goalReachedText : selectedPreset?.goalText,
                          textDecoration: isReached ? "line-through" : "none",
                        }}
                      >
                        ${previewData.formatCurrency(goal.value)} - {goal.text || `Market cap goal ${goal.index + 1}`}
                      </div>
                    );
                  })}
                </div>

                {previewData.validGoals.length > 0 && (
                  <div className="flex w-full flex-col items-center justify-center">
                    <div
                      className="my-1 h-3 w-[70%] overflow-hidden rounded-full"
                      style={{ backgroundColor: "#e5e7eb" }}
                    >
                      <div
                        className="flex h-full items-center justify-center rounded-full transition-all duration-500
                          ease-in-out"
                        style={{
                          width: `${previewData.progress}%`,
                          backgroundColor: selectedPreset?.progressBarFill,
                        }}
                      ></div>
                    </div>
                    <span
                      className="mt-1 block text-lg font-semibold"
                      style={{ color: selectedPreset?.progressPercentText }}
                    >
                      {previewData.allGoalsReached ? "All Goals Reached!" : `${previewData.progress.toFixed(0)}%`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </PreviewCard>

          <WidgetUrlSection generatedUrl={generatedUrl} copyButtonText={copyButtonText} onCopy={copyToClipboard} />
        </div>
      </div>
    </>
  );
};
