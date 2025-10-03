export interface StrokeSettings {
  enabled: boolean;
  width: number | "";
  color: string;
}

export interface GlowSettings {
  enabled: boolean;
  blur: number | "";
  color: string;
}

export interface FontStyleSettings {
  family: string;
  size: number | "";
  weight?: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  italic: boolean;
  stroke: StrokeSettings;
  glow: GlowSettings;
}

export interface AllFontStyles {
  marketCap: FontStyleSettings;
  goals: FontStyleSettings;
  progress: FontStyleSettings;
}

export type FontStyleKey = keyof AllFontStyles;
