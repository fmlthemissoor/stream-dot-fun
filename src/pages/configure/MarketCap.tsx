import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCheck } from "react-icons/fa";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { SavedConfigsManager } from "../../components/configure/SavedConfigsManager";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";
import { ColorPresetName, marketCapColorPresets } from "../../constants/color";
import { AllFontStyles, FontStyleKey, FontStyleSettings } from "../../types/font-style";
import { SavedWidgetConfigData } from "../../types/saved-widget-config";
import { ColorOverrides, WidgetConfig } from "../../types/widget-config";
import { CustomStyleControls } from "../../components/configure/CustomStyleControls";
import { setFontStyleParams } from "../../utils/params";
import { MarketCapPreview } from "../../components/configure/MarketCapPreview";

const marketCapColorPresetOptions = Object.entries(marketCapColorPresets).map(([id, preset]) => ({
  id: id as ColorPresetName,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  ...preset,
}));

type MarketCapGoalInput = {
  value: string;
  text: string;
};

const initialFontStyle: FontStyleSettings = {
  family: "Arial",
  sizePx: undefined,
  weight: undefined, // Will use preset weight (700 for marketCap, 600 for goals/progress) when undefined
  italic: false,
  stroke: undefined, // undefined = disabled
  glow: undefined, // undefined = disabled
};

export const MarketCap = () => {
  const [tokenAddress, setTokenAddress] = useState("");
  const [goals, setGoals] = useState<MarketCapGoalInput[]>([
    { value: "", text: "" },
    { value: "", text: "" },
    { value: "", text: "" },
  ]);

  const [styleMode, setStyleMode] = useState<"presets" | "custom">("custom");
  const [selectedColorPresetId, setSelectedColorPresetId] = useState<ColorPresetName>("light");

  const [widgetConfig, setWidgetConfig] = useState<WidgetConfig>({
    alignment: "center",
    progressBar: {
      widthPercent: 70,
      thicknessPx: 17,
      borderRadiusPx: 12,
      percentPosition: "bottom-center",
    },
    spacing: {
      marketCapToGoalsPx: 0,
      goalsToProgressPx: 0,
    },
    addBackgroundOpacity: false,
  });

  const [fontStyles, setFontStyles] = useState<AllFontStyles>({
    marketCap: initialFontStyle,
    goals: initialFontStyle,
    progress: initialFontStyle,
  });

  // Custom color overrides (used in custom mode only)
  const [colorOverrides, setColorOverrides] = useState<Partial<ColorOverrides>>({});

  const [generatedUrl, setGeneratedUrl] = useState("Complete the configuration to generate the widget link.");
  const [copyButtonText, setCopyButtonText] = useState("📋 Copy");
  const [previewScale, setPreviewScale] = useState(1);

  const handleFontStyleChange = (key: FontStyleKey, value: FontStyleSettings) => {
    setFontStyles((prev) => ({ ...prev, [key]: value }));
  };

  const updateWidgetConfig = <K extends keyof WidgetConfig>(field: K, value: WidgetConfig[K]) => {
    setWidgetConfig((prev) => {
      const updated = { ...prev, [field]: value };
      // Auto-disable background opacity when alignment is not center in custom mode
      if (field === "alignment" && value !== "center" && styleMode === "custom" && prev.addBackgroundOpacity) {
        updated.addBackgroundOpacity = false;
      }
      return updated;
    });
  };

  const updateColorOverrides = <K extends keyof ColorOverrides>(field: K, value: ColorOverrides[K]) => {
    setColorOverrides((prev) => ({ ...prev, [field]: value }));
  };

  // Ensure explicit fonts when entering custom mode to match preset appearance
  const ensureDefaultFontsForCustom = useCallback(() => {
    setFontStyles((prev) => {
      const updatedStyles = { ...prev };
      // Initialize with preset-matching values (based on CSS rem values with 24px base)
      if (!updatedStyles.marketCap.family || updatedStyles.marketCap.family === "Arial") {
        updatedStyles.marketCap = {
          ...updatedStyles.marketCap,
          family: "Arial",
          sizePx: 45, // Matches CSS 1.875rem (1.875 * 24px)
          weight: 700, // Matches CSS font-weight: 700
        };
      }
      if (!updatedStyles.goals.family || updatedStyles.goals.family === "Arial") {
        updatedStyles.goals = {
          ...updatedStyles.goals,
          family: "Arial",
          sizePx: 27, // Matches CSS 1.125rem (1.125 * 24px)
          weight: 600, // Matches CSS font-weight: 600
        };
      }
      if (!updatedStyles.progress.family || updatedStyles.progress.family === "Arial") {
        updatedStyles.progress = {
          ...updatedStyles.progress,
          family: "Arial",
          sizePx: 27, // Matches CSS 1.125rem (1.125 * 24px)
          weight: 600, // Matches CSS font-weight: 600
        };
      }
      return updatedStyles;
    });
  }, []);

  // Initialize fonts on mount if in custom mode
  useEffect(() => {
    if (styleMode === "custom") {
      ensureDefaultFontsForCustom();
    }
  }, []);

  const handleGoalChange = (index: number, field: keyof MarketCapGoalInput, value: string) => {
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
      params.set("bgOpacity", String(widgetConfig.addBackgroundOpacity));

      // Only include alignment and custom colors when in custom mode
      if (styleMode === "custom") {
        params.set("align", widgetConfig.alignment);

        // Progress bar config
        params.set("pbw", String(widgetConfig.progressBar.widthPercent));
        params.set("pbt", String(widgetConfig.progressBar.thicknessPx));
        params.set("pbr", String(widgetConfig.progressBar.borderRadiusPx));
        params.set("ppp", widgetConfig.progressBar.percentPosition);

        // Spacing config
        params.set("smg", String(widgetConfig.spacing.marketCapToGoalsPx));
        params.set("sgp", String(widgetConfig.spacing.goalsToProgressPx));

        // Set color overrides
        const colorParamMap: { [key in keyof ColorOverrides]: string } = {
          marketCapText: "mcColor",
          goalText: "goalColor",
          goalReachedText: "goalReachedColor",
          progressBarFill: "progressBarColor",
          progressPercentText: "progressPercentColor",
          progressBarBg: "progressBarBgColor",
        };
        for (const [key, value] of Object.entries(colorOverrides)) {
          if (value) {
            const paramKey = colorParamMap[key as keyof ColorOverrides];
            params.set(paramKey, value);
          }
        }

        // Set font styles
        setFontStyleParams(params, fontStyles.marketCap, {
          family: "mf",
          size: "mfs",
          weight: "mw",
          italic: "mi",
          strokeWidth: "msw",
          strokeColor: "msc",
          glowBlur: "mgb",
          glowColor: "mgc",
        });
        setFontStyleParams(params, fontStyles.goals, {
          family: "gf",
          size: "gfs",
          weight: "gw",
          italic: "gi",
          strokeWidth: "gsw",
          strokeColor: "gsc",
          glowBlur: "ggb",
          glowColor: "ggc",
        });
        setFontStyleParams(params, fontStyles.progress, {
          family: "pf",
          size: "pfs",
          weight: "pw",
          italic: "pi",
          strokeWidth: "psw",
          strokeColor: "psc",
          glowBlur: "pgb",
          glowColor: "pgc",
        });
      }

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
  }, [tokenAddress, goals, selectedColorPresetId, widgetConfig, styleMode, colorOverrides, fontStyles, validation]);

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

  // Get current configuration for saving
  const getCurrentConfig = useCallback((): SavedWidgetConfigData => {
    return {
      tokenAddress,
      goals,
      styleMode,
      selectedPresetId: selectedColorPresetId,
      alignment: widgetConfig.alignment,
      colorOverrides,
      fontStyles,
      widgetConfig,
      addBackgroundOpacity: widgetConfig.addBackgroundOpacity,
    };
  }, [tokenAddress, goals, styleMode, selectedColorPresetId, widgetConfig, colorOverrides, fontStyles]);

  // Load a saved configuration
  const handleLoadConfig = useCallback((config: SavedWidgetConfigData) => {
    setTokenAddress(config.tokenAddress || "");
    setGoals(
      config.goals || [
        { value: "", text: "" },
        { value: "", text: "" },
        { value: "", text: "" },
      ],
    );
    setStyleMode(config.styleMode || "custom");

    // Validate that selectedPresetId is a valid ColorPresetName
    const presetId = config.selectedPresetId || "light";
    if (presetId in marketCapColorPresets) {
      setSelectedColorPresetId(presetId as ColorPresetName);
    } else {
      setSelectedColorPresetId("light");
    }

    if (config.widgetConfig) {
      setWidgetConfig(config.widgetConfig);
    }

    if (config.colorOverrides) {
      setColorOverrides(config.colorOverrides);
    }

    if (config.fontStyles) {
      setFontStyles(config.fontStyles);
    }
  }, []);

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

            {/* Style mode toggle */}
            <div className="mb-6 flex flex-row gap-2">
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setStyleMode("presets");
                  // Reset alignment to default when switching back to presets
                  updateWidgetConfig("alignment", "center");
                }}
                className={[
                  "btn",
                  "normal-case",
                  "flex-1",
                  "h-12",
                  "text-sm",
                  "font-semibold",
                  "text-white",
                  "rounded-lg",
                  "border",
                  "hover:border-custom-pink/70",
                  styleMode === "presets"
                    ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                    : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10",
                ].join(" ")}
              >
                Use presets
              </a>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setStyleMode("custom");
                  ensureDefaultFontsForCustom();
                }}
                className={[
                  "btn",
                  "normal-case",
                  "flex-1",
                  "h-12",
                  "text-sm",
                  "font-semibold",
                  "text-white",
                  "rounded-lg",
                  "border",
                  "hover:border-custom-pink/70",
                  styleMode === "custom"
                    ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                    : "border-config-input-border bg-config-input-bg hover:bg-custom-pink/10",
                ].join(" ")}
              >
                Customize yourself
              </a>
            </div>

            {/* Presets grid (visible only in presets mode) */}
            {styleMode === "presets" && (
              <>
                <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {marketCapColorPresetOptions.map((preset) => (
                    <button
                      key={preset.id}
                      className={`text-md group btn relative h-16 w-full rounded-lg border bg-config-input-bg
                      font-semibold normal-case text-white hover:border-custom-pink/70 ${
                      preset.id === selectedColorPresetId
                          ? "border-custom-pink bg-custom-pink/20 hover:bg-custom-pink/20"
                          : "border-config-input-border hover:bg-custom-pink/10"
                      }`}
                      onClick={() => setSelectedColorPresetId(preset.id)}
                    >
                      <span className="text-center">{preset.name}</span>
                      {preset.id === selectedColorPresetId && (
                        <div
                          className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full
                            bg-custom-pink p-0.5 text-xs text-white shadow"
                        >
                          <FaCheck />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Customization UI (visible only in custom mode) */}
            {styleMode === "custom" && (
              <CustomStyleControls
                fontStyles={fontStyles}
                onFontStyleChange={handleFontStyleChange}
                colorOverrides={colorOverrides}
                onColorOverridesChange={updateColorOverrides}
                widgetConfig={widgetConfig}
                onWidgetConfigChange={updateWidgetConfig}
                selectedPreset={marketCapColorPresets[selectedColorPresetId]}
              />
            )}

            {/* Background opacity - only shown for center alignment */}
            {(styleMode === "presets" || widgetConfig.alignment === "center") && (
              <div className="mt-4 space-y-2">
                <label className="text-xs text-config-help-text">Background opacity</label>
                <div className="form-control">
                  <label className="flex cursor-pointer items-center space-x-2">
                    <input
                      type="checkbox"
                      className="checkbox-custom-pink checkbox checkbox-sm border border-config-input-border"
                      checked={widgetConfig.addBackgroundOpacity}
                      onChange={(e) => updateWidgetConfig("addBackgroundOpacity", e.target.checked)}
                    />
                    <span className="text-xs text-white">Add background opacity</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Save/Load Configurations Section */}
          <SavedConfigsManager currentConfig={getCurrentConfig()} onLoadConfig={handleLoadConfig} />
        </div>

        <div
          className="order-1 mt-6 grid w-full grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10 2xl:sticky 2xl:top-8
            2xl:order-2 2xl:col-span-1 2xl:mt-0 2xl:flex 2xl:flex-col 2xl:gap-4"
        >
          <PreviewCard title={`Preview (${Math.round(previewScale * 100)}%)`}>
            <MarketCapPreview widgetUrl={generatedUrl} scale={previewScale} setScale={setPreviewScale} />
          </PreviewCard>

          <WidgetUrlSection generatedUrl={generatedUrl} copyButtonText={copyButtonText} onCopy={copyToClipboard} />
        </div>
      </div>
    </>
  );
};
