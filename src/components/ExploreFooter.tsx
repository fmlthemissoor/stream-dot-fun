import { useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { formatNumberCompact } from "../utils/format";
import { API_URL } from "../constants/api";

interface ExploreFooterProps {
  activeStreams: number;
  streamsTrend: number;
  totalViewers: number;
  viewersTrend: number;
}

export const ExploreFooter = ({ activeStreams, streamsTrend, totalViewers, viewersTrend }: ExploreFooterProps) => {
  const STREAM_CA = "2EYvskXTncMS11vejJcWHh8fPaCFy6bzDcVnmofEpump";
  const [streamCaCopied, setStreamCaCopied] = useState(false);
  const copyStreamCA = async () => {
    navigator.clipboard.writeText(STREAM_CA).then(() => {
      setStreamCaCopied(true);
      setTimeout(() => setStreamCaCopied(false), 1000);
    });
  };

  const streamMcQuery: UseQueryResult<{ marketCapUsd: number }, Error> = useQuery({
    queryKey: ["stream-mc", STREAM_CA],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/token-info/stream/market-cap`, {
        headers: { accept: "application/json" },
      });
      if (!res.ok) throw new Error("Failed to fetch STREAM coin data");
      const data: any = await res.json();
      const mc: number = typeof data?.marketCap === "number" ? data.marketCap : 0;
      return { marketCapUsd: mc } as const;
    },
    refetchInterval: 300_000,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
  });

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 w-full border-t border-white/10 bg-black/70 backdrop-blur
        supports-[backdrop-filter]:bg-black/50"
    >
      <div
        className="grid h-auto w-full grid-cols-1 items-center gap-y-2 px-4 py-2 md:h-12 md:grid-cols-3 md:gap-y-0
          md:py-0"
      >
        {/* Center: totals (becomes top row on mobile) */}
        <div className="row-start-1 flex min-w-0 items-center justify-center gap-4 text-center md:col-start-2">
          <div className="flex items-center gap-3">
            <span className="text-xs uppercase tracking-wide text-gray-400">Active Streams</span>
            <span className="text-sm font-semibold text-white">{activeStreams}</span>
            {streamsTrend !== 0 && (
              <span className={streamsTrend > 0 ? "ml-1 text-emerald-400" : "ml-1 text-rose-400"}>
                {streamsTrend > 0 ? "↑" : "↓"}
              </span>
            )}
          </div>
          <div className="h-5 w-px bg-white/10" />
          <div className="flex items-center gap-3">
            <span className="text-xs uppercase tracking-wide text-gray-400">Total Viewers</span>
            <span className="text-sm font-semibold text-white">{formatNumberCompact(totalViewers, 1)}</span>
            {viewersTrend !== 0 && (
              <span className={viewersTrend > 0 ? "ml-1 text-emerald-400" : "ml-1 text-rose-400"}>
                {viewersTrend > 0 ? "↑" : "↓"}
              </span>
            )}
          </div>
        </div>
        {/* Left: STREAM + market cap (becomes bottom row on mobile) */}
        <div
          className="row-start-2 flex min-w-0 items-center justify-center gap-3 text-center md:col-start-1
            md:row-start-1 md:justify-start md:text-left"
        >
          <span className="text-xs font-semibold text-white">$STREAM</span>
          {streamMcQuery.isLoading ? (
            <span className="text-sm text-gray-400">Loading MC…</span>
          ) : streamMcQuery.isError ? (
            <span className="text-sm text-red-400">MC unavailable</span>
          ) : (
            <div className="flex items-center gap-2">
              <span className="truncate rounded-md border border-white/20 px-2 py-0.5 text-xs text-white">
                MC {formatNumberCompact(streamMcQuery.data?.marketCapUsd ?? 0, 1)}
              </span>
              <button
                onClick={copyStreamCA}
                title="Copy $STREAM CA"
                aria-label="Copy STREAM contract address"
                className="inline-flex h-5 items-center justify-center p-1 font-mono text-[10px] text-white
                  hover:text-white/90"
              >
                {streamCaCopied ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    className="h-3.5 w-3.5 text-emerald-300"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <title>Copied</title>
                    <path d="M5 10l3 3 7-7" />
                  </svg>
                ) : (
                  "CA"
                )}
              </button>
            </div>
          )}
        </div>
        {/* Right: empty spacer for desktop */}
        <div className="hidden md:col-start-3 md:block" />
      </div>
    </div>
  );
};
