/*
  StatsGrid
  ---------
  Layout component that composes 6 StatCell items into a 3×2 grid.
  Accepts pre-formatted numbers and optional trend values. Keeps all
  styling consistent across cards.
*/
import React from "react";

// Local inner presentational cell used only by this grid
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
  /** Current adjusted viewers. */
  viewers: number;
  /** Viewers per-minute trend (positive/negative to show arrow). */
  viewersTrend?: number;
  /** Exact messages in the last 5 minutes. */
  msgs5m: number;
  /** Messages-per-minute trend. */
  msgsTrend?: number;
  /** Current market cap (USD). */
  marketCap: number;
  /** Market-cap-per-minute trend. */
  marketCapTrend?: number;
  /** Total number of previous streams (clips total). */
  prevStreams: number;
  /** Averaged messages per minute (10-minute window / 10). */
  mpm: number;
  /** Formatter to compact large numbers (e.g., 12.3k, 4.5M). */
  formatCompact: (n: number) => string;
};

const StatsGridBase: React.FC<StatsGridProps> = ({
  viewers,
  viewersTrend,
  msgs5m,
  msgsTrend,
  marketCap,
  marketCapTrend,
  prevStreams,
  mpm,
  formatCompact,
}) => (
  <div className="mt-3 grid grid-cols-3 gap-2">
    <StatCell value={`${viewers}`} label="viewers" trend={viewersTrend} up={0.15} down={-0.15} />
    <StatCell value={`${msgs5m}`} label="msgs last 5m" trend={msgsTrend} up={0.1} down={-0.1} />
    <StatCell value={`${formatCompact(marketCap)}`} label="current mc" trend={marketCapTrend} up={0.05} down={-0.05} />
    <StatCell value={`${prevStreams}`} label="prev streams" />
    <StatCell value={`${mpm.toFixed(1)}`} label="mpm" />
    <StatCell value="—" label="Placeholder" />
  </div>
);

export const StatsGrid = React.memo(StatsGridBase);
