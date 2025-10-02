/*
  StreamCard
  ----------
  Purpose: Single, reusable card used across Trending and the main grid.

  Visual structure (top → bottom):
  1) Thumbnail with soft gradient and two overlays (viewers, market cap)
  2) Title + subtitle (ticker | name)
  3) Creator handle (with optional verified badge) + followers
  4) Social icons row (Website/X/Telegram + Axiom/Padre/Photon + Copy CA)
  5) Description and optional "Livestream started X ago"
  6) Standard 3×2 StatsGrid (messages & volume)
  7) Children slot (chat/timestamps/etc.)

  Accessibility and interactions:
  - Entire card is keyboard-accessible with role="link" and opens href in a new tab.
  - Inner icon/button clicks stopPropagation so they don’t trigger the card click.
*/
import React, { useMemo } from "react";
import { HandleWithBadge } from "./HandleWithBadge";
import { SocialIcons, SocialLinks } from "./SocialIcons";
import { StatsGrid } from "./StatsGrid";
import { viewerIconSvg, marketCapIconSvg } from "../constants/svg";
import { getBoostFor } from "../constants/boostedTokens";

export type StreamCardProps = {
  href: string;
  thumbnail?: string;
  /** Stream title (falls back to token name). */
  title: string;
  /** Second line: e.g., TICKER | Name (plain text). */
  subtitle?: string;
  handle?: string;
  verified?: boolean;
  followers?: number;
  socials: SocialLinks;
  /** Contract address for copy functionality and DEX links */
  contractAddress?: string;
  description?: string;
  /** Pre-formatted "X ago" string for livestream start. */
  livestreamStartedAgo?: string;
  stats: {
    viewers: number;
    viewersTrend?: number;
    msgs5m: number;
    msgsTrend?: number;
    marketCap: number;
    marketCapTrend?: number;
    prevStreams: number;
    mpm: number;
    volume5m?: number;
    volume1h?: number;
    volume24h?: number;
  };
  /** If false, hides the 3×2 StatsGrid section (used for compact cards). */
  showStatsGrid?: boolean;
  /** Optional slot for additional content (e.g., chat bubble, timestamps, custom icon rows). */
  children?: React.ReactNode;
  // (no debug props in production)
};

const StreamCardBase: React.FC<StreamCardProps> = ({
  href,
  thumbnail,
  title,
  subtitle,
  handle,
  verified,
  followers,
  socials,
  contractAddress,
  description,
  livestreamStartedAgo,
  stats,
  showStatsGrid = true,
  children,
}) => {
  // Determine if this token is boosted
  const isBoosted = getBoostFor(contractAddress) > 0;
  const boostedBadge = isBoosted ? (
    <span
      className="rounded border border-amber-300/50 bg-amber-400/10 px-1 py-0.5 text-[9px] uppercase tracking-wide
        text-amber-200"
    >
      boosted
    </span>
  ) : null;
  // Memoize the HandleWithBadge component to prevent unnecessary re-renders during polling
  const handleNode = useMemo(() => {
    if (!handle) return null;
    return (
      <span className="tooltip" data-tip={verified ? "Verified creator" : undefined}>
        <HandleWithBadge handle={handle} verified={verified} />
      </span>
    );
  }, [handle, verified]);

  return (
    <div
      // Main card click handler: opens the stream's Pump.fun page in a new tab
      onClick={() => window.open(href, "_blank", "noopener,noreferrer")}
      className={`relative flex min-h-[220px] cursor-pointer flex-col rounded-2xl border border-white/20 bg-black p-4
        shadow-lg transition-colors hover:border-custom-pink/60 hover:bg-white/5 ${
        isBoosted
            ? "ring-1 ring-amber-300/60"
            : "" }`}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          window.open(href, "_blank", "noopener,noreferrer");
        }
      }}
    >
      {/* Thumbnail with overlays */}
      <div className="relative mb-4 h-32 w-full overflow-hidden rounded-xl">
        {thumbnail ? (
          <img src={thumbnail} alt={title} className="h-full w-full object-cover object-center" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-config-form-bg text-gray-500">No Image</div>
        )}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-b from-transparent
            to-black/70"
        />

        {/* Viewer count overlay - bottom left corner */}
        <div
          className="absolute bottom-1 left-1 flex items-center gap-1 rounded-md border border-gray-500/30 bg-black/70
            px-2 py-1 text-xs text-white backdrop-blur-sm"
        >
          <div className="text-gray-300" dangerouslySetInnerHTML={{ __html: viewerIconSvg(12) }} />
          <span className="font-semibold">{stats.viewers}</span>
          {stats.viewersTrend !== undefined && stats.viewersTrend !== 0 && (
            <span className={stats.viewersTrend > 0 ? "text-emerald-400" : "text-rose-400"}>
              {stats.viewersTrend > 0 ? "↑" : "↓"}
            </span>
          )}
        </div>

        {/* Market cap overlay - bottom right corner */}
        <div
          className="absolute bottom-1 right-1 flex items-center gap-1 rounded-md border border-gray-500/30 bg-black/70
            px-2 py-1 text-xs text-white backdrop-blur-sm"
        >
          <div className="text-gray-300" dangerouslySetInnerHTML={{ __html: marketCapIconSvg(12) }} />
          <span className="font-semibold">
            {new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(stats.marketCap)}
          </span>
          {stats.marketCapTrend !== undefined && stats.marketCapTrend !== 0 && (
            <span className={stats.marketCapTrend > 0 ? "text-emerald-400" : "text-rose-400"}>
              {stats.marketCapTrend > 0 ? "↑" : "↓"}
            </span>
          )}
        </div>
      </div>

      {/* Title, subtitle, handle, and social icons section */}
      <div className="mb-4">
        <span
          className="line-clamp-2 whitespace-normal break-words text-base font-extrabold leading-tight text-white
            sm:line-clamp-1 sm:text-lg"
          title={title}
        >
          {title}
        </span>
        <div className="mt-1 text-xs text-gray-400">{subtitle}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-400">
          {handleNode}
          {followers !== undefined && (
            <span className="whitespace-nowrap">
              {new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(followers)}{" "}
              followers
            </span>
          )}
          {boostedBadge}
        </div>
        <SocialIcons links={socials} contractAddress={contractAddress} />
      </div>

      {/* Description + "started X ago" */}
      <div className="mb-3 h-[2.5rem] text-sm leading-5 text-gray-400">
        <div className="line-clamp-2 overflow-hidden">{description || "No description"}</div>
      </div>
      {livestreamStartedAgo && (
        <div className="-mt-2 mb-3 text-[11px] text-gray-400">Livestream started {livestreamStartedAgo}</div>
      )}

      {/* 3×2 metrics grid (kept consistent across all cards) */}
      {showStatsGrid && (
        <StatsGrid
          msgs5m={stats.msgs5m}
          msgsTrend={stats.msgsTrend}
          prevStreams={stats.prevStreams}
          mpm={stats.mpm}
          volume5m={stats.volume5m}
          volume1h={stats.volume1h}
          volume24h={stats.volume24h}
          formatCompact={(n) =>
            new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n)
          }
        />
      )}

      {/* Optional extra content from parent */}
      {children}

      {/* (absolute badge removed) */}

      {/* Debug panel */}
    </div>
  );
};

export const StreamCard = React.memo(StreamCardBase);
