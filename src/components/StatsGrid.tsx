/*
  StatsGrid
  ---------
  Purpose: Uniform 3×2 metrics grid shown on every stream card.

  What it shows (left→right, top→bottom):
  - msgs last 5m
  - mpm (messages per minute)
  - prev streams (total historical clips/streams)
  - 5m vol (USD)
  - 1h vol (USD)
  - 24h vol (USD)

  Props are already pre-formatted at the call-site when needed (e.g.,
  numbers compacted by formatters). We keep rendering concerns (layout,
  coloring, up/down arrows) here so all cards look consistent.
*/
import React from "react";

// Local inner presentational cell used only by this grid.
// - `trend` optionally controls a small up/down arrow beside the value.
// - `up` and `down` thresholds define what counts as meaningful change.
const StatCell: React.FC<{
  value: React.ReactNode;
  label: string;
  trend?: number;
  up?: number;
  down?: number;
}> = ({ value, label, trend, up = 0.1, down = -0.1 }) => (
  <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2 text-center">
    <div className="flex items-baseline justify-center text-white">
      <span className="text-sm font-semibold sm:text-base">{value}</span>
      {typeof trend === "number" ? (
        trend > up ? (
          <span className="ml-1 text-emerald-400">↑</span>
        ) : trend < down ? (
          <span className="ml-1 text-rose-400">↓</span>
        ) : null
      ) : null}
    </div>
    <div className="mt-0.5 text-[9px] text-gray-400">{label}</div>
  </div>
);

export type StatsGridProps = {
  /** Exact messages in the last 5 minutes. */
  msgs5m: number;
  /** Messages-per-minute trend. */
  msgsTrend?: number;
  /** Total number of previous streams (clips total). */
  prevStreams: number;
  /** Averaged messages per minute (10-minute window / 10). */
  mpm: number;
  /** 5m volume (USD) for the token, if available. */
  volume5m?: number;
  /** 1h volume (USD) for the token, if available. */
  volume1h?: number;
  /** 24h volume (USD) for the token, if available. */
  volume24h?: number;
  /** Formatter to compact large numbers (e.g., 12.3k, 4.5M). */
  formatCompact: (n: number) => string;
};

// Pure presentational grid. The caller decides which values to pass and
// how to format them (e.g., compact USD strings).
const StatsGridBase: React.FC<StatsGridProps> = ({
  msgs5m,
  msgsTrend,
  prevStreams,
  mpm,
  volume5m,
  volume1h,
  volume24h,
  formatCompact,
}) => (
  <div className="mt-3 grid grid-cols-3 gap-2">
    <StatCell value={`${msgs5m}`} label="msgs last 5m" trend={msgsTrend} up={0.1} down={-0.1} />
    <StatCell value={`${mpm.toFixed(1)}`} label="mpm" />
    <StatCell value={`${prevStreams}`} label="prev streams" />
    <StatCell value={volume5m !== undefined ? `${formatCompact(volume5m)}` : "—"} label="5m vol" />
    <StatCell value={volume1h !== undefined ? `${formatCompact(volume1h)}` : "—"} label="1h vol" />
    <StatCell value={volume24h !== undefined ? `${formatCompact(volume24h)}` : "—"} label="24h vol" />
  </div>
);

export const StatsGrid = React.memo(StatsGridBase);
