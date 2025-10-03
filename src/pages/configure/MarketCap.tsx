import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCheck } from "react-icons/fa";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";
import { ColorPresetName, marketCapColorPresets } from "../../constants/color";
import { formatCurrency } from "../../utils/currency";
import { AVAILABLE_FONTS, FONT_CAPABILITIES } from "../../constants/fonts";
import { AllFontStyles, FontStyleKey, FontStyleSettings } from "../../types/font-style";
import { ColorOverrides, WidgetConfig } from "../../types/widget-config";
import { CustomStyleControls } from "../../components/configure/CustomStyleControls";
import { setFontStyleParams } from "../../utils/params";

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
  family: "Default",
  size: "",
  weight: undefined, // Will use preset weight (700 for marketCap, 600 for goals/progress) when undefined
  italic: false,
  stroke: {
    enabled: false,
    width: "",
    color: "#ffffff",
  },
  glow: {
    enabled: false,
    blur: "",
    color: "#ffffff",
  },
};

const getCaps = (family: string | undefined) =>
  family
    ? (FONT_CAPABILITIES[family] ?? { supportsBold: false, supportsItalic: false })
    : { supportsBold: false, supportsItalic: false };

export const MarketCap = () => {
  const [tokenAddress, setTokenAddress] = useState("2EYvskXTncMS11vejJcWHh8fPaCFy6bzDcVnmofEpump");
  const [goals, setGoals] = useState<MarketCapGoalInput[]>([
    { value: "100000", text: "" },
    { value: "500000", text: "" },
    { value: "1000000", text: "" },
  ]);

  const [styleMode, setStyleMode] = useState<"presets" | "custom">("custom");
  const [selectedColorPresetId, setSelectedColorPresetId] = useState<ColorPresetName>("light");

  const [widgetConfig, setWidgetConfig] = useState<WidgetConfig>({
    alignment: "center",
    progressBarWidthPercent: 70,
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
  const [fontsLoading, setFontsLoading] = useState(true);

  const handleFontStyleChange = (key: FontStyleKey, value: FontStyleSettings) => {
    setFontStyles((prev) => ({ ...prev, [key]: value }));
  };

  const updateWidgetConfig = <K extends keyof WidgetConfig>(field: K, value: WidgetConfig[K]) => {
    setWidgetConfig((prev) => ({ ...prev, [field]: value }));
  };

  const updateColorOverrides = <K extends keyof ColorOverrides>(field: K, value: ColorOverrides[K]) => {
    setColorOverrides((prev) => ({ ...prev, [field]: value }));
  };

  // Ensure explicit fonts when entering custom mode to match preset appearance
  const ensureDefaultFontsForCustom = useCallback(() => {
    setFontStyles((prev) => {
      const updatedStyles = { ...prev };
      // Initialize with preset-matching values
      if (!updatedStyles.marketCap.family || updatedStyles.marketCap.family === "Default") {
        updatedStyles.marketCap = {
          ...updatedStyles.marketCap,
          family: "Default",
          size: 24, // Matches preset text-2xl (24px)
          weight: 700, // Matches preset fontWeight: 700
        };
      }
      if (!updatedStyles.goals.family || updatedStyles.goals.family === "Default") {
        updatedStyles.goals = {
          ...updatedStyles.goals,
          family: "Default",
          size: 16, // Matches preset text-base (16px)
          weight: 600, // Matches preset fontWeight: 600
        };
      }
      if (!updatedStyles.progress.family || updatedStyles.progress.family === "Default") {
        updatedStyles.progress = {
          ...updatedStyles.progress,
          family: "Default",
          size: 16, // Matches preset text-base (16px)
          weight: 600, // Matches preset fontWeight: 600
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

  // Preload all available Google Fonts on component mount for a smooth preview experience
  useEffect(() => {
    const head = document.head;
    const preconnectUrls = ["https://fonts.googleapis.com/", "https://fonts.gstatic.com/"];

    preconnectUrls.forEach((url) => {
      if (!head.querySelector(`link[rel="preconnect"][href="${url}"]`)) {
        const link = document.createElement("link");
        link.rel = "preconnect";
        link.href = url;
        link.crossOrigin = "anonymous";
        head.appendChild(link);
      }
    });

    const familyParams = AVAILABLE_FONTS.map(
      (fontFamily) => `family=${encodeURIComponent(fontFamily).replace(/%20/g, "+")}`,
    ).join("&");

    const href = `https://fonts.googleapis.com/css2?${familyParams}&display=block`;

    if (!head.querySelector(`link[href="${href}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.crossOrigin = "anonymous";
      head.appendChild(link);
    }

    // Use document.fonts.ready to detect when all fonts are loaded to prevent flash
    document.fonts.ready
      .then(() => {
        setFontsLoading(false);
      })
      .catch((error) => {
        console.error("Failed to load fonts.", error);
        setFontsLoading(false); // Still unblock UI on error
      });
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
        if (widgetConfig.progressBarWidthPercent) params.set("pbw", String(widgetConfig.progressBarWidthPercent));

        // Set color overrides
        const colorParamMap: { [key in keyof ColorOverrides]: string } = {
          marketCapText: "mc",
          goalText: "gc",
          goalReachedText: "grc",
          progressBarFill: "pfc",
          progressPercentText: "ppc",
          progressBarBg: "pbc",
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
          strokeEnabled: "mst",
          strokeWidth: "msw",
          strokeColor: "msc",
          glowEnabled: "mg",
          glowBlur: "mgb",
          glowColor: "mgc",
        });
        setFontStyleParams(params, fontStyles.goals, {
          family: "gf",
          size: "gfs",
          weight: "gw",
          italic: "gi",
          strokeEnabled: "gst",
          strokeWidth: "gsw",
          strokeColor: "gsc",
          glowEnabled: "gg",
          glowBlur: "ggb",
          glowColor: "ggc",
        });
        setFontStyleParams(params, fontStyles.progress, {
          family: "pf",
          size: "pfs",
          weight: "pw",
          italic: "pi",
          strokeEnabled: "pst",
          strokeWidth: "psw",
          strokeColor: "psc",
          glowEnabled: "pg",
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
  const previewColors = useMemo(() => {
    if (styleMode !== "custom") return selectedPreset;
    return {
      ...selectedPreset,
      marketCapText: colorOverrides.marketCapText || selectedPreset.marketCapText,
      goalText: colorOverrides.goalText || selectedPreset.goalText,
      goalReachedText: colorOverrides.goalReachedText || selectedPreset.goalReachedText,
      progressBarFill: colorOverrides.progressBarFill || selectedPreset.progressBarFill,
      progressPercentText: colorOverrides.progressPercentText || selectedPreset.progressPercentText,
    };
  }, [styleMode, selectedPreset, colorOverrides]);

  const previewProgressBarBg = useMemo(() => {
    if (styleMode !== "custom") return "#e5e7eb";
    return colorOverrides.progressBarBg || "#e5e7eb";
  }, [styleMode, colorOverrides.progressBarBg]);

  const previewFonts = useMemo(() => {
    if (styleMode !== "custom") {
      return {
        marketCap: { family: undefined, sizePx: undefined, weight: undefined, italic: false },
        goals: { family: undefined, sizePx: undefined, weight: undefined, italic: false },
        progress: { family: undefined, sizePx: undefined, weight: undefined, italic: false },
      } as const;
    }

    // Convert "Default" to undefined so it inherits from parent CSS
    const getFamily = (family: string) => (family === "Default" ? undefined : family);

    return {
      marketCap: {
        family: getFamily(fontStyles.marketCap.family),
        sizePx: typeof fontStyles.marketCap.size === "number" ? fontStyles.marketCap.size : undefined,
        weight: typeof fontStyles.marketCap.weight === "number" ? fontStyles.marketCap.weight : undefined,
        italic: fontStyles.marketCap.italic,
      },
      goals: {
        family: getFamily(fontStyles.goals.family),
        sizePx: typeof fontStyles.goals.size === "number" ? fontStyles.goals.size : undefined,
        weight: typeof fontStyles.goals.weight === "number" ? fontStyles.goals.weight : undefined,
        italic: fontStyles.goals.italic,
      },
      progress: {
        family: getFamily(fontStyles.progress.family),
        sizePx: typeof fontStyles.progress.size === "number" ? fontStyles.progress.size : undefined,
        weight: typeof fontStyles.progress.weight === "number" ? fontStyles.progress.weight : undefined,
        italic: fontStyles.progress.italic,
      },
    } as const;
  }, [styleMode, fontStyles]);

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

                {/* Presets-only controls */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="space-y-2">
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
                selectedPreset={selectedPreset}
              />
            )}
          </div>
        </div>

        <div
          className="order-1 mt-6 grid w-full grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10 2xl:sticky 2xl:top-8
            2xl:order-2 2xl:col-span-1 2xl:mt-0 2xl:flex 2xl:flex-col 2xl:gap-4"
        >
          <PreviewCard title="Preview">
            <div
              className="relative mx-auto flex aspect-square w-full max-w-xs flex-col justify-center rounded-lg border-2
                border-custom-pink p-4"
              style={{
                minHeight: "200px",
                backgroundColor: "#1e1e1e",
                backgroundImage:
                  "linear-gradient(45deg, #3a3a3a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #3a3a3a 75%), linear-gradient(45deg, #3a3a3a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #3a3a3a 75%)",
                backgroundSize: "20px 20px",
                backgroundPosition: "0 0, 0 0, 10px 10px, 10px 10px",
              }}
            >
              {fontsLoading ? (
                <div className="text-white">Loading preview...</div>
              ) : (
                <div style={{ visibility: fontsLoading ? "hidden" : "visible" }}>
                  {widgetConfig.addBackgroundOpacity && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        width: "100%",
                        height: "100%",
                        backgroundImage: 'url("/images/opaque-background.png")',
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                        backgroundRepeat: "no-repeat",
                        zIndex: 0,
                      }}
                    />
                  )}
                  <div
                    className={`relative z-10 flex h-full w-full min-w-0 flex-col justify-center space-y-4 ${
                      widgetConfig.alignment === "left"
                        ? "items-start text-left"
                        : widgetConfig.alignment === "right"
                          ? "items-end text-right"
                          : "items-center text-center"
                      }`}
                  >
                    <div
                      className="block text-2xl leading-tight"
                      style={{
                        color: previewColors.marketCapText,
                        fontFamily: previewFonts.marketCap.family,
                        fontSize: previewFonts.marketCap.sizePx ? `${previewFonts.marketCap.sizePx}px` : undefined,
                        fontWeight: styleMode === "presets" ? 700 : previewFonts.marketCap.weight || 400,
                        fontStyle:
                          styleMode === "presets"
                            ? "normal"
                            : getCaps(previewFonts.marketCap.family).supportsItalic && previewFonts.marketCap.italic
                              ? "italic"
                              : "normal",
                        WebkitTextStroke:
                          fontStyles.marketCap.stroke.enabled &&
                          typeof fontStyles.marketCap.stroke.width === "number" &&
                          fontStyles.marketCap.stroke.width > 0
                            ? `${fontStyles.marketCap.stroke.width}px ${fontStyles.marketCap.stroke.color}`
                            : undefined,
                        textShadow:
                          fontStyles.marketCap.glow.enabled &&
                          typeof fontStyles.marketCap.glow.blur === "number" &&
                          fontStyles.marketCap.glow.blur > 0
                            ? `0 0 ${fontStyles.marketCap.glow.blur}px ${fontStyles.marketCap.glow.color}, 0 0 ${
                                fontStyles.marketCap.glow.blur * 2
                              }px ${fontStyles.marketCap.glow.color}`
                            : undefined,
                      }}
                    >
                      Market Cap: ${previewData.formattedMarketCap}
                    </div>

                    <div className="space-y-1 text-base">
                      {previewData.validGoals.map((goal) => {
                        const isReached = previewData.exampleMarketCap >= goal.value;
                        return (
                          <div
                            key={goal.index}
                            className=""
                            style={{
                              color: isReached ? previewColors.goalReachedText : previewColors.goalText,
                              textDecoration: isReached ? "line-through" : "none",
                              fontFamily: previewFonts.goals.family,
                              fontSize: previewFonts.goals.sizePx ? `${previewFonts.goals.sizePx}px` : undefined,
                              fontWeight: styleMode === "presets" ? 600 : previewFonts.goals.weight || 400,
                              fontStyle:
                                styleMode === "presets"
                                  ? "normal"
                                  : getCaps(previewFonts.goals.family).supportsItalic && previewFonts.goals.italic
                                    ? "italic"
                                    : "normal",
                              WebkitTextStroke:
                                fontStyles.goals.stroke.enabled &&
                                typeof fontStyles.goals.stroke.width === "number" &&
                                fontStyles.goals.stroke.width > 0
                                  ? `${fontStyles.goals.stroke.width}px ${fontStyles.goals.stroke.color}`
                                  : undefined,
                              textShadow:
                                fontStyles.goals.glow.enabled &&
                                typeof fontStyles.goals.glow.blur === "number" &&
                                fontStyles.goals.glow.blur > 0
                                  ? `0 0 ${fontStyles.goals.glow.blur}px ${fontStyles.goals.glow.color}, 0 0 ${
                                      fontStyles.goals.glow.blur * 2
                                    }px ${fontStyles.goals.glow.color}`
                                  : undefined,
                            }}
                          >
                            ${previewData.formatCurrency(goal.value)} -{" "}
                            {goal.text || `Market cap goal ${goal.index + 1}`}
                          </div>
                        );
                      })}
                    </div>

                    {previewData.validGoals.length > 0 && (
                      <div
                        className={`flex w-full min-w-0 flex-col justify-center ${
                          widgetConfig.alignment === "left"
                            ? "items-start"
                            : widgetConfig.alignment === "right"
                              ? "items-end"
                              : "items-center"
                          }`}
                      >
                        <div className="my-1 w-full">
                          <div
                            className="overflow-hidden rounded-full"
                            style={{
                              backgroundColor: previewProgressBarBg,
                              height: "12px",
                              width: `${widgetConfig.progressBarWidthPercent}%`,
                              margin:
                                widgetConfig.alignment === "center"
                                  ? "0 auto"
                                  : widgetConfig.alignment === "right"
                                    ? "0 0 0 auto"
                                    : "0",
                            }}
                          >
                            <div
                              className="flex h-full items-center justify-center rounded-full transition-all
                                duration-500 ease-in-out"
                              style={{
                                width: `${previewData.progress}%`,
                                backgroundColor: previewColors.progressBarFill,
                              }}
                            ></div>
                          </div>
                        </div>
                        <span
                          className="mt-1 block"
                          style={{
                            color: previewColors.progressPercentText,
                            fontFamily: previewFonts.progress.family,
                            fontSize: previewFonts.progress.sizePx ? `${previewFonts.progress.sizePx}px` : undefined,
                            fontWeight: styleMode === "presets" ? 600 : previewFonts.progress.weight || 400,
                            fontStyle:
                              styleMode === "presets"
                                ? "normal"
                                : getCaps(previewFonts.progress.family).supportsItalic && previewFonts.progress.italic
                                  ? "italic"
                                  : "normal",
                            WebkitTextStroke:
                              fontStyles.progress.stroke.enabled &&
                              typeof fontStyles.progress.stroke.width === "number" &&
                              fontStyles.progress.stroke.width > 0
                                ? `${fontStyles.progress.stroke.width}px ${fontStyles.progress.stroke.color}`
                                : undefined,
                            textShadow:
                              fontStyles.progress.glow.enabled &&
                              typeof fontStyles.progress.glow.blur === "number" &&
                              fontStyles.progress.glow.blur > 0
                                ? `0 0 ${fontStyles.progress.glow.blur}px ${fontStyles.progress.glow.color}, 0 0 ${
                                    fontStyles.progress.glow.blur * 2
                                  }px ${fontStyles.progress.glow.color}`
                                : undefined,
                          }}
                        >
                          {previewData.allGoalsReached ? "All Goals Reached!" : `${previewData.progress.toFixed(0)}%`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </PreviewCard>

          <WidgetUrlSection generatedUrl={generatedUrl} copyButtonText={copyButtonText} onCopy={copyToClipboard} />
        </div>
      </div>
    </>
  );
};
