/*
  Explore.tsx
  ------------
  Top-level page that renders the list of currently-live tokens as cards.
  Responsibilities:
  - Poll the Pump.fun live list (via useLiveTokens) every 15s
  - Fetch per-mint metadata (title/creator/start) once (via useTokenMetadata)
  - Join all live chat rooms over a single socket (usePumpFunMultiChat)
  - Compute trending scores using a short history (TrendingScorer)
  - Render uniform StreamCard components
  - Show exact "messages in last 5 minutes" and smoothed MPM
*/
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useLiveTokens } from "../hooks/useLiveTokens";
import { useTokenMetadata } from "../hooks/useTokenMetadata";
import { formatTimeAgo, formatUpdatedAgo } from "../utils/format";
import { StreamCard } from "../components/StreamCard";
import { usePumpFunMultiChat } from "../hooks/usePumpFunMultiChat";
import { TrendingScorer, type StreamSnapshot, type StreamScore } from "../utils/streamScoring";
import { verifiedTokens } from "../constants/verifiedTokens";

// Live token shape returned by Pump.fun (subset used by this page)
interface LiveCoin {
  address: string;
  mint?: string;
  name: string;
  symbol?: string;
  usd_market_cap: number;
  thumbnail?: string;
  description?: string;
  num_participants?: number;
  firstLivedAt?: number;
  created_timestamp?: number;
  reply_count?: number;
}

export const Explore = () => {
  return <ExploreInner />;
};

const ExploreInner = () => {
  // Compact sender formatter used in the chat preview bubble
  const formatSender = (name?: string) => {
    const t = (name ?? "").trim();
    if (!t) return "anon";
    const firstWord = t.split(/\s+/)[0];
    return firstWord.slice(0, 3);
  };

  // bybis kiausai
  const adjustedViewers = (n?: number) => Math.max(0, (n ?? 0) - 9);
  
  // Pull social links from LIVE fetch
  const getSocialLinks = (coin: any): { website?: string; x?: string; telegram?: string } => {
    return {
      website: coin?.website,
      x: coin?.twitter,
      telegram: coin?.telegram,
    };
  };

  // Primary page state
  // Array of all live token streams fetched from Pump.fun API
  const [streams, setStreams] = useState<LiveCoin[]>([]);
  // Loading state for initial data fetch
  const [isLoading, setIsLoading] = useState(true);
  // Error message if API calls fail
  const [error, setError] = useState<string | null>(null);
  // Current sorting method for the streams grid (viewers-desc, market-cap-desc, etc.)
  const [sort, setSort] = useState<string>("viewers-desc");
  // Search query text for filtering streams by name/ticker
  const [query, setQuery] = useState<string>("");

  // Trending scorer (stores short history and outputs score + components)
  const scorerRef = useRef<TrendingScorer>(new TrendingScorer());
  const [scoreDetails, setScoreDetails] = useState<Record<string, StreamScore>>({});

  // Join all live chats (single socket) – unique, stable-sorted room ids
  const allRoomIds = useMemo(() => {
    const ids = Array.from(new Set(streams.map((s) => (s.address || s.mint || "") as string).filter(Boolean)));
    ids.sort();
    return ids;
  }, [streams]);

  // Fetch per-mint livestream metadata (title, creator, started timestamp)
  const liveMints = useMemo(() => allRoomIds, [allRoomIds]);
  const livestreamMetaQueries = useTokenMetadata(liveMints);

  // Gets stream start time, converts it and maps to that token's mint
  const currentStartByMint: Record<string, number | undefined> = useMemo(() => {
    const map: Record<string, number | undefined> = {};
    livestreamMetaQueries.forEach((q, idx) => {
      const mint = liveMints[idx];
      const data: any = q.data;
      const raw = data?.streamStartTimestamp;
      if (raw) {
        let ts: number | undefined;
        if (typeof raw === "number") ts = raw;
        else if (typeof raw === "string") {
          const num = Number(raw);
          if (Number.isFinite(num) && num > 0) ts = num > 1e12 ? num : num * 1000;
          else ts = Date.parse(raw);
        }
        if (Number.isFinite(ts as number)) map[mint] = ts as number;
      }
    });
    return map;
  }, [livestreamMetaQueries, liveMints]);

  // Map: mint -> livestream title
  const currentTitleByMint: Record<string, string | undefined> = useMemo(() => {
    const map: Record<string, string | undefined> = {};
    livestreamMetaQueries.forEach((q, idx) => {
      const mint = liveMints[idx];
      const data: any = q.data;
      const title = data?.title;
      if (title && title.trim()) map[mint] = title.trim();
    });
    return map;
  }, [livestreamMetaQueries, liveMints]);

  // Derive creator wallet by mint from the currently-live list (field is always `creator`)
  const creatorWalletByMint: Record<string, string | undefined> = useMemo(() => {
    const map: Record<string, string | undefined> = {};
    streams.forEach((s) => {
      const key = (s.address || s.mint || "") as string;
      if (!key) return;
      const w = (s as any)?.creator;
      if (typeof w === "string" && w.length > 20) map[key] = w;
    });
    return map;
  }, [streams]);

  // Unique list of creator wallets to avoid duplicate profile queries
  const uniqueWallets = useMemo(() => {
    const wallets = liveMints
      .map((mint) => creatorWalletByMint[mint])
      .filter((w): w is string => typeof w === "string" && w.length > 0);
    return Array.from(new Set(wallets)).sort();
  }, [liveMints, creatorWalletByMint]);

  // Fetch Pump.fun user profiles once per unique wallet (followers/username)
  const userProfileQueries = useQueries({
    queries: uniqueWallets.map((wallet) => ({
      queryKey: ["pump-user", wallet],
      queryFn: async () => {
        const base = import.meta.env.DEV ? "/pumpapi" : "https://frontend-api-v3.pump.fun";
        const res = await fetch(`${base}/users/${wallet}`);
        if (!res.ok) throw new Error("failed to fetch pump user");
        return res.json();
      },
      staleTime: Infinity,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      enabled: Boolean(wallet),
    })),
  });

  // Map: wallet -> profile, then mint -> profile
  const profileByWallet: Record<string, { username?: string; avatar?: string; followers?: number } | undefined> =
    useMemo(() => {
      const map: Record<string, { username?: string; avatar?: string; followers?: number } | undefined> = {};
      uniqueWallets.forEach((wallet, idx) => {
        const q = userProfileQueries[idx];
        const d: any = q?.data;
        if (!d) return;
        const username: string | undefined = d?.username || d?.name || undefined;
        const avatar: string | undefined = d?.profile_image || d?.avatar || undefined;
        const followers: number | undefined = typeof d?.followers === "number" ? d.followers : undefined;
        if (username || avatar || followers !== undefined) map[wallet] = { username, avatar, followers };
      });
      return map;
    }, [userProfileQueries, uniqueWallets]);

  const creatorProfileByMint: Record<string, { username?: string; avatar?: string; followers?: number } | undefined> =
    useMemo(() => {
      const map: Record<string, { username?: string; avatar?: string; followers?: number } | undefined> = {};
      liveMints.forEach((mint) => {
        const wallet = creatorWalletByMint[mint];
        if (!wallet) return;
        const prof = profileByWallet[wallet];
        if (prof) map[mint] = prof;
      });
      return map;
    }, [liveMints, creatorWalletByMint, profileByWallet]);

  // Chat socket (multi-room): last message previews + exact 5m counts + smoothed MPM
  const { lastMessages, isLoading: chatLoading, getMpm, getCount5m } = usePumpFunMultiChat(allRoomIds);

  // clipCounts cache with restart-awareness (streamStartTimestamp)
  const [clipCounts, setClipCounts] = useState<Record<string, { count: number; lastStart: number | undefined }>>({});
  const mintsNeedingClips = liveMints.filter((m) => {
    const stored = clipCounts[m];
    const curStart = currentStartByMint[m];
    if (!stored) return true;
    if (curStart && stored.lastStart !== curStart) return true;
    return false;
  });
  const newClipsQueries = useQueries({
    queries: mintsNeedingClips.map((mint) => ({
      queryKey: ["clips-count", mint],
      queryFn: async () => {
        const base = import.meta.env.DEV ? "/livestream" : "https://livestream-api.pump.fun";
        const url = `${base}/clips/${encodeURIComponent(mint)}?limit=1`;
        const res = await fetch(url, { credentials: "omit" });
        if (!res.ok) throw new Error("failed to fetch clips count");
        const data = await res.json();
        return { mint, data };
      },
      enabled: Boolean(mint),
      staleTime: Infinity,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    })),
  });
  useEffect(() => {
    const updates: Record<string, { count: number; lastStart: number | undefined }> = {};
    newClipsQueries.forEach((q) => {
      if (q.isSuccess && q.data) {
        const { mint, data } = q.data as any;
        let total: number | undefined;
        if (typeof data?.counts?.total === "number") total = data.counts.total;
        else if (typeof data?.count?.total === "number") total = data.count.total;
        else if (typeof data?.total === "number") total = data.total;
        else if (typeof data?.count === "number") total = data.count;
        else if (Array.isArray(data?.clips) && typeof data?.pagination?.total === "number")
          total = data.pagination.total;
        else if (Array.isArray(data)) total = data.length;
        if (typeof total === "number") updates[mint] = { count: total, lastStart: currentStartByMint[mint] };
      }
    });
    if (Object.keys(updates).length) {
      setClipCounts((prev) => ({ ...prev, ...updates }));
    }
  }, [newClipsQueries, currentStartByMint]);
  const previousStreamsByMint: Record<string, number> = useMemo(() => {
    const map: Record<string, number> = {};
    Object.entries(clipCounts).forEach(([mint, obj]) => {
      map[mint] = obj.count;
    });
    return map;
  }, [clipCounts]);

  // Live list query (polling) + auto-load all pages once
  const liveQuery = useLiveTokens();
  useEffect(() => {
    if (!liveQuery.data) return;
    const pages = liveQuery.data.pages;
    const last = pages[pages.length - 1];
    if (last && last.nextOffset !== undefined && !liveQuery.isFetchingNextPage) {
      void liveQuery.fetchNextPage();
    }
  }, [liveQuery.data, liveQuery.isFetchingNextPage]);

  // Update scorer with the latest snapshots and refresh UI state
  useEffect(() => {
    const aggregated: any[] = liveQuery.data ? liveQuery.data.pages.flatMap((p: any) => p.batch) : [];
    setIsLoading(liveQuery.status === "pending");
    if (aggregated.length === 0) return;
        const now = Date.now();
    try {
        const snapshots: StreamSnapshot[] = aggregated.map((c: any) => {
          const key = c.mint ?? c.address ?? "";
        const mpm = getMpm(key, 60);
          return {
            address: key,
            numParticipants: c.num_participants,
            usdMarketCap: c.usd_market_cap,
            messagesPerMinute: mpm,
            startedAtMs: c.firstLivedAt || c.created_timestamp || undefined,
          } as StreamSnapshot;
        });
        const scoreMap = scorerRef.current.update(snapshots, now);
        const nextDetails: Record<string, StreamScore> = {};
        scoreMap.forEach((val) => {
          nextDetails[val.address] = val;
        });
        setScoreDetails(nextDetails);
      setStreams(aggregated.slice(0, 120));
      setLastUpdated(liveQuery.dataUpdatedAt || now);
      } catch (e: any) {
        console.error(e);
        setError(e.message || "Failed to load live streams");
    }
  }, [liveQuery.data, liveQuery.dataUpdatedAt, liveQuery.status]);

  // Live-updated timestamp helper for the UI "updated Xs ago"
  const [lastUpdated, setLastUpdated] = useState<number>(Date.now());

  return (
    <div className="container mx-auto max-w-7xl px-4 py-12">
      <h1 className="mb-8 text-center text-3xl font-extrabold text-white sm:text-4xl">Live Tokens</h1>

      {/* Loading / error banners */}
      {isLoading && (
        <div className="flex justify-center">
          <span className="loading loading-spinner loading-lg text-white"></span>
        </div>
      )}
      {error && <p className="text-center text-red-400">{error}</p>}

      {/* Trending row: top 4 by current score */}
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
              .map((s) => {
                        const key = (s.address || s.mint || "") as string;
                const title = currentTitleByMint[key] || s.name || "Unnamed";
                const subtitle = s.symbol ? `${s.symbol} | ${s.name}` : s.name;
                        const fromUser = creatorProfileByMint[key];
                        const wallet = creatorWalletByMint[key];
                const name = (fromUser?.username || "").trim();
                const handle = name || (wallet ? wallet.slice(0, 6) : undefined);
                const verified = verifiedTokens.has(key);
                const followers = fromUser?.followers ?? 0;
                const socials = getSocialLinks(s as any);
                const comp = scoreDetails[key]?.components;
                const viewersAdj = adjustedViewers(s.num_participants);
                const viewersTrend = comp?.viewerGrowth ?? 0;
                const msgs5m = getCount5m ? getCount5m(key) : Math.max(0, Math.round((comp?.mpm ?? 0) * 5));
                const msgsTrend = comp?.mpmGrowth ?? 0;
                const mc = s.usd_market_cap;
                const mcTrend = comp?.mcChange ?? 0;
                const prev = previousStreamsByMint[key] ?? 0;
                const mpmVal = comp?.mpm ?? 0;
                const ts = currentStartByMint[key];
                const startedAgo = ts ? formatTimeAgo(ts) : undefined;
                        return (
                  <StreamCard
                    key={key}
                    href={`https://pump.fun/coin/${s.address || s.mint}`}
                    thumbnail={s.thumbnail}
                    title={title}
                    subtitle={subtitle}
                    handle={handle}
                    verified={verified}
                    followers={followers}
                    socials={socials}
                    description={s.description}
                    livestreamStartedAgo={startedAgo}
                    stats={{
                      viewers: viewersAdj,
                      viewersTrend,
                      msgs5m,
                      msgsTrend,
                      marketCap: mc,
                      marketCapTrend: mcTrend,
                      prevStreams: prev,
                      mpm: mpmVal,
                    }}
                  >
                    {/* Chat bubble */}
                        {(() => {
                    const lm = lastMessages[key];
                    const loading = chatLoading[key];
                    const hasMsg = Boolean(lm?.text);
                    return (
                      <div
                            className={`mt-3 flex items-center gap-2 rounded-xl border ${
                              hasMsg ? "border-white/10 bg-white/5" : "border-white/5 bg-white/[0.03]" } px-3 py-2
                              text-[12px]`}
                      >
                        {loading ? (
                          <span className="italic text-gray-500">Loading chat…</span>
                        ) : hasMsg ? (
                          <>
                              <span
                                className="rounded-full bg-custom-pink/20 px-2 py-0.5 font-semibold text-custom-pink"
                              >
                              {formatSender(lm?.user)}
                            </span>
                            <span className="truncate text-gray-200">{lm?.text}</span>
                          </>
                        ) : (
                            <span className="flex min-h-[1.375rem] items-center italic text-gray-500">
                              No chat messages yet
                            </span>
                        )}
                      </div>
                    );
                    })()}
                    {/* Timestamps */}
                    <div className="mb-3 mt-3 text-[10px] text-gray-500">
                      <div className="flex items-center justify-between">
                        <span>
                          {s.firstLivedAt || s.created_timestamp
                            ? `launched ${formatTimeAgo((s.firstLivedAt || s.created_timestamp)!)}`
                            : "No launch time"}
                        </span>
                        <span>updated {formatUpdatedAgo(liveQuery.dataUpdatedAt || Date.now())}</span>
                      </div>
                        </div>
                  </StreamCard>
                );
              })}
          </div>
        </div>
      )}

      {/* Search + sort controls */}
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

      {/* Main grid */}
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
            .map((s) => {
              const key = (s.address || s.mint || "") as string;
              const title = currentTitleByMint[key] || s.name || "Unnamed";
              const subtitle = s.symbol ? `${s.symbol} | ${s.name}` : s.name;
              const fromUser = creatorProfileByMint[key];
              const wallet = creatorWalletByMint[key];
              const name = (fromUser?.username || "").trim();
              const handle = name || (wallet ? wallet.slice(0, 6) : undefined);
              const verified = verifiedTokens.has(key);
              const followers = fromUser?.followers ?? 0;
              const socials = getSocialLinks(s as any);
              const comp = scoreDetails[key]?.components;
              const viewersAdj = adjustedViewers(s.num_participants);
              const viewersTrend = comp?.viewerGrowth ?? 0;
              const msgs5m = getCount5m ? getCount5m(key) : Math.max(0, Math.round((comp?.mpm ?? 0) * 5));
              const msgsTrend = comp?.mpmGrowth ?? 0;
              const mc = s.usd_market_cap;
              const mcTrend = comp?.mcChange ?? 0;
              const prev = previousStreamsByMint[key] ?? 0;
              const mpmVal = comp?.mpm ?? 0;
              const ts = currentStartByMint[key];
              const startedAgo = ts ? formatTimeAgo(ts) : undefined;
              return (
                <StreamCard
                  key={key}
                href={`https://pump.fun/coin/${s.address || s.mint}`}
                  thumbnail={s.thumbnail}
                  title={title}
                  subtitle={subtitle}
                  handle={handle}
                  verified={verified}
                  followers={followers}
                  socials={socials}
                  description={s.description}
                  livestreamStartedAgo={startedAgo}
                  stats={{
                    viewers: viewersAdj,
                    viewersTrend,
                    msgs5m,
                    msgsTrend,
                    marketCap: mc,
                    marketCapTrend: mcTrend,
                    prevStreams: prev,
                    mpm: mpmVal,
                  }}
                >
                  {/* Chat bubble */}
                  {(() => {
                    const lm = lastMessages[key];
                    const loading = chatLoading[key];
                    const hasMsg = Boolean(lm?.text);
                    return (
                      <div
                        className={`mt-3 flex items-center gap-2 rounded-xl border ${
                        hasMsg ? "border-white/10 bg-white/5" : "border-white/5 bg-white/[0.03]" } px-3 py-2
                        text-[12px]`}
                      >
                        {loading ? (
                          <span className="italic text-gray-500">Loading chat…</span>
                        ) : hasMsg ? (
                          <>
                            <span className="rounded-full bg-custom-pink/20 px-2 py-0.5 font-semibold text-custom-pink">
                              {formatSender(lm?.user)}
                        </span>
                            <span className="truncate text-gray-200">{lm?.text}</span>
                          </>
                        ) : (
                          <span className="flex min-h-[1.375rem] items-center italic text-gray-500">
                            No chat messages yet
                        </span>
                        )}
                      </div>
                    );
                        })()}
                  {/* Timestamps */}
                  <div className="mb-3 mt-3 text-[10px] text-gray-500">
                  <div className="flex items-center justify-between">
                    <span>
                      {s.firstLivedAt || s.created_timestamp
                        ? `launched ${formatTimeAgo((s.firstLivedAt || s.created_timestamp)!)}`
                        : "No launch time"}
                    </span>
                    <span>updated {formatUpdatedAgo(lastUpdated)}</span>
                  </div>
                  </div>
                </StreamCard>
              );
            })}
        </div>
      )}
    </div>
  );
};
