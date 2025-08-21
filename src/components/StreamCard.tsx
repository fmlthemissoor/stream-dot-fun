/*
  StreamCard
  ----------
  Presentational card component used for both trending and main grids.
  Layout:
    - Top: thumbnail with subtle bottom gradient
    - Title + subtitle (ticker | name)
    - Handle (with optional verified badge) + follower count
    - Social icon row
    - Two-line description + optional "Livestream started X ago"
    - 3×2 stats grid
    - Slot for extra children (chat bubble, timestamps, icons row)
*/
import React, { useMemo } from "react";
import { HandleWithBadge } from "./HandleWithBadge";
import { SocialIcons, SocialLinks } from "./SocialIcons";
import { StatsGrid } from "./StatsGrid";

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
  };
  /** Optional slot for chat/timestamps/icon row supplied by parent. */
  children?: React.ReactNode;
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
  description,
  livestreamStartedAgo,
  stats,
  children,
}) => {
  // Memoize the badge + handle to avoid re-render churn during polling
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
      onClick={() => window.open(href, "_blank", "noopener,noreferrer")}
      className="flex min-h-[220px] cursor-pointer flex-col rounded-2xl border border-white/20 bg-black p-4 shadow-lg
        transition-colors hover:border-custom-pink/60 hover:bg-white/5"
      role="link"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          window.open(href, "_blank", "noopener,noreferrer");
        }
      }}
    >
      {/* Thumbnail */}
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
      </div>

      {/* Title + subtitle + handle + socials */}
      <div className="mb-4">
        <span
          className="line-clamp-2 whitespace-normal break-words text-base font-extrabold leading-tight text-white
            sm:line-clamp-1 sm:text-lg"
          title={title}
        >
          {title}
        </span>
        <div className="mt-1 text-xs text-gray-400">{subtitle}</div>
        <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
          {handleNode}
          {followers !== undefined && (
            <span className="ml-2 whitespace-nowrap">
              {new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(followers)}{" "}
              followers
            </span>
          )}
        </div>
        <SocialIcons links={socials} />
      </div>

      {/* Description + "started X ago" */}
      <div className="mb-3 h-[2.5rem] text-sm leading-5 text-gray-400">
        <div className="line-clamp-2 overflow-hidden">{description || "No description"}</div>
      </div>
      {livestreamStartedAgo && (
        <div className="-mt-2 mb-3 text-[11px] text-gray-400">Livestream started {livestreamStartedAgo}</div>
      )}

      {/* 3×2 metrics grid */}
      <StatsGrid
        viewers={stats.viewers}
        viewersTrend={stats.viewersTrend}
        msgs5m={stats.msgs5m}
        msgsTrend={stats.msgsTrend}
        marketCap={stats.marketCap}
        marketCapTrend={stats.marketCapTrend}
        prevStreams={stats.prevStreams}
        mpm={stats.mpm}
        formatCompact={(n) =>
          new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n)
        }
      />

      {/* Extra content from parent (e.g., chat, timestamps, icons row) */}
      {children}
    </div>
  );
};

export const StreamCard = React.memo(StreamCardBase);
