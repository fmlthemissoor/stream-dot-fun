// Explore page: lists live tokens, computes trending scores, wires chat & GMGN volume
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useGmgnVolume } from "../hooks/useGmgnVolume";
import { useVisibleKeys } from "../hooks/useVisibleKeys";
import { useChatRelayPreview } from "../hooks/useChatRelayPreview";
import { TrendingScorer, type StreamSnapshot, type StreamScore } from "../utils/streamScoring";

// ============================================================================
// DATA STRUCTURES & TYPES
// ============================================================================

// Live token shape from Pump.fun API (subset used on the page)
interface LiveCoin {
  address: string;                    // Token's address/mint
  mint?: string;                      // Alternative mint identifier
  name: string;                       // Token name (e.g., "PEPE")
  usd_market_cap: number;             // Market cap in USD
  thumbnail?: string;                 // Token image URL
  description?: string;               // Token description
  num_participants?: number;          // Current viewer count
  firstLivedAt?: number;              // When stream started (unix ms)
  created_timestamp?: number;         // When token was created (unix ms)
  reply_count?: number;               // Chat message count (for MPM calculation)
}

// Dev proxy path → Vite proxies to pump.fun to avoid CORS in local development
const BASE_URL = "/pumpapi/coins/currently-live?limit=48&sort=currently_live&order=DESC&includeNsfw=false";

export const Explore = () => {
  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================

  // Human-friendly time-ago formatter: 5m, 2h 10m, 1d 3h
  const formatTimeAgo = (startMs: number) => {
    const diffMs = Date.now() - startMs;
    const totalMinutes = Math.max(0, Math.floor(diffMs / 60000));
    if (totalMinutes < 60) return `${totalMinutes}m ago`;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours < 24) return `${hours}h${minutes > 0 ? ` ${minutes}m` : ""} ago`;
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days}d${remHours > 0 ? ` ${remHours}h` : ""} ago`;
  };

  // Shorten sender name to first 3 characters of the first word
  const formatSender = (name?: string) => {
    const t = (name ?? "").trim();
    if (!t) return "anon";
    const firstWord = t.split(/\s+/)[0];
    return firstWord.slice(0, 3);
  };

  // Approximate viewers helpers
  const adjustedViewers = (n?: number) => Math.max(0, (n ?? 0) - 9);
  const approximateViewers = (n?: number) => {
    const v = adjustedViewers(n);
    if (v <= 20) return v;
    if (v <= 100) return Math.round(v / 5) * 5;
    if (v <= 500) return Math.round(v / 10) * 10;
    return Math.round(v / 25) * 25;
  };
  const formatUpdatedAgo = (ts: number) => {
    const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (sec < 60) return `${sec}s ago`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m${s ? ` ${s}s` : ""} ago`;
  };

  // Viewer count adjustment function defined above

  // ============================================================================
  // STATE MANAGEMENT
  // ============================================================================

  // Live list and UI state
  const [streams, setStreams] = useState<LiveCoin[]>([]);        // All live tokens
  const [isLoading, setIsLoading] = useState(true);              // Loading spinner state
  const [error, setError] = useState<string | null>(null);       // Error message display
  const [sort, setSort] = useState<string>("viewers-desc");            // Sort order: newest, oldest, viewers-desc/asc, mc-desc/asc
  const [query, setQuery] = useState<string>("");                // Search filter text

  // Trending scorer (holds history across refreshes to compute growth rates)
  const scorerRef = useRef<TrendingScorer>(new TrendingScorer());
  const [scoreDetails, setScoreDetails] = useState<Record<string, StreamScore>>({});

  // ============================================================================
  // CHAT SYSTEM STATE
  // ============================================================================

  // Chat MPM (Messages Per Minute) from reply_count deltas and WebSocket last-message display
  const chatCountsRef = useRef<Record<string, { count: number; ts: number; mpm: number }>>({});
  const RELAY_WS = "wss://api.streamdotfun.com/v1";              // Our relay for chat messages
  const { getRefForKey, visibleKeys, persistentKeys, markPersistent } = useVisibleKeys();         // Track which cards are visible
  const { lastMessages, isLoading: chatLoading, hasAnyMessage } = useChatRelayPreview(visibleKeys, persistentKeys, RELAY_WS, markPersistent);

  // ============================================================================
  // GMGN VOLUME SYSTEM STATE
  // ============================================================================

  // ============================================================================
  // COMPUTED VALUES
  // ============================================================================

  // Compute the current top trending token key (address || mint) for GMGN subscription
  const topTrendingKey = useMemo(() => {
    if (streams.length === 0) return "";
    const sorted = streams.slice().sort((a, b) => {
      const ka = a.address || a.mint || "";
      const kb = b.address || b.mint || "";
      return (scoreDetails[kb]?.score ?? 0) - (scoreDetails[ka]?.score ?? 0);
    });
    const first = sorted[0];
    return (first?.address || first?.mint || "") as string;
  }, [streams, scoreDetails]);

  // GMGN token_stat (5m volume) – single top token probe for real-time volume data
  const usdVol5m = useGmgnVolume(topTrendingKey);

  // ============================================================================
  // DATA FETCHING & POLLING
  // ============================================================================

  // Fetch live tokens from Pump.fun (with pagination), update scorer and state
  useEffect(() => {
    const fetchStreams = async (showLoader = false) => {
      if (showLoader) setIsLoading(true);
      try {
        // Fetch all pages (48 tokens per page) to get complete dataset
        let offset = 0;
        let aggregated: any[] = [];
        while (true) {
          const url = `${BASE_URL}&offset=${offset}`;
          const res = await fetch(url, { headers: { accept: "application/json" } });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          const batch: any[] = Array.isArray(data) ? data : data.coins || [];
          aggregated = aggregated.concat(batch);
          if (batch.length < 48) break; // Last page reached
          offset += 48;
          if (offset > 480) break; // Safety limit to avoid huge loops
        }

        // Compute trending scores for the current aggregated cohort
        const now = Date.now();
        const snapshots: StreamSnapshot[] = aggregated.map((c: any) => {
          const key = c.mint ?? c.address ?? "";
          // Compute MPM using reply_count delta (messages per minute)
          let mpm: number | undefined = undefined;
          if (typeof c.reply_count === "number") {
            const prev = chatCountsRef.current[key];
            if (prev) {
              const dtMin = Math.max((now - prev.ts) / 60000, 1e-6);
              const dCount = Math.max(c.reply_count - prev.count, 0);
              mpm = dCount / dtMin;
            } else {
              mpm = 0;
            }
            chatCountsRef.current[key] = { count: c.reply_count, ts: now, mpm: mpm ?? 0 };
          }
          return {
            address: key,
            numParticipants: c.num_participants,
            usdMarketCap: c.usd_market_cap,
            // Price not available in this endpoint consistently; keep undefined
            messagesPerMinute: mpm,
            startedAtMs: c.firstLivedAt || c.created_timestamp || undefined,
          } as StreamSnapshot;
        });

        // Update trending scorer with new data and get computed scores
        const scoreMap = scorerRef.current.update(snapshots, now);
        const nextDetails: Record<string, StreamScore> = {};
        scoreMap.forEach((val) => {
          nextDetails[val.address] = val;
        });
        setScoreDetails(nextDetails);

        // Merge: update existing streams with latest data; add new ones; keep up to 120
        setStreams((prev) => {
          const keyOf = (x: any) => (x?.address || x?.mint || "") as string;
          const prevKeys = new Set(prev.map((p) => keyOf(p)));
          const latestByKey = new Map<string, any>();
          for (const c of aggregated) latestByKey.set(keyOf(c), c);
          // Update existing entries with latest values
          const updated = prev.map((p) => {
            const k = keyOf(p);
            const fresh = latestByKey.get(k);
            return fresh ? { ...p, ...fresh } : p;
          });
          // Add new ones to the top
          const additions = aggregated.filter((c) => !prevKeys.has(keyOf(c)));
          return [...additions, ...updated].slice(0, 120);
        });
      } catch (e: any) {
        console.error(e);
        setError(e.message || "Failed to load live streams");
      } finally {
        if (showLoader) setIsLoading(false);
        setLastUpdated(Date.now());
      }
    };

    // Initial fetch with loader
    fetchStreams(true);

    // Poll every 30s to keep listings fresh
    const id = setInterval(() => fetchStreams(false), 30000);
    return () => clearInterval(id);
  }, []);

  // Keep track of when the last refresh completed
  const [lastUpdated, setLastUpdated] = useState<number>(Date.now());

  // ============================================================================
  // CHAT WEBSOCKET MANAGEMENT (handled via hooks for visible cards)
  // ============================================================================

  // ============================================================================
  // GMGN VOLUME WEBSOCKET MANAGEMENT
  // ============================================================================

  // GMGN connection moved to useGmgnVolume(topTrendingKey)

  // ============================================================================
  // RENDER SECTION
  // ============================================================================

  return (
    <div className="container mx-auto max-w-7xl px-4 py-12">
      <h1 className="mb-8 text-center text-3xl font-extrabold text-white sm:text-4xl">Live Tokens</h1>

      {/* Loading spinner */}
      {isLoading && (
        <div className="flex justify-center">
          <span className="loading loading-spinner loading-lg text-white"></span>
        </div>
      )}

      {/* Error message display */}
      {error && <p className="text-center text-red-400">{error}</p>}

      {/* Trending top row (top 4 by current score) */}
      {!isLoading && !error && streams.length > 0 && (
        <div className="mb-8">
          <h2 className="mb-3 text-lg font-bold text-white">Trending now</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {streams
              .slice()
              .sort((a, b) => {
                const ka = a.address || a.mint || "";
                const kb = b.address || b.mint || "";
                return (scoreDetails[kb]?.score ?? 0) - (scoreDetails[ka]?.score ?? 0);
              })
              .slice(0, 4)
              .map((s) => (
                <a
                  key={(s.address || s.mint) as string}
                  href={`https://pump.fun/coin/${s.address || s.mint}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[220px] cursor-pointer flex-col rounded-2xl border border-white/20 bg-black p-4
                    shadow-lg transition-colors hover:border-custom-pink/60 hover:bg-white/5"
                  ref={getRefForKey((s.address || s.mint || "") as string) as unknown as React.Ref<HTMLAnchorElement>}
                >
                  {/* Token thumbnail image */}
                  {s.thumbnail ? (
                    <img src={s.thumbnail} alt={s.name} className="mb-3 h-32 w-full rounded-lg object-cover" />
                  ) : (
                    <div
                      className="mb-3 flex h-32 w-full items-center justify-center rounded-lg bg-config-form-bg
                        text-gray-500"
                    >
                      No Image
                    </div>
                  )}

                  {/* Token name and trending score */}
                  <div className="mb-1 flex items-center justify-between">
                    <span className="max-w-[70%] truncate font-bold text-white">{s.name || "Unnamed"}</span>
                    <div className="ml-2 flex items-center gap-1 sm:gap-2 flex-shrink-0 whitespace-nowrap">
                      <span className="whitespace-nowrap rounded bg-white/5 px-1.5 py-0.5 text-[10px] sm:text-xs font-semibold text-custom-pink">
                        MC {Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(s.usd_market_cap)}
                      </span>
                      <span className="whitespace-nowrap rounded-full bg-custom-pink/20 px-1.5 py-0.5 text-[10px] sm:text-xs text-custom-pink">
                        {(() => {
                          const key = s.address || s.mint || "";
                          const val = scoreDetails[key]?.score ?? 0;
                          return (val * 100).toFixed(0);
                        })()}
                        %
                      </span>
                    </div>
                  </div>

                  {/* Token description */}
                  <p className="mb-1 line-clamp-2 text-sm text-gray-400">{s.description || "No description"}</p>
                  {(s.firstLivedAt || s.created_timestamp) && (
                    <div className="mb-2 text-[10px] text-gray-500">started {formatTimeAgo((s.firstLivedAt || s.created_timestamp)!)} </div>
                  )}

                  {/* Footer metrics: approx viewers (with icon) + trend (if any) + recency */}
                  <div className="mt-auto flex items-center justify-between text-xs text-gray-400">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-white/5 px-1.5 py-0.5 font-semibold text-white/90 flex items-center gap-1">
                        <span>👥</span>
                        <span>~{approximateViewers(s.num_participants)}</span>
                      </span>
                      {(() => {
                        const key = s.address || s.mint || "";
                        const comp = scoreDetails[key]?.components;
                        const trend = comp?.viewerGrowth ?? 0;
                        if (trend > 0.15) return <span className="text-emerald-400">↑</span>;
                        if (trend < -0.15) return <span className="text-rose-400">↓</span>;
                        return null;
                      })()}
                    </div>
                    <div className="text-[10px] italic text-gray-500">updated {formatUpdatedAgo(lastUpdated)}</div>
                  </div>

                  {/* ---------------------------------------------------------
                    Debug button – quickly fetches full Pump.fun coin JSON
                    and dumps it to the console.  Useful for ad-hoc dev
                    inspection and trivial to delete: just remove this
                    <button> block.  It cancels anchor navigation so it
                    won’t open the external page when clicked.
                  ---------------------------------------------------------- */}
                  <button
                    onClick={(ev) => {
                      ev.preventDefault();
                      ev.stopPropagation();
                      const ca = s.address || s.mint;
                      if (!ca) return;
                      (async () => {
                        try {
                          // fetch coin detail
                          const coin = await fetch(`/pumpapi/coins/${ca}`).then((r) => r.json());
                          // fetch list first page (fast)
                          const listData = await fetch(`${BASE_URL}&offset=0`, { headers: { accept: "application/json" } }).then((r) => r.json());
                          const listArr = Array.isArray(listData) ? listData : listData.coins || [];
                          const inList = listArr.find((c: any) => (c.mint ?? c.address) === ca);
                          const participants_coin = coin?.num_participants;
                          const reply_coin = coin?.reply_count;
                          const participants_list = inList?.num_participants;
                          const reply_list = inList?.reply_count;
                          // eslint-disable-next-line no-console
                          console.log("DEBUG", ca, { participants_list, participants_coin, reply_list, reply_coin });
                        } catch (err) {
                          console.error(err);
                        }
                      })();
                    }}
                    className="mt-2 self-start rounded bg-custom-pink/30 px-2 py-1 text-[10px] text-custom-pink hover:bg-custom-pink/40"
                  >
                    debug
                  </button>

                  {/* Last chat message display (loading / empty / last) */}
                  {(() => {
                    const key = s.address || s.mint || "";
                    const lm = lastMessages[key];
                    const loading = chatLoading[key];
                    const any = hasAnyMessage[key];
                    const hasMsg = Boolean(lm?.text);
                    return (
                      <div
                        className={`mt-2 flex items-center gap-2 rounded-lg border ${
                        hasMsg ? "border-white/10 bg-white/5" : "border-white/5 bg-white/[0.03]" } px-2 py-1.5
                        text-[11px]`}
                      >
                        {loading ? (
                          <span className="italic text-gray-500">Loading chat…</span>
                        ) : hasMsg ? (
                          <>
                            <span className="rounded bg-custom-pink/20 px-1.5 py-0.5 font-semibold text-custom-pink">
                              {formatSender(lm?.user)}
                            </span>
                            <span className="truncate text-gray-200">{lm?.text}</span>
                          </>
                        ) : (
                          <span className="italic text-gray-500">No chat messages yet</span>
                        )}
                      </div>
                    );
                  })()}

                  {/* Detailed score breakdown (trending components + GMGN 5m volume) */}
                  {(() => {
                    const key = s.address || s.mint || "";
                    const comp = scoreDetails[key]?.components;
                    if (!comp) return null;
                    return (
                      <div
                        className="mt-3 rounded-lg border border-config-form-border bg-config-form-bg p-2 text-[11px]
                          text-gray-400"
                      >
                        <div>viewers: {comp.viewers}</div>
                        <div>viewer growth (per min, 5m): {comp.viewerGrowth.toFixed(2)}</div>
                        <div>
                          viewers Δ5m: {comp.viewerDelta5m > 0 ? "+" : ""}
                          {comp.viewerDelta5m.toFixed(0)} ({(comp.viewerDeltaPct5m * 100).toFixed(1)}%)
                        </div>
                        <div>chat mpm: {comp.mpm.toFixed(1)}</div>
                        <div>chat mpm growth (per min, 5m): {comp.mpmGrowth.toFixed(2)}</div>
                        <div>
                          chat mpm Δ5m: {comp.mpmDelta5m > 0 ? "+" : ""}
                          {comp.mpmDelta5m.toFixed(1)} ({(comp.mpmDeltaPct5m * 100).toFixed(1)}%)
                        </div>
                        <div>MC Δ per min (5m): {comp.mcChange.toFixed(2)}</div>
                        <div>
                          MC Δ5m: {comp.mcDelta5m > 0 ? "+" : ""}
                          {Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(
                            comp.mcDelta5m,
                          )}{" "}
                          ({(comp.mcDeltaPct5m * 100).toFixed(1)}%)
                        </div>
                        <div>
                          vol 5m (GMGN): $
                          {(() => {
                            const v = usdVol5m[key] ?? 0;
                            return Intl.NumberFormat("en-US", {
                              notation: "compact",
                              maximumFractionDigits: 1,
                            }).format(v);
                          })()}
                        </div>
                        <div>price change (5m): {(comp.priceChange * 100).toFixed(2)}%</div>
                        <div>recency boost: {comp.recency.toFixed(2)}</div>
                      </div>
                    );
                  })()}
                </a>
              ))}
          </div>
        </div>
      )}

      {/* Search and sort controls */}
      {!isLoading && !error && (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full max-w-sm items-center gap-2">
            <input
              type="text"
              placeholder="Search token…"
              className="input input-sm flex-1 rounded-lg border border-config-input-border bg-config-input-bg text-sm
                text-white placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="select select-sm w-40 rounded-lg border border-config-input-border bg-config-input-bg text-sm
              text-white focus:border-custom-pink focus:outline-none"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="viewers-desc">Viewers ↓</option>
            <option value="viewers-asc">Viewers ↑</option>
            <option value="mc-desc">MC ↓</option>
            <option value="mc-asc">MC ↑</option>
          </select>
        </div>
      )}

      {/* Main grid of all tokens */}
      {!isLoading && !error && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {streams
            .filter((s) => s.name.toLowerCase().includes(query.toLowerCase()))
            .slice()
            .sort((a, b) => {
              switch (sort) {
                case "viewers-desc":
                  return adjustedViewers(b.num_participants) - adjustedViewers(a.num_participants);
                case "viewers-asc":
                  return adjustedViewers(a.num_participants) - adjustedViewers(b.num_participants);
                case "mc-desc":
                  return b.usd_market_cap - a.usd_market_cap;
                case "mc-asc":
                  return a.usd_market_cap - b.usd_market_cap;
                case "oldest":
                  return (a.firstLivedAt ?? a.created_timestamp ?? 0) - (b.firstLivedAt ?? b.created_timestamp ?? 0);
                case "newest":
                default:
                  return (b.firstLivedAt ?? b.created_timestamp ?? 0) - (a.firstLivedAt ?? a.created_timestamp ?? 0);
              }
            })
            .map((s) => (
              <a
                key={(s.address || s.mint) as string}
                href={`https://pump.fun/coin/${s.address || s.mint}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[220px] cursor-pointer flex-col rounded-2xl border border-white/20 bg-black p-4
                  shadow-lg transition-colors hover:border-custom-pink/60 hover:bg-white/5"
                ref={getRefForKey((s.address || s.mint || "") as string) as unknown as React.Ref<HTMLAnchorElement>}
              >
                {/* Token thumbnail image */}
                {s.thumbnail ? (
                  <img src={s.thumbnail} alt={s.name} className="mb-3 h-32 w-full rounded-lg object-cover" />
                ) : (
                  <div
                    className="mb-3 flex h-32 w-full items-center justify-center rounded-lg bg-config-form-bg
                      text-gray-500"
                  >
                    No Image
                  </div>
                )}

                {/* Token name and trending score */}
                <div className="mb-1 flex items-center justify-between">
                  <span className="max-w-[70%] truncate font-bold text-white">{s.name || "Unnamed"}</span>
                  <div className="ml-2 flex items-center gap-1 sm:gap-2 flex-shrink-0 whitespace-nowrap">
                    <span className="whitespace-nowrap rounded bg-white/5 px-1.5 py-0.5 text-[10px] sm:text-xs font-semibold text-custom-pink">
                      MC {Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(s.usd_market_cap)}
                    </span>
                    <span className="whitespace-nowrap rounded-full bg-custom-pink/20 px-1.5 py-0.5 text-[10px] sm:text-xs text-custom-pink">
                      {(() => {
                        const key = s.address || s.mint || "";
                        const val = scoreDetails[key]?.score ?? 0;
                        return (val * 100).toFixed(0);
                      })()}
                      %
                    </span>
                  </div>
                </div>

                {/* Token description */}
                <p className="mb-1 line-clamp-2 text-sm text-gray-400">{s.description || "No description"}</p>
                {(s.firstLivedAt || s.created_timestamp) && (
                  <div className="mb-2 text-[10px] text-gray-500">⏱ started {formatTimeAgo((s.firstLivedAt || s.created_timestamp)!)} </div>
                )}

                {/* Footer metrics: approx viewers (with icon) + trend (if any) + recency */}
                <div className="mt-auto flex items-center justify-between text-xs text-gray-400">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-white/5 px-1.5 py-0.5 font-semibold text-white/90 flex items-center gap-1">
                      <span>👥</span>
                      <span>~{approximateViewers(s.num_participants)}</span>
                    </span>
                    {(() => {
                      const key = s.address || s.mint || "";
                      const comp = scoreDetails[key]?.components;
                      const trend = comp?.viewerGrowth ?? 0;
                      if (trend > 0.15) return <span className="text-emerald-400">↑</span>;
                      if (trend < -0.15) return <span className="text-rose-400">↓</span>;
                      return null;
                    })()}
                  </div>
                  <div className="text-[10px] italic text-gray-500">updated {formatUpdatedAgo(lastUpdated)}</div>
                </div>

                {/* ---------------------------------------------------------
                  Debug button – quickly fetches full Pump.fun coin JSON
                  and dumps it to the console.  Useful for ad-hoc dev
                  inspection and trivial to delete: just remove this
                  <button> block.  It cancels anchor navigation so it
                  won’t open the external page when clicked.
                ---------------------------------------------------------- */}
                <button
                  onClick={(ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    const ca = s.address || s.mint;
                    if (!ca) return;
                    (async () => {
                      try {
                        const coin = await fetch(`/pumpapi/coins/${ca}`).then((r) => r.json());
                        const listData = await fetch(`${BASE_URL}&offset=0`, { headers: { accept: "application/json" } }).then((r) => r.json());
                        const listArr = Array.isArray(listData) ? listData : listData.coins || [];
                        const inList = listArr.find((c: any) => (c.mint ?? c.address) === ca);
                        const participants_coin = coin?.num_participants;
                        const reply_coin = coin?.reply_count;
                        const participants_list = inList?.num_participants;
                        const reply_list = inList?.reply_count;
                        // eslint-disable-next-line no-console
                        console.log("DEBUG", ca, { participants_list, participants_coin, reply_list, reply_coin });
                      } catch (err) {
                        console.error(err);
                      }
                    })();
                  }}
                  className="mt-2 self-start rounded bg-custom-pink/30 px-2 py-1 text-[10px] text-custom-pink hover:bg-custom-pink/40"
                >
                  debug
                </button>

                {/* Last chat message display (loading / empty / last) */}
                {(() => {
                  const key = s.address || s.mint || "";
                  const lm = lastMessages[key];
                  const loading = chatLoading[key];
                  const any = hasAnyMessage[key];
                  const hasMsg = Boolean(lm?.text);
                  return (
                    <div
                      className={`mt-2 flex items-center gap-2 rounded-lg border ${
                      hasMsg ? "border-white/10 bg-white/5" : "border-white/5 bg-white/[0.03]" } px-2 py-1.5
                      text-[11px]`}
                    >
                      {loading ? (
                        <span className="italic text-gray-500">Loading chat…</span>
                      ) : hasMsg ? (
                        <>
                          <span className="rounded bg-custom-pink/20 px-1.5 py-0.5 font-semibold text-custom-pink">
                            {formatSender(lm?.user)}
                          </span>
                          <span className="truncate text-gray-200">{lm?.text}</span>
                        </>
                      ) : (
                        <span className="italic text-gray-500">No chat messages yet</span>
                      )}
                    </div>
                  );
                })()}

                {/* Detailed score breakdown (trending components + GMGN 5m volume) */}
                {(() => {
                  const key = s.address || s.mint || "";
                  const comp = scoreDetails[key]?.components;
                  if (!comp) return null;
                  return (
                    <div
                      className="mt-3 rounded-lg border border-config-form-border bg-config-form-bg p-2 text-[11px]
                        text-gray-400"
                    >
                      <div>viewers: {comp.viewers}</div>
                      <div>viewer growth (per min, 5m): {comp.viewerGrowth.toFixed(2)}</div>
                      <div>
                        viewers Δ5m: {comp.viewerDelta5m > 0 ? "+" : ""}
                        {comp.viewerDelta5m.toFixed(0)} ({(comp.viewerDeltaPct5m * 100).toFixed(1)}%)
                      </div>
                      <div>chat mpm: {comp.mpm.toFixed(1)}</div>
                      <div>chat mpm growth (per min, 5m): {comp.mpmGrowth.toFixed(2)}</div>
                      <div>
                        chat mpm Δ5m: {comp.mpmDelta5m > 0 ? "+" : ""}
                        {comp.mpmDelta5m.toFixed(1)} ({(comp.mpmDeltaPct5m * 100).toFixed(1)}%)
                      </div>
                      <div>MC Δ per min (5m): {comp.mcChange.toFixed(2)}</div>
                      <div>
                        MC Δ5m: {comp.mcDelta5m > 0 ? "+" : ""}
                        {Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(
                          comp.mcDelta5m,
                        )}{" "}
                        ({(comp.mcDeltaPct5m * 100).toFixed(1)}%)
                      </div>
                      <div>
                        vol 5m (GMGN): $
                        {(() => {
                          const v = usdVol5m[key] ?? 0;
                          return Intl.NumberFormat("en-US", {
                            notation: "compact",
                            maximumFractionDigits: 1,
                          }).format(v);
                        })()}
                      </div>
                      <div>price change (5m): {(comp.priceChange * 100).toFixed(2)}%</div>
                      <div>recency boost: {comp.recency.toFixed(2)}</div>
                    </div>
                  );
                })()}
              </a>
            ))}
          {streams.length === 0 && (
            <p className="col-span-full text-center text-gray-400">No live streams right now.</p>
          )}
        </div>
      )}
    </div>
  );
};
