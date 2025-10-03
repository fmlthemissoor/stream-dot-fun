/**
 * Validates if a string is a valid hex color
 * @param hex - Color string to validate (with or without # prefix)
 * @returns true if valid hex color
 */
export const isValidHexColor = (hex: string): boolean => {
  // Allow with or without # prefix
  const hexPattern = /^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
  return hexPattern.test(hex);
};

/**
 * Normalizes a hex color to standard 6-digit format with # prefix
 * @param hex - Color string to normalize
 * @returns Normalized hex color (e.g., "#ff0000")
 */
export const normalizeHexColor = (hex: string): string => {
  // Add # if missing
  const normalized = hex.startsWith("#") ? hex : `#${hex}`;

  // Convert 3-digit to 6-digit hex
  if (normalized.length === 4) {
    const r = normalized[1];
    const g = normalized[2];
    const b = normalized[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }

  return normalized.toLowerCase();
};
