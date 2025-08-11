// Explore page: lists live tokens, computes trending scores, wires chat & GMGN volume
import React, { useEffect, useMemo, useRef, useState } from "react";
import { TrendingScorer, type StreamSnapshot, type StreamScore } from "../utils/streamScoring";

// Live token shape from Pump.fun API (subset used on the page)
interface LiveCoin {
  address: string;
  mint?: string;
  name: string;
  usd_market_cap: number;
  thumbnail?: string;
  description?: string;
  num_participants?: number;
  firstLivedAt?: number; // unix ms
  created_timestamp?: number; // unix ms (from API)
  reply_count?: number;
}

// Dev proxy path → Vite proxies to pump.fun to avoid CORS in local
const BASE_URL = "/pumpapi/coins/currently-live?limit=48&sort=currently_live&order=DESC&includeNsfw=false";

export const Explore = () => {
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

  // Live list and UI state
  const [streams, setStreams] = useState<LiveCoin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<string>("newest"); // newest, oldest, viewers-desc/asc, mc-desc/asc
  const [query, setQuery] = useState<string>("");

  // Scorer (holds history across refreshes)
  const scorerRef = useRef<TrendingScorer>(new TrendingScorer());
  const [scoreDetails, setScoreDetails] = useState<Record<string, StreamScore>>({});

  // Chat MPM from reply_count deltas and WS last-message display
  const chatCountsRef = useRef<Record<string, { count: number; ts: number; mpm: number }>>({});
  const wsMapRef = useRef<Record<string, WebSocket>>({});
  const [lastMessages, setLastMessages] = useState<Record<string, { user?: string; text?: string; ts?: number }>>({});
  const RELAY_WS = "wss://api.streamdotfun.com/v1"; // our relay for chat messages

  // GMGN token_stat (5m volume) – single top token probe
  const gmgnWsRef = useRef<WebSocket | null>(null);
  const gmgnHeartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastSubscribedKeysRef = useRef<string[]>([]);
  const reconnectAttemptsRef = useRef(0);
  const useProxyRef = useRef(false);
  const [usdVol5m, setUsdVol5m] = useState<Record<string, number>>({});

  // Compute the current top trending token key (address || mint)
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

  // Fetch live tokens from Pump.fun (with pagination), update scorer and state
  useEffect(() => {
    const fetchStreams = async (showLoader = false) => {
      if (showLoader) setIsLoading(true);
      try {
        // fetch all pages
        let offset = 0;
        let aggregated: any[] = [];
        while (true) {
          const url = `${BASE_URL}&offset=${offset}`;
          const res = await fetch(url, { headers: { accept: "application/json" } });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          const batch: any[] = Array.isArray(data) ? data : data.coins || [];
          aggregated = aggregated.concat(batch);
          if (batch.length < 48) break; // last page
          offset += 48;
          if (offset > 480) break; // safety limit to avoid huge loops
        }

        // Compute trending scores for the current aggregated cohort
        const now = Date.now();
        const snapshots: StreamSnapshot[] = aggregated.map((c: any) => {
          const key = c.mint ?? c.address ?? "";
          // compute MPM using reply_count delta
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
            // price not available in this endpoint consistently; keep undefined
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
      }
    };

    fetchStreams(true);

    // Poll every 60s (safe cadence; the scorer integrates changes over time)
    const id = setInterval(() => fetchStreams(false), 60000);
    return () => clearInterval(id);
  }, []);

  // Maintain a small pool of chat WS connections for top streams (e.g., top 8 by score)
  useEffect(() => {
    const top = streams
      .slice()
      .sort((a, b) => {
        const ka = a.address || a.mint || "";
        const kb = b.address || b.mint || "";
        return (scoreDetails[kb]?.score ?? 0) - (scoreDetails[ka]?.score ?? 0);
      })
      .slice(0, 8)
      .map((s) => s.address || s.mint || "")
      .filter(Boolean);

    const current = new Set(Object.keys(wsMapRef.current));
    const desired = new Set(top);

    // Close connections no longer desired
    for (const key of current) {
      if (!desired.has(key)) {
        try {
          wsMapRef.current[key]?.close();
        } catch {}
        delete wsMapRef.current[key];
      }
    }

    // Open connections for desired not connected
    for (const key of desired) {
      if (wsMapRef.current[key]) continue;
      try {
        const ws = new WebSocket(`${RELAY_WS}/chat/${key}`);
        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            const setFromMessages = (msgs: any[]) => {
              if (!Array.isArray(msgs) || msgs.length === 0) return;
              const m = msgs[msgs.length - 1];
              const text = m?.text ?? m?.message ?? m?.content ?? "";
              const user = m?.username ?? m?.user ?? m?.name ?? "";
              const ts = m?.timestamp ?? m?.ts ?? Date.now();
              setLastMessages((prev) => ({ ...prev, [key]: { user, text, ts } }));
            };
            if (data?.type === "initialMessages") setFromMessages(data.data);
            else if (data?.type === "newMessage") setFromMessages([data.data]);
          } catch {}
        };
        ws.onclose = () => {
          delete wsMapRef.current[key];
        };
        ws.onerror = () => {
          try {
            ws.close();
          } catch {}
        };
        wsMapRef.current[key] = ws;
      } catch {
        // ignore
      }
    }

    return () => {
      // Do not close everything on every render; cleanup happens when unmounting Explore
    };
  }, [streams, scoreDetails]);

  // Cleanup all chat WS on unmount
  useEffect(() => {
    return () => {
      for (const key of Object.keys(wsMapRef.current)) {
        try {
          wsMapRef.current[key]?.close();
        } catch {}
        delete wsMapRef.current[key];
      }
    };
  }, []);

  // GMGN token_stat WS for a single top token (probe)
  useEffect(() => {
    if (!topTrendingKey) {
      // close if open
      try {
        gmgnWsRef.current?.close();
      } catch {}
      return;
    }

    const sendSubscribe = () => {
      if (!gmgnWsRef.current || gmgnWsRef.current.readyState !== WebSocket.OPEN) return;
      if (!topTrendingKey) return;
      if (lastSubscribedKeysRef.current[0] === topTrendingKey) return;
      try {
        gmgnWsRef.current.send(
          JSON.stringify({
            action: "subscribe",
            channel: "token_stat",
            data: [{ chain: "sol", addresses: topTrendingKey }],
          }),
        );
        lastSubscribedKeysRef.current = [topTrendingKey];
      } catch {}
    };

    const connect = () => {
      if (gmgnWsRef.current && gmgnWsRef.current.readyState < WebSocket.CLOSING) return;
      try {
        // Try direct first; fallback to proxy if needed
        const directUrl = "wss://ws.gmgn.ai/quotation";
        const proxyUrl = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/gmgnws";
        const url = useProxyRef.current ? proxyUrl : directUrl;
        gmgnWsRef.current = new WebSocket(url);
        gmgnWsRef.current.onopen = () => {
          reconnectAttemptsRef.current = 0;
          try {
            console.log(
              "GMGN: ws open, subscribing top token",
              topTrendingKey,
              "via",
              useProxyRef.current ? "proxy" : "direct",
            );
          } catch {}
          sendSubscribe();
          if (gmgnHeartbeatRef.current) clearInterval(gmgnHeartbeatRef.current);
          gmgnHeartbeatRef.current = setInterval(() => {
            try {
              if (gmgnWsRef.current?.readyState === WebSocket.OPEN) {
                gmgnWsRef.current.send(JSON.stringify({ action: "heartbeat", client_ts: Date.now() }));
              }
            } catch {}
          }, 30000);
        };
        gmgnWsRef.current.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            const ch = msg?.channel;
            if (
              (ch === "token_stat" || ch === "token_stats" || (typeof ch === "string" && ch.includes("token_stat"))) &&
              msg?.data
            ) {
              const items = Array.isArray(msg.data) ? msg.data : [msg.data];
              const updates: Record<string, number> = {};
              for (const it of items) {
                const key = (it?.mint ||
                  it?.address ||
                  it?.ca ||
                  it?.token_address ||
                  it?.token ||
                  it?.a ||
                  "") as string;
                if (!key) continue;
                // Parse 5m USD volume from v5m; fallback sums bv5m+sv5m; then other aliases
                let num: number | undefined = undefined;
                const prefer = it?.v5m;
                if (typeof prefer === "string" || typeof prefer === "number") {
                  num = typeof prefer === "string" ? parseFloat(prefer) : prefer;
                } else {
                  const buy =
                    typeof it?.bv5m === "string"
                      ? parseFloat(it.bv5m)
                      : typeof it?.bv5m === "number"
                        ? it.bv5m
                        : undefined;
                  const sell =
                    typeof it?.sv5m === "string"
                      ? parseFloat(it.sv5m)
                      : typeof it?.sv5m === "number"
                        ? it.sv5m
                        : undefined;
                  if (Number.isFinite(buy) || Number.isFinite(sell)) {
                    num = (buy ?? 0) + (sell ?? 0);
                  }
                  if (num === undefined) {
                    const alt =
                      it?.vol_5m ??
                      it?.vol5m ??
                      it?.volume_5m ??
                      it?.v5 ??
                      it?.v_5m_usd ??
                      it?.usd_5m ??
                      it?.volume5m ??
                      it?.stats?.v5m ??
                      it?.stat?.v5m;
                    if (typeof alt === "string") num = parseFloat(alt);
                    else if (typeof alt === "number") num = alt;
                  }
                }
                if (Number.isFinite(num)) updates[key] = num as number;
              }
              if (Object.keys(updates).length > 0) {
                setUsdVol5m((prev) => ({ ...prev, ...updates }));
              }
            } else if (ch && typeof ch === "string" && ch.startsWith("token_")) {
              try {
                console.debug("GMGN msg", ch, msg?.data?.[0] ?? msg?.data);
              } catch {}
            }
          } catch {}
        };
        gmgnWsRef.current.onerror = () => {
          try {
            gmgnWsRef.current?.close();
          } catch {}
        };
        gmgnWsRef.current.onclose = () => {
          if (gmgnHeartbeatRef.current) {
            clearInterval(gmgnHeartbeatRef.current);
            gmgnHeartbeatRef.current = null;
          }
          const attempt = Math.min(++reconnectAttemptsRef.current, 6);
          // Toggle proxy usage on first failure to try the other route
          if (attempt === 1) useProxyRef.current = !useProxyRef.current;
          const delay = Math.min(1000 * 2 ** attempt, 30000);
          setTimeout(connect, delay + Math.floor(Math.random() * 500));
        };
      } catch {
        const attempt = Math.min(++reconnectAttemptsRef.current, 6);
        const delay = Math.min(1000 * 2 ** attempt, 30000);
        setTimeout(connect, delay + Math.floor(Math.random() * 500));
      }
    };

    connect();
    // Resubscribe when top token changes
    const id = setTimeout(sendSubscribe, 300);
    return () => clearTimeout(id);
  }, [topTrendingKey]);

  return (
    <div className="container mx-auto max-w-7xl px-4 py-12">
      <h1 className="mb-8 text-center text-3xl font-extrabold text-white sm:text-4xl">Live Tokens</h1>

      {isLoading && (
        <div className="flex justify-center">
          <span className="loading loading-spinner loading-lg text-white"></span>
        </div>
      )}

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
                >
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

                  <div className="mb-1 flex items-center justify-between">
                    <span className="max-w-[70%] truncate font-bold text-white">{s.name || "Unnamed"}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-custom-pink">
                        MC{" "}
                        {Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(
                          s.usd_market_cap,
                        )}
                      </span>
                      <span className="rounded-full bg-custom-pink/20 px-2 py-0.5 text-xs text-custom-pink">
                        {(() => {
                          const key = s.address || s.mint || "";
                          const val = scoreDetails[key]?.score ?? 0;
                          return (val * 100).toFixed(0);
                        })()}
                        %
                      </span>
                    </div>
                  </div>

                  <p className="mb-3 line-clamp-2 text-sm text-gray-400">{s.description || "No description"}</p>

                  <div className="mt-auto flex items-center gap-4 text-xs text-gray-500">
                    <span>👥 {s.num_participants ?? 0}</span>
                    {(s.firstLivedAt || s.created_timestamp) && (
                      <span>{formatTimeAgo((s.firstLivedAt || s.created_timestamp)!)} </span>
                    )}
                  </div>

                  {/* Last chat message (if connected for this token) */}
                  {(() => {
                    const key = s.address || s.mint || "";
                    const lm = lastMessages[key];
                    const hasMsg = Boolean(lm?.text);
                    return (
                      <div
                        className={`mt-2 flex items-center gap-2 rounded-lg border ${
                          hasMsg ? "border-white/10 bg-white/5" : "border-white/5 bg-white/[0.03]"
                        } px-2 py-1.5 text-[11px]`}
                      >
                        {hasMsg ? (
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

                  {/* Score details (components + GMGN 5m volume) */}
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

      {/* Controls: search + sort */}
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
                  return (b.num_participants ?? 0) - (a.num_participants ?? 0);
                case "viewers-asc":
                  return (a.num_participants ?? 0) - (b.num_participants ?? 0);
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
              >
                {/* Thumbnail */}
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

                {/* Name & MC */}
                <div className="mb-1 flex items-center justify-between">
                  <span className="max-w-[70%] truncate font-bold text-white">{s.name || "Unnamed"}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-custom-pink">
                      MC{" "}
                      {Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(
                        s.usd_market_cap,
                      )}
                    </span>
                    <span className="rounded-full bg-custom-pink/20 px-2 py-0.5 text-xs text-custom-pink">
                      {(() => {
                        const key = s.address || s.mint || "";
                        const val = scoreDetails[key]?.score ?? 0;
                        return (val * 100).toFixed(0);
                      })()}
                      %
                    </span>
                  </div>
                </div>

                {/* Description */}
                <p className="mb-3 line-clamp-2 text-sm text-gray-400">{s.description || "No description"}</p>

                {/* Footer metrics */}
                <div className="mt-auto flex items-center gap-4 text-xs text-gray-500">
                  <span>👥 {s.num_participants ?? 0}</span>
                  {(s.firstLivedAt || s.created_timestamp) && (
                    <span>{formatTimeAgo((s.firstLivedAt || s.created_timestamp)!)} </span>
                  )}
                </div>

                {/* Last chat message (if connected) */}
                {(() => {
                  const key = s.address || s.mint || "";
                  const lm = lastMessages[key];
                  const hasMsg = Boolean(lm?.text);
                  return (
                    <div
                      className={`mt-2 flex items-center gap-2 rounded-lg border ${
                        hasMsg ? "border-white/10 bg-white/5" : "border-white/5 bg-white/[0.03]"
                      } px-2 py-1.5 text-[11px]`}
                    >
                      {hasMsg ? (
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

                {/* Score details (components + GMGN 5m volume) */}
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
                          return Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(
                            v,
                          );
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
