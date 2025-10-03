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
  align: "left" | "center" | "right";
  progressBarWidthPercent?: number;
  colorOverrides?: {
    marketCapText?: string;
    goalText?: string;
    goalReachedText?: string;
    progressBarFill?: string;
    progressPercentText?: string;
    progressBarBg?: string;
  };
  fontOverrides?: {
    marketCap?: {
      family?: string;
      sizePx?: number;
      weight?: number;
      italic?: boolean;
      stroke?: { enabled?: boolean; widthPx?: number; color?: string };
      glow?: { enabled?: boolean; blurPx?: number; color?: string };
    };
    goals?: {
      family?: string;
      sizePx?: number;
      weight?: number;
      italic?: boolean;
      stroke?: { enabled?: boolean; widthPx?: number; color?: string };
      glow?: { enabled?: boolean; blurPx?: number; color?: string };
    };
    progress?: {
      family?: string;
      sizePx?: number;
      weight?: number;
      italic?: boolean;
      stroke?: { enabled?: boolean; widthPx?: number; color?: string };
      glow?: { enabled?: boolean; blurPx?: number; color?: string };
    };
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
  const alignParam = (searchParams.get("align") || "center").toLowerCase();
  const allowedAlign: Array<"left" | "center" | "right"> = ["left", "center", "right"];
  const align: "left" | "center" | "right" = allowedAlign.includes(alignParam as any) ? (alignParam as any) : "center";

  // Optional progress bar width percent
  let progressBarWidthPercent: number | undefined = undefined;
  const pbwRaw = searchParams.get("pbw") || searchParams.get("progressBarWidth");
  if (pbwRaw) {
    const parsed = parseInt(pbwRaw, 10);
    if (!isNaN(parsed)) {
      // Clamp between 10% and 100%
      progressBarWidthPercent = Math.max(10, Math.min(parsed, 100));
    }
  }

  // Optional color overrides (only when provided)
  // Short keys (preferred) with fallback to long keys for backwards compatibility
  const mcColor = searchParams.get("mc") || searchParams.get("mcColor") || undefined;
  const goalColor = searchParams.get("gc") || searchParams.get("goalColor") || undefined;
  const goalReachedColor = searchParams.get("grc") || searchParams.get("goalReachedColor") || undefined;
  const progressBarColor = searchParams.get("pfc") || searchParams.get("progressBarColor") || undefined;
  const progressPercentColor = searchParams.get("ppc") || searchParams.get("progressPercentColor") || undefined;
  const progressBarBgColor = searchParams.get("pbc") || searchParams.get("progressBarBgColor") || undefined;

  const colorOverrides =
    mcColor || goalColor || goalReachedColor || progressBarColor || progressPercentColor || progressBarBgColor
      ? {
          marketCapText: mcColor,
          goalText: goalColor,
          goalReachedText: goalReachedColor,
          progressBarFill: progressBarColor,
          progressPercentText: progressPercentColor,
          progressBarBg: progressBarBgColor,
        }
      : undefined;

  // Font overrides: short keys preferred with long key fallback
  const mf = searchParams.get("mf") || undefined;
  const mfsRaw = searchParams.get("mfs") || undefined;
  const gf = searchParams.get("gf") || undefined;
  const gfsRaw = searchParams.get("gfs") || undefined;
  const pf = searchParams.get("pf") || undefined;
  const pfsRaw = searchParams.get("pfs") || undefined;

  const mfs = mfsRaw ? parseInt(mfsRaw, 10) : undefined;
  const gfs = gfsRaw ? parseInt(gfsRaw, 10) : undefined;
  const pfs = pfsRaw ? parseInt(pfsRaw, 10) : undefined;
  // Stroke flags and settings (short keys)
  const mst = searchParams.get("mst") === "true" || searchParams.get("mst") === "1";
  const mswRaw = searchParams.get("msw") || undefined;
  const msw = mswRaw ? parseInt(mswRaw, 10) : undefined;
  const msc = searchParams.get("msc") || undefined;
  const gst = searchParams.get("gst") === "true" || searchParams.get("gst") === "1";
  const gswRaw = searchParams.get("gsw") || undefined;
  const gsw = gswRaw ? parseInt(gswRaw, 10) : undefined;
  const gsc = searchParams.get("gsc") || undefined;
  const pst = searchParams.get("pst") === "true" || searchParams.get("pst") === "1";
  const pswRaw = searchParams.get("psw") || undefined;
  const psw = pswRaw ? parseInt(pswRaw, 10) : undefined;
  const psc = searchParams.get("psc") || undefined;
  // Glow flags/settings
  const mg = searchParams.get("mg") === "true" || searchParams.get("mg") === "1";
  const mgbRaw = searchParams.get("mgb") || undefined;
  const mgb = mgbRaw ? parseInt(mgbRaw, 10) : undefined;
  const mgc = searchParams.get("mgc") || undefined;
  const gg = searchParams.get("gg") === "true" || searchParams.get("gg") === "1";
  const ggbRaw = searchParams.get("ggb") || undefined;
  const ggb = ggbRaw ? parseInt(ggbRaw, 10) : undefined;
  const ggc = searchParams.get("ggc") || undefined;
  const pg = searchParams.get("pg") === "true" || searchParams.get("pg") === "1";
  const pgbRaw = searchParams.get("pgb") || undefined;
  const pgb = pgbRaw ? parseInt(pgbRaw, 10) : undefined;
  const pgc = searchParams.get("pgc") || undefined;

  // Weight/Italic flags (short keys)
  const mwRaw = searchParams.get("mw") || undefined;
  const mw = mwRaw ? parseInt(mwRaw, 10) : undefined;
  const mi = searchParams.get("mi") === "true" || searchParams.get("mi") === "1";
  const gwRaw = searchParams.get("gw") || undefined;
  const gw = gwRaw ? parseInt(gwRaw, 10) : undefined;
  const gi = searchParams.get("gi") === "true" || searchParams.get("gi") === "1";
  const pwRaw = searchParams.get("pw") || undefined;
  const pw = pwRaw ? parseInt(pwRaw, 10) : undefined;
  const pi = searchParams.get("pi") === "true" || searchParams.get("pi") === "1";

  const fontOverrides =
    mf ||
    mfs ||
    mw ||
    mi ||
    gf ||
    gfs ||
    gw ||
    gi ||
    pf ||
    pfs ||
    pw ||
    pi ||
    mst ||
    msw ||
    msc ||
    gst ||
    gsw ||
    gsc ||
    pst ||
    psw ||
    psc ||
    mg ||
    mgb ||
    mgc ||
    gg ||
    ggb ||
    ggc ||
    pg ||
    pgb ||
    pgc
      ? {
          marketCap: {
            family: mf || undefined,
            sizePx: typeof mfs === "number" && !isNaN(mfs) && mfs > 0 ? mfs : undefined,
            weight: typeof mw === "number" && !isNaN(mw) && mw >= 100 && mw <= 900 ? mw : undefined,
            italic: mi || undefined,
            stroke: mst || msw || msc ? { enabled: mst || undefined, widthPx: msw, color: msc } : undefined,
            glow: mg || mgb || mgc ? { enabled: mg || undefined, blurPx: mgb, color: mgc } : undefined,
          },
          goals: {
            family: gf || undefined,
            sizePx: typeof gfs === "number" && !isNaN(gfs) && gfs > 0 ? gfs : undefined,
            weight: typeof gw === "number" && !isNaN(gw) && gw >= 100 && gw <= 900 ? gw : undefined,
            italic: gi || undefined,
            stroke: gst || gsw || gsc ? { enabled: gst || undefined, widthPx: gsw, color: gsc } : undefined,
            glow: gg || ggb || ggc ? { enabled: gg || undefined, blurPx: ggb, color: ggc } : undefined,
          },
          progress: {
            family: pf || undefined,
            sizePx: typeof pfs === "number" && !isNaN(pfs) && pfs > 0 ? pfs : undefined,
            weight: typeof pw === "number" && !isNaN(pw) && pw >= 100 && pw <= 900 ? pw : undefined,
            italic: pi || undefined,
            stroke: pst || psw || psc ? { enabled: pst || undefined, widthPx: psw, color: psc } : undefined,
            glow: pg || pgb || pgc ? { enabled: pg || undefined, blurPx: pgb, color: pgc } : undefined,
          },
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
      progressBarWidthPercent,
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
