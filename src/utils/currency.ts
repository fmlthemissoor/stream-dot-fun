export const formatCurrency = (val: number) => {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}m`;
  if (val >= 10_000) return `${(val / 1000).toFixed(0)}k`;
  return val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

export function formatNumber(num: number, numberDecimals = 1) {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(numberDecimals)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(numberDecimals)}K`;
  return num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
