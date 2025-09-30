// List of boosted tokens (contract addresses) and their additive boost factor
// --------------------------------------------------------------------------
// The boost factor is applied as a *flat additive bonus* to the raw trending
// score *after* it has been normalized (0‒1) and EWMA-smoothed.
//
// Guidelines for choosing a boost value:
//   0.00  – no boost (default)
//   0.05  – small nudge, barely affects ordering unless scores are close
//   0.10  – noticeable promotion, but still allows organic streams to outrank
//   0.15  – strong push; use sparingly
//   0.20+ – very strong, will likely keep the token near the top constantly
//
// IMPORTANT:  The *final* trending score is clamped to 1.0, so an excessively
// large boost will just cap out and waste the extra head-room.
//
// Example placeholder values below – replace with real contract addresses.
// NOTE: keep addresses **lower-case** for consistent look-ups.

const RAW_BOOSTED_TOKENS: Record<string, number> = {
  //  "GKLR16wfDuXW5AUZgsYiP52cRFChEmqmYn9upRGurAT7": 0.2,
  // "F1ct1on4lC0ntr4ctAddre55.................": 0.15,
};

// Normalised map (all-lowercase keys) for reliable look-ups
export const BOOSTED_TOKENS: Record<string, number> = Object.fromEntries(
  Object.entries(RAW_BOOSTED_TOKENS).map(([k, v]) => [k.toLowerCase(), v]),
);

/**
 * Returns the boost amount (0-1 range) for a given contract address.
 * Contract addresses are compared case-insensitively.
 */
export function getBoostFor(address: string | undefined): number {
  if (!address) return 0;
  const key = address.toLowerCase();
  return BOOSTED_TOKENS[key] ?? 0;
}
