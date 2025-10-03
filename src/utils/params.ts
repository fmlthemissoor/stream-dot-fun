import { FontStyleSettings } from "../types/font-style";

export const setFontStyleParams = (
  params: URLSearchParams,
  fontStyle: FontStyleSettings,
  prefix: {
    family: string;
    size: string;
    weight: string;
    italic: string;
    strokeEnabled: string;
    strokeWidth: string;
    strokeColor: string;
    glowEnabled: string;
    glowBlur: string;
    glowColor: string;
  },
) => {
  // Only set family if it's not "Default" (which means use browser default)
  if (fontStyle.family && fontStyle.family !== "Default") {
    params.set(prefix.family, fontStyle.family);
  }
  if (typeof fontStyle.size === "number" && fontStyle.size > 0) params.set(prefix.size, String(fontStyle.size));
  if (typeof fontStyle.weight === "number" && fontStyle.weight > 0) params.set(prefix.weight, String(fontStyle.weight));
  if (fontStyle.italic) params.set(prefix.italic, "1");

  if (fontStyle.stroke.enabled) {
    params.set(prefix.strokeEnabled, "1");
    if (typeof fontStyle.stroke.width === "number" && fontStyle.stroke.width > 0)
      params.set(prefix.strokeWidth, String(fontStyle.stroke.width));
    if (fontStyle.stroke.color) params.set(prefix.strokeColor, fontStyle.stroke.color);
  }

  if (fontStyle.glow.enabled) {
    params.set(prefix.glowEnabled, "1");
    if (typeof fontStyle.glow.blur === "number" && fontStyle.glow.blur > 0)
      params.set(prefix.glowBlur, String(fontStyle.glow.blur));
    if (fontStyle.glow.color) params.set(prefix.glowColor, fontStyle.glow.color);
  }
};
