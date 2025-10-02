import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCheck } from "react-icons/fa";
import { PreviewCard } from "../../components/configure/PreviewCard";
import { WidgetUrlSection } from "../../components/configure/WidgetUrlSection";
import { ColorPresetName, marketCapColorPresets } from "../../constants/color";
import { formatCurrency } from "../../utils/currency";

const availableFonts = [
  "Inter",
  "DM Sans",
  "Bangers",
  "Creepster",
  "Lobster",
  "Permanent Marker",
  "Monoton",
  "Righteous",
  "Audiowide",
  "Orbitron",
  "Black Ops One",
  "Pacifico",
  "Shadows Into Light",
  "Gloria Hallelujah",
  "Amatic SC",
  "Luckiest Guy",
  "Ranchers",
  "Fredoka",
  "Cinzel Decorative",
  "Staatliches",
  "Bebas Neue",
  "Bungee",
  "Bungee Shade",
  "Baloo 2",
  "Poiret One",
  "Teko",
  "Codystar",
  "Ruslan Display",
  "UnifrakturMaguntia",
  "MedievalSharp",
];

// Capability map for curated fonts (approximation based on Google Fonts catalog)
const fontCapabilities: Record<string, { supportsBold: boolean; supportsItalic: boolean }> = {
  Inter: { supportsBold: true, supportsItalic: true },
  "DM Sans": { supportsBold: true, supportsItalic: true },
  Bangers: { supportsBold: false, supportsItalic: false },
  Creepster: { supportsBold: false, supportsItalic: false },
  Lobster: { supportsBold: false, supportsItalic: false },
  "Permanent Marker": { supportsBold: false, supportsItalic: false },
  Monoton: { supportsBold: false, supportsItalic: false },
  Righteous: { supportsBold: false, supportsItalic: false },
  Audiowide: { supportsBold: false, supportsItalic: false },
  Orbitron: { supportsBold: true, supportsItalic: false },
  "Black Ops One": { supportsBold: false, supportsItalic: false },
  Pacifico: { supportsBold: false, supportsItalic: false },
  "Shadows Into Light": { supportsBold: false, supportsItalic: false },
  "Gloria Hallelujah": { supportsBold: false, supportsItalic: false },
  "Amatic SC": { supportsBold: true, supportsItalic: false },
  "Luckiest Guy": { supportsBold: false, supportsItalic: false },
  Ranchers: { supportsBold: false, supportsItalic: false },
  Fredoka: { supportsBold: true, supportsItalic: false },
  "Cinzel Decorative": { supportsBold: true, supportsItalic: false },
  Staatliches: { supportsBold: false, supportsItalic: false },
  "Bebas Neue": { supportsBold: true, supportsItalic: false },
  Bungee: { supportsBold: false, supportsItalic: false },
  "Bungee Shade": { supportsBold: false, supportsItalic: false },
  "Baloo 2": { supportsBold: true, supportsItalic: false },
  "Poiret One": { supportsBold: false, supportsItalic: false },
  Teko: { supportsBold: true, supportsItalic: false },
  Codystar: { supportsBold: false, supportsItalic: false },
  "Ruslan Display": { supportsBold: false, supportsItalic: false },
  UnifrakturMaguntia: { supportsBold: false, supportsItalic: false },
  MedievalSharp: { supportsBold: false, supportsItalic: false },
};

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
  const [alignment, setAlignment] = useState<"left" | "center" | "right">("center");
  // Placeholders removed in favor of concrete controls
  // Custom fonts: families and sizes (px)
  const [mcFont, setMcFont] = useState<string>("");
  const [mcFontSize, setMcFontSize] = useState<number | "">("");
  const [mcBold, setMcBold] = useState<boolean>(false);
  const [mcItalic, setMcItalic] = useState<boolean>(false);
  const [goalsFont, setGoalsFont] = useState<string>("");
  const [goalsFontSize, setGoalsFontSize] = useState<number | "">("");
  const [goalsBold, setGoalsBold] = useState<boolean>(false);
  const [goalsItalic, setGoalsItalic] = useState<boolean>(false);
  const [progressFont, setProgressFont] = useState<string>("");
  const [progressFontSize, setProgressFontSize] = useState<number | "">("");
  const [progressBold, setProgressBold] = useState<boolean>(false);
  const [progressItalic, setProgressItalic] = useState<boolean>(false);
  // Stroke controls
  const [mcStroke, setMcStroke] = useState<boolean>(false);
  const [mcStrokeWidth, setMcStrokeWidth] = useState<number | "">("");
  const [mcStrokeColor, setMcStrokeColor] = useState<string>("#000000");
  const [goalsStroke, setGoalsStroke] = useState<boolean>(false);
  const [goalsStrokeWidth, setGoalsStrokeWidth] = useState<number | "">("");
  const [goalsStrokeColor, setGoalsStrokeColor] = useState<string>("#000000");
  const [progressStroke, setProgressStroke] = useState<boolean>(false);
  const [progressStrokeWidth, setProgressStrokeWidth] = useState<number | "">("");
  const [progressStrokeColor, setProgressStrokeColor] = useState<string>("#000000");
  // Glow controls
  const [mcGlow, setMcGlow] = useState<boolean>(false);
  const [mcGlowBlur, setMcGlowBlur] = useState<number | "">("");
  const [mcGlowColor, setMcGlowColor] = useState<string>("#ffffff");
  const [goalsGlow, setGoalsGlow] = useState<boolean>(false);
  const [goalsGlowBlur, setGoalsGlowBlur] = useState<number | "">("");
  const [goalsGlowColor, setGoalsGlowColor] = useState<string>("#ffffff");
  const [progressGlow, setProgressGlow] = useState<boolean>(false);
  const [progressGlowBlur, setProgressGlowBlur] = useState<number | "">("");
  const [progressGlowColor, setProgressGlowColor] = useState<string>("#ffffff");
  // Custom color overrides (used in custom mode only)
  const [mcColor, setMcColor] = useState<string>("");
  const [goalColor, setGoalColor] = useState<string>("");
  const [goalReachedColor, setGoalReachedColor] = useState<string>("");
  const [progressBarColor, setProgressBarColor] = useState<string>("");
  const [progressPercentColor, setProgressPercentColor] = useState<string>("");
  const [progressBarBgColor, setProgressBarBgColor] = useState<string>("");
  const [progressBarWidthPercent, setProgressBarWidthPercent] = useState<number>(70);
  const [styleMode, setStyleMode] = useState<"presets" | "custom">("presets");
  const [generatedUrl, setGeneratedUrl] = useState("Complete the configuration to generate the widget link.");
  const [copyButtonText, setCopyButtonText] = useState("📋 Copy");
  const [fontsLoading, setFontsLoading] = useState(true);

  // Ensure explicit fonts when entering custom mode to avoid inheriting site fonts
  const ensureDefaultFontsForCustom = useCallback(() => {
    if (!mcFont) setMcFont("Inter");
    if (!goalsFont) setGoalsFont("Inter");
    if (!progressFont) setProgressFont("Inter");
  }, [mcFont, goalsFont, progressFont]);

  const getCaps = (family: string | undefined) =>
    family
      ? (fontCapabilities[family] ?? { supportsBold: false, supportsItalic: false })
      : { supportsBold: false, supportsItalic: false };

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

    const familyParams = availableFonts
      .map((fontFamily) => `family=${encodeURIComponent(fontFamily).replace(/%20/g, "+")}`)
      .join("&");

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
      // Only include alignment and custom colors when in custom mode
      if (styleMode === "custom") {
        params.set("align", alignment);
        // Use shortened param names to keep URLs compact
        if (mcColor) params.set("mc", mcColor);
        if (goalColor) params.set("gc", goalColor);
        if (goalReachedColor) params.set("grc", goalReachedColor);
        if (progressBarColor) params.set("pfc", progressBarColor);
        if (progressPercentColor) params.set("ppc", progressPercentColor);
        if (progressBarBgColor) params.set("pbc", progressBarBgColor);
        if (progressBarWidthPercent) params.set("pbw", String(progressBarWidthPercent));
        // Fonts (families and sizes in px)
        if (mcFont) params.set("mf", mcFont);
        if (typeof mcFontSize === "number" && mcFontSize > 0) params.set("mfs", String(mcFontSize));
        if (goalsFont) params.set("gf", goalsFont);
        if (typeof goalsFontSize === "number" && goalsFontSize > 0) params.set("gfs", String(goalsFontSize));
        if (progressFont) params.set("pf", progressFont);
        if (typeof progressFontSize === "number" && progressFontSize > 0) params.set("pfs", String(progressFontSize));
        if (mcBold) params.set("mb", "1");
        if (mcItalic) params.set("mi", "1");
        if (goalsBold) params.set("gb", "1");
        if (goalsItalic) params.set("gi", "1");
        if (progressBold) params.set("pb", "1");
        if (progressItalic) params.set("pi", "1");
        // Stroke params
        if (mcStroke) params.set("mst", "1");
        if (typeof mcStrokeWidth === "number" && mcStrokeWidth > 0) params.set("msw", String(mcStrokeWidth));
        if (mcStroke && mcStrokeColor) params.set("msc", mcStrokeColor);
        if (goalsStroke) params.set("gst", "1");
        if (typeof goalsStrokeWidth === "number" && goalsStrokeWidth > 0) params.set("gsw", String(goalsStrokeWidth));
        if (goalsStroke && goalsStrokeColor) params.set("gsc", goalsStrokeColor);
        if (progressStroke) params.set("pst", "1");
        if (typeof progressStrokeWidth === "number" && progressStrokeWidth > 0) params.set("psw", String(progressStrokeWidth));
        if (progressStroke && progressStrokeColor) params.set("psc", progressStrokeColor);
        // Glow params
        if (mcGlow) params.set("mg", "1");
        if (typeof mcGlowBlur === "number" && mcGlowBlur > 0) params.set("mgb", String(mcGlowBlur));
        if (mcGlow && mcGlowColor) params.set("mgc", mcGlowColor);
        if (goalsGlow) params.set("gg", "1");
        if (typeof goalsGlowBlur === "number" && goalsGlowBlur > 0) params.set("ggb", String(goalsGlowBlur));
        if (goalsGlow && goalsGlowColor) params.set("ggc", goalsGlowColor);
        if (progressGlow) params.set("pg", "1");
        if (typeof progressGlowBlur === "number" && progressGlowBlur > 0) params.set("pgb", String(progressGlowBlur));
        if (progressGlow && progressGlowColor) params.set("pgc", progressGlowColor);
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
  }, [
    tokenAddress,
    goals,
    selectedColorPresetId,
    addBackgroundOpacity,
    alignment,
    styleMode,
    mcColor,
    goalColor,
    goalReachedColor,
    progressBarColor,
    progressPercentColor,
    progressBarBgColor,
    progressBarWidthPercent,
    mcFont,
    mcFontSize,
    mcBold,
    mcItalic,
    goalsFont,
    goalsFontSize,
    goalsBold,
    goalsItalic,
    progressFont,
    progressFontSize,
    progressBold,
    progressItalic,
    mcStroke,
    mcStrokeWidth,
    mcStrokeColor,
    goalsStroke,
    goalsStrokeWidth,
    goalsStrokeColor,
    progressStroke,
    progressStrokeWidth,
    progressStrokeColor,
    mcGlow,
    mcGlowBlur,
    mcGlowColor,
    goalsGlow,
    goalsGlowBlur,
    goalsGlowColor,
    progressGlow,
    progressGlowBlur,
    progressGlowColor,
    validation,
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
      marketCapText: mcColor || selectedPreset.marketCapText,
      goalText: goalColor || selectedPreset.goalText,
      goalReachedText: goalReachedColor || selectedPreset.goalReachedText,
      progressBarFill: progressBarColor || selectedPreset.progressBarFill,
      progressPercentText: progressPercentColor || selectedPreset.progressPercentText,
    };
  }, [styleMode, selectedPreset, mcColor, goalColor, goalReachedColor, progressBarColor, progressPercentColor]);

  const previewProgressBarBg = useMemo(() => {
    if (styleMode !== "custom") return "#e5e7eb";
    return progressBarBgColor || "#e5e7eb";
  }, [styleMode, progressBarBgColor]);

  const previewFonts = useMemo(() => {
    if (styleMode !== "custom") {
      return {
        marketCap: { family: undefined, sizePx: undefined },
        goals: { family: undefined, sizePx: undefined },
        progress: { family: undefined, sizePx: undefined },
      } as const;
    }
    return {
      marketCap: {
        family: mcFont || undefined,
        sizePx: typeof mcFontSize === "number" ? mcFontSize : undefined,
        bold: mcBold,
        italic: mcItalic,
      },
      goals: {
        family: goalsFont || undefined,
        sizePx: typeof goalsFontSize === "number" ? goalsFontSize : undefined,
        bold: goalsBold,
        italic: goalsItalic,
      },
      progress: {
        family: progressFont || undefined,
        sizePx: typeof progressFontSize === "number" ? progressFontSize : undefined,
        bold: progressBold,
        italic: progressItalic,
      },
    } as const;
  }, [
    styleMode,
    mcFont,
    mcFontSize,
    mcBold,
    mcItalic,
    goalsFont,
    goalsFontSize,
    goalsBold,
    goalsItalic,
    progressFont,
    progressFontSize,
    progressBold,
    progressItalic,
    mcStroke,
    mcStrokeWidth,
    mcStrokeColor,
    goalsStroke,
    goalsStrokeWidth,
    goalsStrokeColor,
    progressStroke,
    progressStrokeWidth,
    progressStrokeColor,
    mcGlow,
    mcGlowBlur,
    mcGlowColor,
    goalsGlow,
    goalsGlowBlur,
    goalsGlowColor,
    progressGlow,
    progressGlowBlur,
    progressGlowColor,
  ]);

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
            <div
              className="mb-4 inline-flex items-center rounded-lg border border-config-input-border
                bg-config-input-bg/60 p-1"
            >
              <button
                aria-pressed={styleMode === "presets"}
                type="button"
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition focus:outline-none
                  focus-visible:outline-none ${
                  styleMode === "presets"
                      ? "bg-custom-pink/20 text-white shadow-sm"
                      : "text-white/80 hover:bg-white/5 hover:text-white"
                  }`}
                onClick={() => {
                  setStyleMode("presets");
                  // Reset alignment to default when switching back to presets
                  setAlignment("center");
                }}
              >
                Use presets
              </button>
              <button
                aria-pressed={styleMode === "custom"}
                type="button"
                className={`ml-1 rounded-lg px-3 py-1.5 text-sm font-medium transition focus:outline-none
                  focus-visible:outline-none ${
                  styleMode === "custom"
                      ? "bg-custom-pink/20 text-white shadow-sm"
                      : "text-white/80 hover:bg-white/5 hover:text-white"
                  }`}
                onClick={() => {
                  setStyleMode("custom");
                  ensureDefaultFontsForCustom();
                }}
              >
                Customize yourself
              </button>
            </div>

            {/* Presets grid (visible only in presets mode) */}
            {styleMode === "presets" && (
              <>
                <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {marketCapColorPresetOptions.map((preset) => (
                    <button
                      key={preset.id}
                      className={`group relative flex h-16 w-full items-center justify-center rounded-lg border
                      bg-config-input-bg text-sm font-semibold text-white transition hover:border-custom-pink/60
                      hover:bg-custom-pink/5 ${
                      preset.id === selectedColorPresetId
                          ? "border-custom-pink bg-custom-pink/15 shadow-sm"
                          : "border-config-input-border"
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
                          checked={addBackgroundOpacity}
                          onChange={(e) => setAddBackgroundOpacity(e.target.checked)}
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
              <div className="mt-2 space-y-8">
                {/* Typography */}
                <div>
                  <h3 className="mb-3 text-lg font-semibold text-white">Typography</h3>
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    {/* Market Cap font */}
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Main market cap font</label>
                      <select
                        className="select select-xs w-full rounded-lg border border-config-input-border bg-config-input-bg text-white"
                        value={mcFont}
                        onChange={(e) => setMcFont(e.target.value)}
                      >
                        {availableFonts.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                          onClick={() => setMcFontSize((v) => (v === "" ? 8 : Math.max(8, Number(v) - 1)))}
                          aria-label="Decrease size"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          className="input input-xs w-12 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                          placeholder="px"
                          min={8}
                          max={96}
                          value={mcFontSize}
                          onChange={(e) => setMcFontSize(e.target.value === "" ? "" : Number(e.target.value))}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                          onClick={() => setMcFontSize((v) => (v === "" ? 9 : Math.min(96, Number(v) + 1)))}
                          aria-label="Increase size"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${mcBold ? "bg-custom-pink/20" : ""} ${getCaps(mcFont).supportsBold ? "" : "cursor-not-allowed"}`}
                          aria-pressed={mcBold}
                          disabled={!getCaps(mcFont).supportsBold}
                          style={!getCaps(mcFont).supportsBold ? { opacity: 0.8 } : undefined}
                          title="Bold"
                          onClick={() => setMcBold((v) => !v)}
                        >
                          <strong>B</strong>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${mcItalic ? "bg-custom-pink/20" : ""} ${getCaps(mcFont).supportsItalic ? "" : "cursor-not-allowed"}`}
                          aria-pressed={mcItalic}
                          disabled={!getCaps(mcFont).supportsItalic}
                          style={!getCaps(mcFont).supportsItalic ? { opacity: 0.8 } : undefined}
                          title="Italic"
                          onClick={() => setMcItalic((v) => !v)}
                        >
                          <em>I</em>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${mcStroke ? "bg-custom-pink/20" : ""}`}
                          aria-pressed={mcStroke}
                          title="Stroke"
                          onClick={() => setMcStroke((v) => !v)}
                        >
                          A
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${mcGlow ? "bg-custom-pink/20" : ""}`}
                          aria-pressed={mcGlow}
                          title="Glow"
                          onClick={() => setMcGlow((v) => !v)}
                        >
                          ✦
                        </button>
                      </div>
                      {mcStroke && (
                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setMcStrokeWidth((v) => (v === "" ? 0 : Math.max(0, Number(v) - 1)))}
                            aria-label="Decrease stroke"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                            placeholder="Stroke"
                            min={0}
                            max={16}
                            value={mcStrokeWidth}
                            onChange={(e) => setMcStrokeWidth(e.target.value === "" ? "" : Number(e.target.value))}
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setMcStrokeWidth((v) => (v === "" ? 1 : Math.min(16, Number(v) + 1)))}
                            aria-label="Increase stroke"
                          >
                            +
                          </button>
                          <input
                            type="color"
                            className="h-6 w-8 rounded"
                            value={mcStrokeColor}
                            onChange={(e) => setMcStrokeColor(e.target.value)}
                          />
                        </div>
                      )}
                      {mcGlow && (
                        <div className="mt-1 flex items-center space-x-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setMcGlowBlur((v) => (v === "" ? 0 : Math.max(0, Number(v) - 1)))}
                            aria-label="Decrease glow"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                            placeholder="Glow"
                            min={0}
                            max={50}
                            value={mcGlowBlur}
                            onChange={(e) => setMcGlowBlur(e.target.value === "" ? "" : Number(e.target.value))}
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setMcGlowBlur((v) => (v === "" ? 1 : Math.min(50, Number(v) + 1)))}
                            aria-label="Increase glow"
                          >
                            +
                          </button>
                          <input
                            type="color"
                            className="h-6 w-8 rounded"
                            value={mcGlowColor}
                            onChange={(e) => setMcGlowColor(e.target.value)}
                          />
                        </div>
                      )}
                    </div>

                    {/* Goals font */}
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Goals font</label>
                      <select
                        className="select select-xs w-full rounded-lg border border-config-input-border bg-config-input-bg text-white"
                        value={goalsFont}
                        onChange={(e) => setGoalsFont(e.target.value)}
                      >
                        {availableFonts.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                          onClick={() => setGoalsFontSize((v) => (v === "" ? 8 : Math.max(8, Number(v) - 1)))}
                          aria-label="Decrease size"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          className="input input-xs w-12 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                          placeholder="px"
                          min={8}
                          max={96}
                          value={goalsFontSize}
                          onChange={(e) => setGoalsFontSize(e.target.value === "" ? "" : Number(e.target.value))}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                          onClick={() => setGoalsFontSize((v) => (v === "" ? 9 : Math.min(96, Number(v) + 1)))}
                          aria-label="Increase size"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${goalsBold ? "bg-custom-pink/20" : ""} ${getCaps(goalsFont).supportsBold ? "" : "cursor-not-allowed"}`}
                          aria-pressed={goalsBold}
                          disabled={!getCaps(goalsFont).supportsBold}
                          style={!getCaps(goalsFont).supportsBold ? { opacity: 0.8 } : undefined}
                          title="Bold"
                          onClick={() => setGoalsBold((v) => !v)}
                        >
                          <strong>B</strong>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${goalsItalic ? "bg-custom-pink/20" : ""} ${getCaps(goalsFont).supportsItalic ? "" : "cursor-not-allowed"}`}
                          aria-pressed={goalsItalic}
                          disabled={!getCaps(goalsFont).supportsItalic}
                          style={!getCaps(goalsFont).supportsItalic ? { opacity: 0.8 } : undefined}
                          title="Italic"
                          onClick={() => setGoalsItalic((v) => !v)}
                        >
                          <em>I</em>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${goalsStroke ? "bg-custom-pink/20" : ""}`}
                          aria-pressed={goalsStroke}
                          title="Stroke"
                          onClick={() => setGoalsStroke((v) => !v)}
                        >
                          A
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${goalsGlow ? "bg-custom-pink/20" : ""}`}
                          aria-pressed={goalsGlow}
                          title="Glow"
                          onClick={() => setGoalsGlow((v) => !v)}
                        >
                          ✦
                        </button>
                      </div>
                      {goalsStroke && (
                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setGoalsStrokeWidth((v) => (v === "" ? 0 : Math.max(0, Number(v) - 1)))}
                            aria-label="Decrease stroke"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                            placeholder="Stroke"
                            min={0}
                            max={16}
                            value={goalsStrokeWidth}
                            onChange={(e) => setGoalsStrokeWidth(e.target.value === "" ? "" : Number(e.target.value))}
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setGoalsStrokeWidth((v) => (v === "" ? 1 : Math.min(16, Number(v) + 1)))}
                            aria-label="Increase stroke"
                          >
                            +
                          </button>
                          <input
                            type="color"
                            className="h-6 w-8 rounded"
                            value={goalsStrokeColor}
                            onChange={(e) => setGoalsStrokeColor(e.target.value)}
                          />
                        </div>
                      )}
                      {goalsGlow && (
                        <div className="mt-1 flex items-center space-x-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setGoalsGlowBlur((v) => (v === "" ? 0 : Math.max(0, Number(v) - 1)))}
                            aria-label="Decrease glow"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                            placeholder="Glow"
                            min={0}
                            max={50}
                            value={goalsGlowBlur}
                            onChange={(e) => setGoalsGlowBlur(e.target.value === "" ? "" : Number(e.target.value))}
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setGoalsGlowBlur((v) => (v === "" ? 1 : Math.min(50, Number(v) + 1)))}
                            aria-label="Increase glow"
                          >
                            +
                          </button>
                          <input
                            type="color"
                            className="h-6 w-8 rounded"
                            value={goalsGlowColor}
                            onChange={(e) => setGoalsGlowColor(e.target.value)}
                          />
                        </div>
                      )}
                    </div>

                    {/* Progress % font */}
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Progress % font</label>
                      <select
                        className="select select-xs w-full rounded-lg border border-config-input-border bg-config-input-bg text-white"
                        value={progressFont}
                        onChange={(e) => setProgressFont(e.target.value)}
                      >
                        {availableFonts.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                          onClick={() => setProgressFontSize((v) => (v === "" ? 8 : Math.max(8, Number(v) - 1)))}
                          aria-label="Decrease size"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          className="input input-xs w-12 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                          placeholder="px"
                          min={8}
                          max={96}
                          value={progressFontSize}
                          onChange={(e) => setProgressFontSize(e.target.value === "" ? "" : Number(e.target.value))}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                          onClick={() => setProgressFontSize((v) => (v === "" ? 9 : Math.min(96, Number(v) + 1)))}
                          aria-label="Increase size"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${progressBold ? "bg-custom-pink/20" : ""} ${getCaps(progressFont).supportsBold ? "" : "cursor-not-allowed"}`}
                          aria-pressed={progressBold}
                          disabled={!getCaps(progressFont).supportsBold}
                          style={!getCaps(progressFont).supportsBold ? { opacity: 0.8 } : undefined}
                          title="Bold"
                          onClick={() => setProgressBold((v) => !v)}
                        >
                          <strong>B</strong>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${progressItalic ? "bg-custom-pink/20" : ""} ${getCaps(progressFont).supportsItalic ? "" : "cursor-not-allowed"}`}
                          aria-pressed={progressItalic}
                          disabled={!getCaps(progressFont).supportsItalic}
                          style={!getCaps(progressFont).supportsItalic ? { opacity: 0.8 } : undefined}
                          title="Italic"
                          onClick={() => setProgressItalic((v) => !v)}
                        >
                          <em>I</em>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${progressStroke ? "bg-custom-pink/20" : ""}`}
                          aria-pressed={progressStroke}
                          title="Stroke"
                          onClick={() => setProgressStroke((v) => !v)}
                        >
                          A
                        </button>
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs rounded-md ${progressGlow ? "bg-custom-pink/20" : ""}`}
                          aria-pressed={progressGlow}
                          title="Glow"
                          onClick={() => setProgressGlow((v) => !v)}
                        >
                          ✦
                        </button>
                      </div>
                      {progressStroke && (
                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setProgressStrokeWidth((v) => (v === "" ? 0 : Math.max(0, Number(v) - 1)))}
                            aria-label="Decrease stroke"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                            placeholder="Stroke"
                            min={0}
                            max={16}
                            value={progressStrokeWidth}
                            onChange={(e) => setProgressStrokeWidth(e.target.value === "" ? "" : Number(e.target.value))}
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setProgressStrokeWidth((v) => (v === "" ? 1 : Math.min(16, Number(v) + 1)))}
                            aria-label="Increase stroke"
                          >
                            +
                          </button>
                          <input
                            type="color"
                            className="h-6 w-8 rounded"
                            value={progressStrokeColor}
                            onChange={(e) => setProgressStrokeColor(e.target.value)}
                          />
                        </div>
                      )}
                      {progressGlow && (
                        <div className="mt-1 flex items-center space-x-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setProgressGlowBlur((v) => (v === "" ? 0 : Math.max(0, Number(v) - 1)))}
                            aria-label="Decrease glow"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            className="input input-xs w-16 rounded-lg border border-config-input-border bg-config-input-bg text-white"
                            placeholder="Glow"
                            min={0}
                            max={50}
                            value={progressGlowBlur}
                            onChange={(e) => setProgressGlowBlur(e.target.value === "" ? "" : Number(e.target.value))}
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs h-6 min-h-6 w-6 rounded-md text-white/80 hover:text-white"
                            onClick={() => setProgressGlowBlur((v) => (v === "" ? 1 : Math.min(50, Number(v) + 1)))}
                            aria-label="Increase glow"
                          >
                            +
                          </button>
                          <input
                            type="color"
                            className="h-6 w-8 rounded"
                            value={progressGlowColor}
                            onChange={(e) => setProgressGlowColor(e.target.value)}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Colors */}
                <div>
                  <h3 className="mb-3 text-lg font-semibold text-white">Colors</h3>
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Main market cap text</label>
                      <input
                        type="color"
                        className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
                        value={mcColor || selectedPreset.marketCapText}
                        onChange={(e) => setMcColor(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Goal (not achieved)</label>
                      <input
                        type="color"
                        className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
                        value={goalColor || selectedPreset.goalText}
                        onChange={(e) => setGoalColor(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Goal (achieved)</label>
                      <input
                        type="color"
                        className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
                        value={goalReachedColor || selectedPreset.goalReachedText}
                        onChange={(e) => setGoalReachedColor(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Progress bar fill</label>
                      <input
                        type="color"
                        className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
                        value={progressBarColor || selectedPreset.progressBarFill}
                        onChange={(e) => setProgressBarColor(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Progress % text</label>
                      <input
                        type="color"
                        className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
                        value={progressPercentColor || selectedPreset.progressPercentText}
                        onChange={(e) => setProgressPercentColor(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Progress bar background</label>
                      <input
                        type="color"
                        className="h-8 w-full rounded-lg border border-config-input-border bg-config-input-bg p-0"
                        value={progressBarBgColor || "#e5e7eb"}
                        onChange={(e) => setProgressBarBgColor(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Design */}
                <div>
                  <h3 className="mb-3 text-lg font-semibold text-white">Design</h3>
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="space-y-2">
                      <label className="mb-1 block text-xs text-config-help-text">Alignment</label>
                      <div
                        className="inline-flex items-center rounded-lg bg-config-input-bg/60 p-1 ring-1
                          ring-config-input-border"
                      >
                        <button
                          aria-pressed={alignment === "left"}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                          alignment === "left"
                              ? "bg-custom-pink/20 text-white shadow-inner ring-1 ring-custom-pink"
                              : "text-white/80 hover:bg-white/5 hover:text-white"
                          }`}
                          onClick={() => setAlignment("left")}
                        >
                          Left
                        </button>
                        <button
                          aria-pressed={alignment === "center"}
                          className={`ml-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                          alignment === "center"
                              ? "bg-custom-pink/20 text-white shadow-inner ring-1 ring-custom-pink"
                              : "text-white/80 hover:bg-white/5 hover:text-white"
                          }`}
                          onClick={() => setAlignment("center")}
                        >
                          Center
                        </button>
                        <button
                          aria-pressed={alignment === "right"}
                          className={`ml-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                          alignment === "right"
                              ? "bg-custom-pink/20 text-white shadow-inner ring-1 ring-custom-pink"
                              : "text-white/80 hover:bg-white/5 hover:text-white"
                          }`}
                          onClick={() => setAlignment("right")}
                        >
                          Right
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Progress bar width</label>
                      <div className="flex items-center space-x-3">
                        <input
                          type="range"
                          min={20}
                          max={100}
                          step={1}
                          className="range-custom-pink range w-full"
                          value={progressBarWidthPercent}
                          onChange={(e) => setProgressBarWidthPercent(Number(e.target.value))}
                        />
                        <span className="w-10 text-right text-xs text-white">{progressBarWidthPercent}%</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-config-help-text">Background opacity</label>
                      <div className="form-control">
                        <label className="flex cursor-pointer items-center space-x-2">
                          <input
                            type="checkbox"
                            className="checkbox-custom-pink checkbox checkbox-sm border border-config-input-border"
                            checked={addBackgroundOpacity}
                            onChange={(e) => setAddBackgroundOpacity(e.target.checked)}
                          />
                          <span className="text-xs text-white">Add background opacity</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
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
                  {addBackgroundOpacity && (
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
                      alignment === "left"
                        ? "items-start text-left"
                        : alignment === "right"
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
                        fontWeight:
                          styleMode === "presets"
                            ? 700
                            : getCaps(previewFonts.marketCap.family).supportsBold && previewFonts.marketCap.bold
                              ? 700
                              : 400,
                        fontStyle:
                          styleMode === "presets"
                            ? "normal"
                            : getCaps(previewFonts.marketCap.family).supportsItalic && previewFonts.marketCap.italic
                              ? "italic"
                              : "normal",
                        WebkitTextStroke:
                          mcStroke && typeof mcStrokeWidth === "number" && mcStrokeWidth > 0
                            ? `${mcStrokeWidth}px ${mcStrokeColor}`
                            : undefined,
                        textShadow:
                          mcGlow && typeof mcGlowBlur === "number" && mcGlowBlur > 0
                            ? `0 0 ${mcGlowBlur}px ${mcGlowColor}, 0 0 ${mcGlowBlur * 2}px ${mcGlowColor}`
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
                              fontWeight:
                                styleMode === "presets"
                                  ? 600
                                  : getCaps(previewFonts.goals.family).supportsBold && previewFonts.goals.bold
                                    ? 700
                                    : 400,
                              fontStyle:
                                styleMode === "presets"
                                  ? "normal"
                                  : getCaps(previewFonts.goals.family).supportsItalic && previewFonts.goals.italic
                                    ? "italic"
                                    : "normal",
                              WebkitTextStroke:
                                goalsStroke && typeof goalsStrokeWidth === "number" && goalsStrokeWidth > 0
                                  ? `${goalsStrokeWidth}px ${goalsStrokeColor}`
                                  : undefined,
                              textShadow:
                                goalsGlow && typeof goalsGlowBlur === "number" && goalsGlowBlur > 0
                                  ? `0 0 ${goalsGlowBlur}px ${goalsGlowColor}, 0 0 ${goalsGlowBlur * 2}px ${goalsGlowColor}`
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
                          alignment === "left" ? "items-start" : alignment === "right" ? "items-end" : "items-center" }`}
                      >
                        <div className="my-1 w-full">
                          <div
                            className="overflow-hidden rounded-full"
                            style={{
                              backgroundColor: previewProgressBarBg,
                              height: "12px",
                              width: `${progressBarWidthPercent}%`,
                              margin: alignment === "center" ? "0 auto" : alignment === "right" ? "0 0 0 auto" : "0",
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
                            fontWeight:
                              styleMode === "presets"
                                ? 600
                                : getCaps(previewFonts.progress.family).supportsBold && previewFonts.progress.bold
                                  ? 700
                                  : 400,
                            fontStyle:
                              styleMode === "presets"
                                ? "normal"
                                : getCaps(previewFonts.progress.family).supportsItalic && previewFonts.progress.italic
                                  ? "italic"
                                  : "normal",
                            WebkitTextStroke:
                              progressStroke && typeof progressStrokeWidth === "number" && progressStrokeWidth > 0
                                ? `${progressStrokeWidth}px ${progressStrokeColor}`
                                : undefined,
                            textShadow:
                              progressGlow && typeof progressGlowBlur === "number" && progressGlowBlur > 0
                                ? `0 0 ${progressGlowBlur}px ${progressGlowColor}, 0 0 ${progressGlowBlur * 2}px ${progressGlowColor}`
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
