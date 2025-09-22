export function formatTimeAgo(startMs: number): string {
  const diffMs = Date.now() - startMs;
  const totalMinutes = Math.max(0, Math.floor(diffMs / 60000));
  if (totalMinutes < 60) return `${totalMinutes}m ago`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) return `${hours}h${minutes > 0 ? ` ${minutes}m` : ""} ago`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return `${days}d${remHours > 0 ? ` ${remHours}h` : ""} ago`;
}

export function formatUpdatedAgo(ts: number): string {
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m${s ? ` ${s}s` : ""} ago`;
}

export function formatNumberCompact(value: number, digits = 1): string {
  return Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: digits,
  }).format(value);
}
