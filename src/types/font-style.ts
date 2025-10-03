export interface StrokeSettings {
  widthPx: number;
  color: string;
}

export interface GlowSettings {
  blurPx: number;
  color: string;
}

export interface FontStyleSettings {
  family: string;
  sizePx?: number;
  weight?: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  italic: boolean;
  stroke?: StrokeSettings;
  glow?: GlowSettings;
}

export interface AllFontStyles {
  marketCap: FontStyleSettings;
  goals: FontStyleSettings;
  progress: FontStyleSettings;
}

export type FontStyleKey = keyof AllFontStyles;
