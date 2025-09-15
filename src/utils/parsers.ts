import { API_URL } from "../constants/api";
import { audioPresets, type AudioPresetName } from "../constants/audio";
import { buyBotColorPresets, marketCapColorPresets, type ColorPresetName } from "../constants/color";
import { GIF_URL_SET } from "../constants/gifs";
import { MarketCapGoal } from "../types/market-cap-goal";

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

export interface MarketCapWidgetConfig {
  token: string;
  goals: MarketCapGoal[];
  colorPreset: ColorPresetName;
  applyBackgroundOpacity: boolean;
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

  return {
    error: false,
    config: {
      token,
      goals,
      colorPreset: activeColorPreset,
      applyBackgroundOpacity,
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
