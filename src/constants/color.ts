export type ColorPresetName = "light" | "dark" | "bright";

export interface BuyBotColorPreset {
  walletAddress: string;
  actionWord: string;
  buyAmount: string;
  previewBoxBG: string;
}

export const buyBotColorPresets: Record<ColorPresetName, BuyBotColorPreset> = {
  light: { walletAddress: "#cbf8d8", actionWord: "#FFFFFF", buyAmount: "#e7ffb4", previewBoxBG: "rgba(0, 0, 0, 0.1)" },
  dark: {
    walletAddress: "#00640e",
    actionWord: "#000000",
    buyAmount: "#a78d24",
    previewBoxBG: "rgba(255, 255, 255, 1.0)",
  },
  bright: {
    walletAddress: "#8dff9d",
    actionWord: "#FFFFFF",
    buyAmount: "#ffe166",
    previewBoxBG: "rgba(0, 0, 0, 0.1)",
  },
};

export interface MarketCapColorPreset {
  marketCapText: string;
  goalText: string;
  progressBarFill: string;
  progressPercentText: string;
  previewBoxBG: string;
  goalReachedText: string;
}

export const marketCapColorPresets: Record<ColorPresetName, MarketCapColorPreset> = {
  light: {
    marketCapText: "#FFFFFF",
    goalText: "#cbf8d8",
    progressBarFill: "#cbf8d8",
    progressPercentText: "#FFFFFF",
    previewBoxBG: "rgba(0, 0, 0, 0.1)",
    goalReachedText: "#a1c6ad",
  },
  dark: {
    marketCapText: "#000000",
    goalText: "#8dff9d",
    progressBarFill: "#8dff9d",
    progressPercentText: "#000000",
    previewBoxBG: "rgba(255, 255, 255, 1.0)",
    goalReachedText: "#6abf7a",
  },
  bright: {
    marketCapText: "#8dff9d",
    goalText: "#ffe166",
    progressBarFill: "#ffe166",
    progressPercentText: "#FFFFFF",
    previewBoxBG: "rgba(0, 0, 0, 0.1)",
    goalReachedText: "#d9bd56",
  },
};

export type TokenBurnColorPresetName = "light" | "dark" | "bright" | "basedd";
export const tokenBurnColorPresets = {
  light: {
    tokenBurnText: "#FFFFFF",
    goalText: "#cbf8d8",
    progressBarFill: "#cbf8d8",
    progressPercentText: "#FFFFFF",
    previewBoxBG: "rgba(0, 0, 0, 0.1)",
    goalReachedText: "#a1c6ad",
  },
  dark: {
    tokenBurnText: "#000000",
    goalText: "#8dff9d",
    progressBarFill: "#8dff9d",
    progressPercentText: "#000000",
    previewBoxBG: "rgba(255, 255, 255, 1.0)",
    goalReachedText: "#6abf7a",
  },
  bright: {
    tokenBurnText: "#8dff9d",
    goalText: "#ffe166",
    progressBarFill: "#ffe166",
    progressPercentText: "#FFFFFF",
    previewBoxBG: "rgba(0, 0, 0, 0.1)",
    goalReachedText: "#d9bd56",
  },
  basedd: {
    tokenBurnText: "#000000",
    goalText: "#000000",
    progressBarFill: "#FFFFFF",
    progressPercentText: "#000000",
    previewBoxBG: "rgb(255, 255, 255)",
    goalReachedText: "#000000",
  },
};

export type SubathonColorPresetName = "light" | "dark" | "bright";

export const subathonColorPresets: Record<
  SubathonColorPresetName,
  { titleText: string; timerText: string; previewBoxBG: string }
> = {
  light: {
    titleText: "#FFFFFF",
    timerText: "#cbf8d8",
    previewBoxBG: "rgba(0, 0, 0, 0.1)",
  },
  dark: {
    titleText: "#000000",
    timerText: "#8dff9d",
    previewBoxBG: "rgba(255, 255, 255, 1.0)",
  },
  bright: {
    titleText: "#ffe166",
    timerText: "#8dff9d",
    previewBoxBG: "rgba(0, 0, 0, 0.1)",
  },
};
