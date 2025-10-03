import { FontStyleSettings } from "../types/font-style";

export const setFontStyleParams = (
  params: URLSearchParams,
  fontStyle: FontStyleSettings,
  prefix: {
    family: string;
    size: string;
    weight: string;
    italic: string;
    strokeWidth: string;
    strokeColor: string;
    glowBlur: string;
    glowColor: string;
  },
) => {
  if (fontStyle.family) {
    params.set(prefix.family, fontStyle.family);
  }
  if (fontStyle.sizePx && fontStyle.sizePx > 0) params.set(prefix.size, String(fontStyle.sizePx));
  if (fontStyle.weight && fontStyle.weight > 0) params.set(prefix.weight, String(fontStyle.weight));
  if (fontStyle.italic) params.set(prefix.italic, "1");

  // Stroke: presence of stroke object = enabled
  if (fontStyle.stroke) {
    if (fontStyle.stroke.widthPx > 0) params.set(prefix.strokeWidth, String(fontStyle.stroke.widthPx));
    if (fontStyle.stroke.color) params.set(prefix.strokeColor, fontStyle.stroke.color);
  }

  // Glow: presence of glow object = enabled
  if (fontStyle.glow) {
    if (fontStyle.glow.blurPx > 0) params.set(prefix.glowBlur, String(fontStyle.glow.blurPx));
    if (fontStyle.glow.color) params.set(prefix.glowColor, fontStyle.glow.color);
  }
};
