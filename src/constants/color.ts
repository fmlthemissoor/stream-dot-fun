export type ColorPresetName = "light" | "dark" | "bright";

export interface ColorPreset {
  walletAddress: string;
  actionWord: string;
  buyAmount: string;
}

export const colorPresets: Record<ColorPresetName, ColorPreset> = {
  light: { walletAddress: "#cbf8d8", actionWord: "#FFFFFF", buyAmount: "#e7ffb4" },
  dark: { walletAddress: "#00640e", actionWord: "#000000", buyAmount: "#a78d24" },
  bright: { walletAddress: "#8dff9d", actionWord: "#FFFFFF", buyAmount: "#ffe166" },
};
