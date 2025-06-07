export type AudioPresetName = "clean" | "brainrot" | "anime-girl" | "off";

export interface AudioPreset {
  tier1: string;
  tier2: string;
  tier3: string;
}

export const audioPresets: Record<Exclude<AudioPresetName, "off">, AudioPreset> = {
  clean: { tier1: "/sounds/clean-1.mp3", tier2: "/sounds/clean-2.mp3", tier3: "/sounds/clean-3.mp3" },
  brainrot: { tier1: "/sounds/brainrot-1.mp3", tier2: "/sounds/brainrot-2.mp3", tier3: "/sounds/brainrot-3.mp3" },
  "anime-girl": { tier1: "/sounds/anime-1.mp3", tier2: "/sounds/anime-2.mp3", tier3: "/sounds/anime-3.mp3" },
};
