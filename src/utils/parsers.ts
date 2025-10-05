import { API_URL } from "../constants/api";
import { audioPresets, type AudioPresetName } from "../constants/audio";
import { buyBotColorPresets, marketCapColorPresets, type ColorPresetName } from "../constants/color";
import { GIF_URL_SET } from "../constants/gifs";
import { MarketCapGoal } from "../types/market-cap-goal";
import { FontStyleSettings, StrokeSettings, GlowSettings } from "../types/font-style";
import {
  Alignment,
  ColorOverrides,
  ProgressBarConfig,
  ProgressPercentPosition,
  PROGRESS_PERCENT_POSITIONS,
  SpacingConfig,
} from "../types/widget-config";

// Helper functions
const parseIntOrUndefined = (value: string | null): number | undefined => {
  if (!value) return undefined;

  const parsed = parseInt(value, 10);
  return !isNaN(parsed) ? parsed : undefined;
};

const parseBoolFlag = (value: string | null): boolean => value === "true" || value === "1";

export interface BuyBotWidgetConfig {
  token: string;
  valueTiers: [number, number, number];
  gifTiers: [string, string, string];
  colorPreset: ColorPresetName;
  audioPreset: AudioPresetName;
  volume: number;
  applyBackgroundOpacity: boolean;
}

export const parseBuyBotWidgetConfig = (
  searchParams: URLSearchParams,
): { error: boolean; config: BuyBotWidgetConfig | null } => {
  const token = searchParams.get("token");
  if (!token) {
    return { error: true, config: null };
  }

  const value1 = parseFloat(searchParams.get("value1") || "");
  const value2 = parseFloat(searchParams.get("value2") || "");
  const value3 = parseFloat(searchParams.get("value3") || "");
  if (isNaN(value1) || isNaN(value2) || isNaN(value3) || value1 <= 0 || value2 <= value1 || value3 <= value2) {
    return { error: true, config: null };
  }
  const gifTier1 = searchParams.get("gifTier1") || "";
  const gifTier2 = searchParams.get("gifTier2") || "";
  const gifTier3 = searchParams.get("gifTier3") || "";
  if (!GIF_URL_SET.has(gifTier1) || !GIF_URL_SET.has(gifTier2) || !GIF_URL_SET.has(gifTier3)) {
    return { error: true, config: null };
  }

  const colorPresetQuery = searchParams.get("colorPreset");
  let activeColorPreset: ColorPresetName = "light"; // Default to 'light'
  if (colorPresetQuery && colorPresetQuery in buyBotColorPresets) {
    activeColorPreset = colorPresetQuery as ColorPresetName;
  }

  const audioPresetRaw = searchParams.get("audio");
  let activeAudioPreset: AudioPresetName = "off"; // Default to 'off'
  if (audioPresetRaw && audioPresetRaw in audioPresets) {
    activeAudioPreset = audioPresetRaw as AudioPresetName;
  }

  let volume = 1.0;
  const volumeQuery = searchParams.get("volume");
  if (volumeQuery !== null) {
    const parsedVolume = parseFloat(volumeQuery);
    if (!isNaN(parsedVolume) && parsedVolume >= 0 && parsedVolume <= 1) {
      volume = parsedVolume;
    }
  }

  const applyBackgroundOpacity = searchParams.get("bgOpacity") === "true";

  const newConfig: BuyBotWidgetConfig = {
    token,
    valueTiers: [value1, value2, value3],
    gifTiers: [gifTier1, gifTier2, gifTier3],
    colorPreset: activeColorPreset,
    audioPreset: activeAudioPreset,
    volume,
    applyBackgroundOpacity,
  };
  return { error: false, config: newConfig };
};

// Helper: Parse stroke settings from URL params (presence = enabled)
const parseStroke = (widthPx?: number, color?: string): StrokeSettings | undefined => {
  if (widthPx === undefined && !color) return undefined;

  return {
    widthPx: Math.max(1, widthPx ?? 1),
    color: color ?? "#ffffff",
  };
};

// Helper: Parse glow settings from URL params (presence = enabled)
const parseGlow = (blurPx?: number, color?: string): GlowSettings | undefined => {
  if (blurPx === undefined && !color) return undefined;
  return {
    blurPx: Math.max(1, blurPx ?? 1),
    color: color ?? "#ffffff",
  };
};

// Helper: Parse font style from URL params
const parseFontOverride = (params: {
  family?: string;
  sizePx?: number;
  weight?: number;
  italic?: boolean;
  strokeWidthPx?: number;
  strokeColor?: string;
  glowBlurPx?: number;
  glowColor?: string;
}): Partial<FontStyleSettings> | undefined => {
  const { family, sizePx, weight, italic, strokeWidthPx, strokeColor, glowBlurPx, glowColor } = params;

  // If no params provided, return undefined
  if (!family && !sizePx && !weight && !italic && !strokeWidthPx && !strokeColor && !glowBlurPx && !glowColor) {
    return undefined;
  }

  return {
    family,
    sizePx,
    weight: weight as FontStyleSettings["weight"],
    italic: italic ?? false,
    stroke: parseStroke(strokeWidthPx, strokeColor),
    glow: parseGlow(glowBlurPx, glowColor),
  };
};

export interface MarketCapWidgetConfig {
  token: string;
  goals: MarketCapGoal[];
  colorPreset: ColorPresetName;
  applyBackgroundOpacity: boolean;
  align?: "left" | "center" | "right";
  progressBarConfig?: Partial<ProgressBarConfig>;
  spacingConfig?: Partial<SpacingConfig>;
  colorOverrides?: Partial<ColorOverrides>;
  fontOverrides?: {
    marketCap?: Partial<FontStyleSettings>;
    goals?: Partial<FontStyleSettings>;
    progress?: Partial<FontStyleSettings>;
  };
}

export const parseMarketCapWidgetConfig = (
  searchParams: URLSearchParams,
): { error: boolean; config: MarketCapWidgetConfig | null } => {
  const token = searchParams.get("token");
  if (!token) {
    return { error: true, config: null };
  }

  const goals: MarketCapGoal[] = [];
  for (let i = 1; i <= 3; i++) {
    const capGoal = searchParams.get(`capGoal${i}`);
    if (capGoal) {
      const parsedCapGoal = parseFloat(capGoal);
      if (!isNaN(parsedCapGoal) && parsedCapGoal > 0) {
        goals.push({
          value: parsedCapGoal,
          text: searchParams.get(`customText${i}`) || `Market cap goal ${i}`,
          reached: false,
        });
      }
    }
  }

  const colorPresetQuery = searchParams.get("colorPreset");
  let activeColorPreset: ColorPresetName = "light";
  if (colorPresetQuery && colorPresetQuery in marketCapColorPresets) {
    activeColorPreset = colorPresetQuery as ColorPresetName;
  }

  const applyBackgroundOpacity = searchParams.get("bgOpacity") === "true";

  // Alignment parsing with default
  const alignRaw = (searchParams.get("align") || "center").toLowerCase();
  const align: Alignment = ["left", "center", "right"].includes(alignRaw) ? (alignRaw as Alignment) : "center";

  // Optional progress bar config
  const progressBarConfig: Partial<ProgressBarConfig> | undefined = (() => {
    const widthRaw = searchParams.get("pbw");
    const thicknessRaw = searchParams.get("pbt");
    const radiusRaw = searchParams.get("pbr");
    const positionRaw = searchParams.get("ppp");

    if (!widthRaw && !thicknessRaw && !radiusRaw && !positionRaw) {
      return undefined;
    }

    const config: Partial<ProgressBarConfig> = {};

    if (widthRaw) {
      const parsed = parseInt(widthRaw, 10);
      if (!isNaN(parsed)) {
        config.widthPercent = Math.max(20, Math.min(parsed, 100));
      }
    }

    if (thicknessRaw) {
      const parsed = parseInt(thicknessRaw, 10);
      if (!isNaN(parsed)) {
        config.thicknessPx = Math.max(4, Math.min(parsed, 40));
      }
    }

    if (radiusRaw) {
      const parsed = parseInt(radiusRaw, 10);
      if (!isNaN(parsed)) {
        config.borderRadiusPx = Math.max(0, Math.min(parsed, 50));
      }
    }

    if (positionRaw) {
      if (PROGRESS_PERCENT_POSITIONS.includes(positionRaw as ProgressPercentPosition)) {
        config.percentPosition = positionRaw as ProgressPercentPosition;
      }
    }

    return Object.keys(config).length > 0 ? config : undefined;
  })();

  // Optional spacing config
  const spacingConfig: Partial<SpacingConfig> | undefined = (() => {
    const marketCapToGoalsRaw = searchParams.get("smg");
    const goalsToProgressRaw = searchParams.get("sgp");

    if (!marketCapToGoalsRaw && !goalsToProgressRaw) {
      return undefined;
    }

    const config: Partial<SpacingConfig> = {};

    if (marketCapToGoalsRaw) {
      const parsed = parseInt(marketCapToGoalsRaw, 10);
      if (!isNaN(parsed)) {
        config.marketCapToGoalsPx = Math.max(0, Math.min(parsed, 200));
      }
    }

    if (goalsToProgressRaw) {
      const parsed = parseInt(goalsToProgressRaw, 10);
      if (!isNaN(parsed)) {
        config.goalsToProgressPx = Math.max(0, Math.min(parsed, 200));
      }
    }

    return Object.keys(config).length > 0 ? config : undefined;
  })();

  // Optional color overrides (only when provided)
  const colorOverrides: Partial<ColorOverrides> | undefined = (() => {
    const mcColor = searchParams.get("mcColor") || undefined;
    const goalColor = searchParams.get("goalColor") || undefined;
    const goalReachedColor = searchParams.get("goalReachedColor") || undefined;
    const progressBarColor = searchParams.get("progressBarColor") || undefined;
    const progressPercentColor = searchParams.get("progressPercentColor") || undefined;
    const progressBarBgColor = searchParams.get("progressBarBgColor") || undefined;

    if (
      !mcColor &&
      !goalColor &&
      !goalReachedColor &&
      !progressBarColor &&
      !progressPercentColor &&
      !progressBarBgColor
    ) {
      return undefined;
    }

    return {
      marketCapText: mcColor,
      goalText: goalColor,
      goalReachedText: goalReachedColor,
      progressBarFill: progressBarColor,
      progressPercentText: progressPercentColor,
      progressBarBg: progressBarBgColor,
    };
  })();

  // Font overrides using helper functions for cleaner parsing
  const validateWeight = (weight?: number): FontStyleSettings["weight"] | undefined => {
    if (weight === undefined) return undefined;

    return weight >= 100 && weight <= 900 ? (weight as FontStyleSettings["weight"]) : undefined;
  };

  // Parse Market Cap font
  const marketCapFont = parseFontOverride({
    family: searchParams.get("mf") || undefined,
    sizePx: parseIntOrUndefined(searchParams.get("mfs")),
    weight: validateWeight(parseIntOrUndefined(searchParams.get("mw"))),
    italic: parseBoolFlag(searchParams.get("mi")),
    strokeWidthPx: parseIntOrUndefined(searchParams.get("msw")),
    strokeColor: searchParams.get("msc") || undefined,
    glowBlurPx: parseIntOrUndefined(searchParams.get("mgb")),
    glowColor: searchParams.get("mgc") || undefined,
  });

  // Parse Goals font
  const goalsFont = parseFontOverride({
    family: searchParams.get("gf") || undefined,
    sizePx: parseIntOrUndefined(searchParams.get("gfs")),
    weight: validateWeight(parseIntOrUndefined(searchParams.get("gw"))),
    italic: parseBoolFlag(searchParams.get("gi")),
    strokeWidthPx: parseIntOrUndefined(searchParams.get("gsw")),
    strokeColor: searchParams.get("gsc") || undefined,
    glowBlurPx: parseIntOrUndefined(searchParams.get("ggb")),
    glowColor: searchParams.get("ggc") || undefined,
  });

  // Parse Progress font
  const progressFont = parseFontOverride({
    family: searchParams.get("pf") || undefined,
    sizePx: parseIntOrUndefined(searchParams.get("pfs")),
    weight: validateWeight(parseIntOrUndefined(searchParams.get("pw"))),
    italic: parseBoolFlag(searchParams.get("pi")),
    strokeWidthPx: parseIntOrUndefined(searchParams.get("psw")),
    strokeColor: searchParams.get("psc") || undefined,
    glowBlurPx: parseIntOrUndefined(searchParams.get("pgb")),
    glowColor: searchParams.get("pgc") || undefined,
  });

  const fontOverrides =
    marketCapFont || goalsFont || progressFont
      ? {
          marketCap: marketCapFont,
          goals: goalsFont,
          progress: progressFont,
        }
      : undefined;

  return {
    error: false,
    config: {
      token,
      goals,
      colorPreset: activeColorPreset,
      applyBackgroundOpacity,
      align,
      progressBarConfig,
      spacingConfig,
      colorOverrides,
      fontOverrides,
    },
  };
};

export interface ChatWidgetConfig {
  token: string;
  ttsEnabled: boolean;
  minTokenAmount: number;
  style: "classic" | "pump-fun";
  removeAvatars: boolean;
  width: string;
  height: string;
  blacklist: string[];
  relayUrl: string;
}

export const parseChatWidgetConfig = (
  searchParams: URLSearchParams,
): { error: boolean; config: ChatWidgetConfig | null } => {
  const token = searchParams.get("token");
  if (!token || token.trim() === "") {
    return { error: true, config: null };
  }

  const ttsEnabled = searchParams.get("ttsEnabled") === "true";
  const minTokenAmount = parseFloat(searchParams.get("minTokenAmount") || "0");

  const styleParam = searchParams.get("style");
  const style = styleParam === "classic" ? "classic" : "pump-fun";

  const removeAvatars = searchParams.get("removeAvatars") === "true";

  const width = searchParams.get("width") || "600";
  const height = searchParams.get("height") || "600";

  const blacklistParam = searchParams.get("blacklist");
  const blacklist = blacklistParam ? blacklistParam.toLowerCase().split(",") : [];

  const relayUrl = searchParams.get("relayUrl") || API_URL.replace("http", "ws");

  // Sanitize relayUrl
  let sanitizedRelayUrl = relayUrl;
  if (sanitizedRelayUrl.startsWith("http")) {
    sanitizedRelayUrl = sanitizedRelayUrl.replace(/^http/, "ws");
  }
  sanitizedRelayUrl = sanitizedRelayUrl.replace(/\/$/, "");

  return {
    error: false,
    config: {
      token,
      ttsEnabled,
      minTokenAmount,
      style,
      removeAvatars,
      width,
      height,
      blacklist,
      relayUrl: sanitizedRelayUrl,
    },
  };
};
