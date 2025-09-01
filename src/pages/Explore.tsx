/*
  Explore.tsx
  ------------
  Purpose: Live Explore page showing all currently-live tokens as cards.

  MVP responsibilities:
  - Poll Pump.fun for currently-live tokens
  - Hydrate token titles/creator/start times from our metadata API
  - Join all live chats through a single multi-room socket (for MPM estimates)
  - Build short histories and compute a simple trending score via TrendingScorer
  - Render uniform StreamCard components with consistent layout and metrics

  Notes:
  - Viewer counts are adjusted client-side (−9) to remove system joins.
  - The bottom fixed bar displays high-level totals and STREAM market cap.
*/
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useLiveTokens } from "../hooks/useLiveTokens";
import { useTokenMetadata } from "../hooks/useTokenMetadata";
import { formatTimeAgo, formatUpdatedAgo, formatNumberCompact } from "../utils/format";
import { StreamCard } from "../components/StreamCard";
import { FiltersModal, type FiltersState } from "../components/FiltersModal";
import { usePumpFunMultiChat } from "../hooks/usePumpFunMultiChat";
import { useGmgnTokenStat } from "../hooks/useGmgnTokenStat";
import { TrendingScorer, type StreamSnapshot, type StreamScore } from "../utils/streamScoring";
import { verifiedTokens } from "../constants/verifiedTokens";
import { API_URL } from "../constants/api";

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

  // Adjust viewer counts to align with what we display on cards (UI parity)
  // Logic:
  // • If <2 actual participants → show 0  (likely just the system bot)
  // • If 2–8 participants       → subtract 2 (keep small streams more accurate)
  // • If ≥9 participants        → subtract 9 (remove system joins + our own viewer)
  const adjustedViewers = (n?: number) => {
    const raw = n ?? 0;
    if (raw < 2) return 0;
    if (raw <= 8) return raw - 2;
    return raw - 8;
  };

  // STREAM token (Pump.fun) contract address
  const STREAM_CA = "2EYvskXTncMS11vejJcWHh8fPaCFy6bzDcVnmofEpump";
  const [streamCaCopied, setStreamCaCopied] = useState(false);
  const copyStreamCA = async () => {
    navigator.clipboard.writeText(STREAM_CA).then(() => {
      setStreamCaCopied(true);
      setTimeout(() => setStreamCaCopied(false), 1000);
    });
  };

  // STREAM market cap query (refresh every 5 minutes)
  const streamMcQuery = useQuery({
    queryKey: ["stream-mc", STREAM_CA],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/token-info/by-mint/${STREAM_CA}`, {
        headers: { accept: "application/json" },
      });
      if (!res.ok) throw new Error("Failed to fetch STREAM coin data");
      const data: any = await res.json();
      const mc: number = typeof data?.usd_market_cap === "number" ? data.usd_market_cap : 0;
      return { marketCapUsd: mc } as const;
    },
    refetchInterval: 300_000,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
  });

  // Pull social links from LIVE fetch (shape normalization)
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
  const [sort, setSort] = useState<string>("viewers-desc"); // default sort
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement | null>(null);
  const filtersBtnRef = useRef<HTMLButtonElement | null>(null);
  const sortBtnRef = useRef<HTMLButtonElement | null>(null);
  const [sortMenuWidth, setSortMenuWidth] = useState<number>(0);
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!sortRef.current) return;
      if (!sortRef.current.contains(e.target as Node)) setSortOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    const measure = () => {
      const w2 = sortBtnRef.current?.offsetWidth ?? 0; // match sort button only
      if (w2 > 0) setSortMenuWidth(w2);
    };
    const onResize = () => requestAnimationFrame(measure);
    window.addEventListener("resize", onResize);
    // Initial measure after layout
    requestAnimationFrame(measure);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // Re-measure when controls mount (after loading completes)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const ready = !isLoading && !error;
    if (!ready) return;
    const measure = () => {
      const w2 = sortBtnRef.current?.offsetWidth ?? 0;
      if (w2 > 0) setSortMenuWidth(w2);
    };
    // double raf to ensure fonts/styles applied
    requestAnimationFrame(() => requestAnimationFrame(measure));
  }, [isLoading, error]);
  // Filters modal state
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<FiltersState>({});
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
        const res = await fetch(`${API_URL}/token-info/user-profile/${wallet}`);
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
        const url = `${API_URL}/token-info/clips-count/${encodeURIComponent(mint)}`;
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
        // New endpoint prefers the `visible` field
        if (typeof data?.visible === "number") total = data.visible;
        else if (typeof data?.counts?.visible === "number") total = data.counts.visible;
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

  // All live token addresses for GMGN subscription
  const allLiveAddresses = useMemo(() => {
    return streams.map((s) => (s.address || s.mint || "") as string).filter(Boolean);
  }, [streams]);

  // GMGN WebSocket data for real-time volume updates
  const { statsByAddress: tokenStatMap } = useGmgnTokenStat(allLiveAddresses);

  // Live list query (polling) + auto-load all pages once
  const liveQuery = useLiveTokens();

  // Aggregated live coins across all loaded pages (for totals)
  const aggregatedLiveCoins: any[] = useMemo(() => {
    return liveQuery.data ? (liveQuery.data.pages as any[]).flatMap((p: any) => p.batch) : [];
  }, [liveQuery.data]);

  // Current totals from aggregated data
  const totalsNow = useMemo(() => {
    const activeStreams = aggregatedLiveCoins.length;
    const totalViewers = aggregatedLiveCoins.reduce(
      (sum: number, c: any) => sum + adjustedViewers(c?.num_participants),
      0,
    );
    return { activeStreams, totalViewers } as const;
  }, [aggregatedLiveCoins]);

  // Keep a rolling 70-minute history of totals for 1h trend comparison
  const totalsHistoryRef = useRef<{ ts: number; activeStreams: number; totalViewers: number }[]>([]);
  useEffect(() => {
    const now = Date.now();
    const hist = totalsHistoryRef.current;
    const last = hist[hist.length - 1];
    // Record a new sample when values change or at least every 30s
    if (
      !last ||
      last.activeStreams !== totalsNow.activeStreams ||
      last.totalViewers !== totalsNow.totalViewers ||
      now - last.ts > 30_000
    ) {
      hist.push({ ts: now, activeStreams: totalsNow.activeStreams, totalViewers: totalsNow.totalViewers });
    }
    // Prune older than 70 minutes
    const cutoff70 = now - 70 * 60 * 1000;
    while (hist.length > 0 && hist[0].ts < cutoff70) hist.shift();
  }, [totalsNow, liveQuery.dataUpdatedAt]);

  // Compute 1h trend: -1 down, 0 flat, +1 up
  const { streamsTrend, viewersTrend } = useMemo(() => {
    const hist = totalsHistoryRef.current;
    if (hist.length === 0) return { streamsTrend: 0, viewersTrend: 0 } as const;
    const cutoff = Date.now() - 60 * 60 * 1000;
    let baseline = hist[0];
    for (let i = 0; i < hist.length; i++) {
      if (hist[i].ts <= cutoff) baseline = hist[i];
      else break;
    }
    const streamsDelta = totalsNow.activeStreams - baseline.activeStreams;
    const viewersDelta = totalsNow.totalViewers - baseline.totalViewers;
    const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0);
    return { streamsTrend: sign(streamsDelta), viewersTrend: sign(viewersDelta) } as const;
  }, [totalsNow, liveQuery.dataUpdatedAt]);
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
        const volumeData = tokenStatMap[key];
        return {
          address: key,
          // Adjust viewer count by removing pump.fun system joins (−9)
          numParticipants: Math.max(0, (c.num_participants ?? 0) - 9),
          usdMarketCap: c.usd_market_cap,
          messagesPerMinute: mpm,
          startedAtMs: c.firstLivedAt || c.created_timestamp || undefined,
          volume5m: volumeData?.v5m,
          volume1h: volumeData?.v1h,
          volume24h: volumeData?.v24h,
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
    <>
      <div className="container mx-auto max-w-7xl px-4 py-12 pb-24">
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
                      contractAddress={key}
                      showStatsGrid={false}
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
                        volume5m: tokenStatMap[key]?.v5m,
                        volume1h: tokenStatMap[key]?.v1h,
                        volume24h: tokenStatMap[key]?.v24h,
                      }}
                    />
                  );
                })}
            </div>
          </div>
        )}

        {/* Search + sort + filters controls */}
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
            <div className="flex items-center gap-2" ref={sortRef}>
              <button
                className="h-9 rounded-lg border border-config-input-border bg-config-input-bg px-3 text-sm text-white
                  focus:border-custom-pink focus:outline-none"
                ref={filtersBtnRef}
                onClick={() => setFiltersOpen(true)}
                aria-label="Open filters"
                title="Filters"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                  <path
                    fillRule="evenodd"
                    d="M3.75 5.25A.75.75 0 014.5 4.5h15a.75.75 0 01.53 1.28l-5.28 5.28v5.19a.75.75 0 01-1.28.53l-2.25-2.25a.75.75 0 01-.22-.53V11.06L4.03 5.78a.75.75 0 01-.28-.53z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
              <div className="relative">
                <button
                  className="flex h-9 w-48 items-center justify-between gap-2 rounded-lg border
                    border-config-input-border bg-config-input-bg px-3 text-left text-sm text-white
                    focus:border-custom-pink focus:outline-none"
                  ref={sortBtnRef}
                  onClick={() => setSortOpen((v) => !v)}
                  aria-haspopup="listbox"
                  aria-expanded={sortOpen}
                >
                  <span className="truncate">
                    {(() => {
                      const labels: Record<string, string> = {
                        trending: "Trending",
                        "viewers-desc": "Viewers ↓",
                        "viewers-asc": "Viewers ↑",
                        "mc-desc": "Market Cap ↓",
                        "mc-asc": "Market Cap ↑",
                        "msgs5m-desc": "Msgs 5m ↓",
                        "mpm-desc": "MPM ↓",
                        newest: "Newest First",
                        oldest: "Oldest First",
                      };
                      return labels[sort] ?? "Sort";
                    })()}
                  </span>
                  <svg
                    className={`h-4 w-4 transition-transform ${sortOpen ? "rotate-180" : ""}`}
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
                {sortOpen && (
                  <ul
                    className="absolute right-0 z-50 mt-1 max-h-72 overflow-auto rounded-lg border
                      border-config-input-border bg-black p-1 text-sm text-white shadow-xl"
                    style={{ width: sortMenuWidth ? `${sortMenuWidth}px` : undefined }}
                    role="listbox"
                    tabIndex={-1}
                  >
                    {[
                      ["trending", "Trending"],
                      ["viewers-desc", "Viewers ↓"],
                      ["viewers-asc", "Viewers ↑"],
                      ["mc-desc", "Market Cap ↓"],
                      ["mc-asc", "Market Cap ↑"],
                      ["msgs5m-desc", "Msgs 5m ↓"],
                      ["mpm-desc", "MPM ↓"],
                      ["newest", "Newest First"],
                      ["oldest", "Oldest First"],
                    ].map(([val, label]) => (
                      <li
                        key={val as string}
                        role="option"
                        aria-selected={sort === (val as string)}
                        className={`cursor-pointer rounded-md px-3 py-2 hover:bg-white/10
                        ${sort === val ? "bg-white/10" : ""}`}
                        onClick={() => {
                          setSort(val as string);
                          setSortOpen(false);
                        }}
                      >
                        {label as string}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Main grid */}
        {!isLoading && !error && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {streams
              .filter((s) => {
                const q = query.trim().toLowerCase();
                if (!q) return true;
                const key = (s.address || s.mint || "") as string;
                const title = (currentTitleByMint[key] || "").toLowerCase();
                const symbol = (s.symbol || "").toLowerCase();
                const name = (s.name || "").toLowerCase();
                const wallet = (creatorWalletByMint[key] || "").toLowerCase();
                const username = ((creatorProfileByMint[key]?.username as string) || "").toLowerCase();
                return [title, symbol, name, wallet, username].some((t) => t.includes(q));
              })
              // Apply numeric filters
              .filter((s) => {
                const key = (s.address || s.mint || "") as string;
                const comp = scoreDetails[key]?.components;
                const stats = {
                  viewers: Math.max(0, (s.num_participants ?? 0) - 9),
                  marketCap: s.usd_market_cap,
                  msgs5m: Math.max(0, Math.round((comp?.mpm ?? 0) * 5)),
                  mpm: comp?.mpm ?? 0,
                  volume5m: tokenStatMap[key]?.v5m ?? 0,
                  volume1h: tokenStatMap[key]?.v1h ?? 0,
                  volume24h: tokenStatMap[key]?.v24h ?? 0,
                  prevStreams: previousStreamsByMint[key] ?? 0,
                  viewerGrowth: comp?.viewerGrowth ?? 0,
                  mpmGrowth: comp?.mpmGrowth ?? 0,
                  mcChange: comp?.mcChange ?? 0,
                } as const;
                const within = (val: number, r?: { min?: number; max?: number }) => {
                  if (!r) return true;
                  if (r.min !== undefined && val < r.min) return false;
                  if (r.max !== undefined && val > r.max) return false;
                  return true;
                };
                // Socials / verified flags
                const verified = verifiedTokens.has(key);
                const socials = getSocialLinks(s as any);
                const hasSocial = Boolean(socials.website || socials.telegram || socials.x);

                return (
                  within(stats.viewers, filters.viewers) &&
                  within(stats.marketCap, filters.marketCap) &&
                  within(stats.msgs5m, filters.msgs5m) &&
                  within(stats.mpm, filters.mpm) &&
                  within(stats.volume5m, filters.volume5m) &&
                  within(stats.volume1h, filters.volume1h) &&
                  within(stats.volume24h, filters.volume24h) &&
                  within(stats.prevStreams, filters.prevStreams) &&
                  within(stats.viewerGrowth, filters.viewerGrowth) &&
                  within(stats.mpmGrowth, filters.mpmGrowth) &&
                  (!filters.requireVerified || verified) &&
                  (!filters.requireHasSocial || hasSocial)
                );
              })
              .slice()
              .sort((a, b) => {
                const ka = a.address || a.mint || "";
                const kb = b.address || b.mint || "";
                const get = (addr: string, metric: string) => {
                  const stream = streams.find((s) => (s.address || s.mint) === addr);
                  switch (metric) {
                    case "trending":
                      return scoreDetails[addr]?.score ?? 0;
                    case "viewers":
                      return adjustedViewers(stream?.num_participants);
                    case "mc":
                      return stream?.usd_market_cap ?? 0;
                    case "msgs5m":
                      return getCount5m
                        ? getCount5m(addr)
                        : Math.max(0, Math.round((scoreDetails[addr]?.components.mpm ?? 0) * 5));
                    case "mpm":
                      return scoreDetails[addr]?.components.mpm ?? 0;
                    case "newest":
                    case "oldest":
                      return stream?.firstLivedAt ?? stream?.created_timestamp ?? 0;
                    default:
                      return 0;
                  }
                };

                const [metric, dir] = sort.split("-");
                // "newest" is a special case of "oldest" but descending
                const sortDir = sort === "newest" ? "desc" : dir;
                const valA = get(ka, metric);
                const valB = get(kb, metric);

                return sortDir === "asc" ? valA - valB : valB - valA;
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
                    contractAddress={key}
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
                      volume5m: tokenStatMap[key]?.v5m,
                      volume1h: tokenStatMap[key]?.v1h,
                      volume24h: tokenStatMap[key]?.v24h,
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
                        <span>updated {formatUpdatedAgo(lastUpdated)}</span>
                      </div>
                    </div>
                  </StreamCard>
                );
              })}
          </div>
        )}
      </div>

      {/* Fixed bottom bar (Explore page only) */}
      <div
        className="fixed inset-x-0 bottom-0 z-50 w-full border-t border-white/10 bg-black/70 backdrop-blur
          supports-[backdrop-filter]:bg-black/50"
      >
        <div className="grid h-12 w-full grid-cols-3 items-center px-4">
          {/* Left: STREAM + market cap (with grey outline) */}
          <div className="flex min-w-0 items-center justify-start gap-3">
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
                  title="Copy CA"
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
          {/* Center: perfectly centered totals with dividers */}
          <div className="col-start-2 flex min-w-0 items-center justify-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wide text-gray-400">Active Streams</span>
              <span className="text-sm font-semibold text-white">{aggregatedLiveCoins.length}</span>
              {streamsTrend !== 0 && (
                <span className={streamsTrend > 0 ? "ml-1 text-emerald-400" : "ml-1 text-rose-400"}>
                  {streamsTrend > 0 ? "↑" : "↓"}
                </span>
              )}
            </div>
            <div className="h-5 w-px bg-white/10" />
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wide text-gray-400">Total Viewers</span>
              <span className="text-sm font-semibold text-white">{formatNumberCompact(totalsNow.totalViewers, 1)}</span>
              {viewersTrend !== 0 && (
                <span className={viewersTrend > 0 ? "ml-1 text-emerald-400" : "ml-1 text-rose-400"}>
                  {viewersTrend > 0 ? "↑" : "↓"}
                </span>
              )}
            </div>
          </div>
          {/* Right: empty to keep center perfectly centered */}
          <div />
        </div>
      </div>
      {/* Filters modal */}
      <FiltersModal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        state={filters}
        onChange={setFilters}
        onApply={() => setFiltersOpen(false)}
      />
    </>
  );
};
