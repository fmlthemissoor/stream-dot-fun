export const AVAILABLE_FONTS = [
  "Arial",
  "Amatic SC",
  "Audiowide",
  "Baloo 2",
  "Bangers",
  "Bebas Neue",
  "Black Ops One",
  "Bungee",
  "Bungee Shade",
  "Cinzel Decorative",
  "Codystar",
  "Creepster",
  "DM Sans",
  "Fredoka",
  "Gloria Hallelujah",
  "Inter",
  "Lobster",
  "Luckiest Guy",
  "MedievalSharp",
  "Monoton",
  "Orbitron",
  "Pacifico",
  "Permanent Marker",
  "Poiret One",
  "Ranchers",
  "Righteous",
  "Ruslan Display",
  "Shadows Into Light",
  "Staatliches",
  "Teko",
  "UnifrakturMaguntia",
];

export const FONT_CAPABILITIES: Record<
  string,
  { supportsBold: boolean; supportsItalic: boolean; fallback: string; availableWeights?: number[] }
> = {
  Arial: { supportsBold: true, supportsItalic: true, fallback: "sans-serif", availableWeights: [400, 700] },
  Inter: {
    supportsBold: true,
    supportsItalic: true,
    fallback: "Arial, sans-serif",
    availableWeights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
  },
  "DM Sans": {
    supportsBold: true,
    supportsItalic: true,
    fallback: "Arial, sans-serif",
    availableWeights: [100, 200, 300, 400, 500, 600, 700, 800, 900],
  },
  Bangers: { supportsBold: false, supportsItalic: false, fallback: "Arial, sans-serif", availableWeights: [400] },
  Creepster: { supportsBold: false, supportsItalic: false, fallback: "cursive", availableWeights: [400] },
  Lobster: { supportsBold: false, supportsItalic: false, fallback: "cursive", availableWeights: [400] },
  "Permanent Marker": { supportsBold: false, supportsItalic: false, fallback: "cursive", availableWeights: [400] },
  Monoton: { supportsBold: false, supportsItalic: false, fallback: "sans-serif", availableWeights: [400] },
  Righteous: { supportsBold: false, supportsItalic: false, fallback: "Arial, sans-serif", availableWeights: [400] },
  Audiowide: {
    supportsBold: false,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [400],
  },
  Orbitron: {
    supportsBold: true,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [400, 500, 600, 700, 800, 900],
  },
  "Black Ops One": {
    supportsBold: false,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [400],
  },
  Pacifico: { supportsBold: false, supportsItalic: false, fallback: "cursive", availableWeights: [400] },
  "Shadows Into Light": { supportsBold: false, supportsItalic: false, fallback: "cursive", availableWeights: [400] },
  "Gloria Hallelujah": { supportsBold: false, supportsItalic: false, fallback: "cursive", availableWeights: [400] },
  "Amatic SC": { supportsBold: true, supportsItalic: false, fallback: "cursive", availableWeights: [400, 700] },
  "Luckiest Guy": {
    supportsBold: false,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [400],
  },
  Ranchers: { supportsBold: false, supportsItalic: false, fallback: "Arial, sans-serif", availableWeights: [400] },
  Fredoka: {
    supportsBold: true,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [300, 400, 500, 600, 700],
  },
  "Cinzel Decorative": {
    supportsBold: true,
    supportsItalic: false,
    fallback: "serif",
    availableWeights: [400, 700, 900],
  },
  Staatliches: {
    supportsBold: false,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [400],
  },
  "Bebas Neue": { supportsBold: false, supportsItalic: false, fallback: "Arial, sans-serif", availableWeights: [400] },
  Bungee: { supportsBold: false, supportsItalic: false, fallback: "Arial, sans-serif", availableWeights: [400] },
  "Bungee Shade": {
    supportsBold: false,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [400],
  },
  "Baloo 2": {
    supportsBold: true,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [400, 500, 600, 700, 800],
  },
  "Poiret One": { supportsBold: false, supportsItalic: false, fallback: "sans-serif", availableWeights: [400] },
  Teko: {
    supportsBold: true,
    supportsItalic: false,
    fallback: "Arial, sans-serif",
    availableWeights: [300, 400, 500, 600, 700],
  },
  Codystar: { supportsBold: true, supportsItalic: true, fallback: "cursive", availableWeights: [300, 400] },
  "Ruslan Display": { supportsBold: false, supportsItalic: false, fallback: "serif", availableWeights: [400] },
  UnifrakturMaguntia: { supportsBold: false, supportsItalic: false, fallback: "serif", availableWeights: [400] },
  MedievalSharp: { supportsBold: false, supportsItalic: false, fallback: "serif", availableWeights: [400] },
};

/**
 * Returns the full font family string with fallbacks
 * @param fontFamily - The primary font family name
 * @returns Full font stack (e.g., "Inter, Arial, sans-serif")
 */
export const getFontStack = (fontFamily: string): string => {
  const capabilities = FONT_CAPABILITIES[fontFamily];
  if (!capabilities) {
    return `${fontFamily}, Arial, sans-serif`;
  }
  return `${fontFamily}, ${capabilities.fallback}`;
};
