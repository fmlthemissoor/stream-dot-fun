import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";

/**
 * useGmgnTokenStat
 * -----------------
 * Lightweight WebSocket client for GMGN `token_stat` channel with support for
 * subscribing to multiple Solana token addresses. Exposes a stable map of
 * stats keyed by mint address with the fields of interest: v5m, v1h, v24h.
 *
 * Also seeds initial stats by fetching Dexscreener tokens API on load
 * to avoid waiting for the first GMGN WS message. GMGN updates will
 * override these seeded values when they arrive.
 */

type TokenStatTuple = [address: string, stats: { v5m?: number; v1h?: number; v24h?: number }];

export type TokenStatMap = Record<string, { v5m?: number; v1h?: number; v24h?: number } | undefined>;

// Use simple URL like MarketCapWidget to avoid rate limiting issues
const WS_URL = "wss://ws.gmgn.ai/quotation";
const HEARTBEAT_MS = 30_000;
const MAX_RECONNECT_ATTEMPTS = 3;

export function useGmgnTokenStat(addresses: string[]) {
  const desired = useMemo(() => Array.from(new Set(addresses.filter(Boolean))), [addresses]);

  const wsRef = useRef<WebSocket | null>(null);
  const hbRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const lastSubPayloadRef = useRef<string>("");

  const [connected, setConnected] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [statsByAddress, setStatsByAddress] = useState<TokenStatMap>({});

  const isAbortError = (err: unknown) => {
    const anyErr = err as any;
    return axios.isCancel(err) || anyErr?.name === "AbortError" || anyErr?.code === 20;
  };

  // Track which addresses were successfully seeded from Dexscreener to avoid re-fetch loops
  const seededFromDexRef = useRef<Set<string>>(new Set());

  const buildSubscribePayload = (ids: string[]) =>
    JSON.stringify({
      action: "subscribe",
      channel: "token_stat",
      data: ids.map((addr) => ({ chain: "sol", addresses: addr })),
    });

  // Seed initial stats from Dexscreener for addresses that don't have any stats yet
  useEffect(() => {
    if (desired.length === 0) return;

    let cancelled = false;
    const controller = new AbortController();

    // Dexscreener tokens endpoint supports up to 30 addresses per call
    const BATCH_SIZE = 30;
    // Only seed addresses without any stats yet and not already seeded
    const pending = desired.filter((addr) => {
      const existing = statsByAddress[addr];
      const hasStats =
        existing && (existing.v5m !== undefined || existing.v1h !== undefined || existing.v24h !== undefined);
      const wasSeeded = seededFromDexRef.current.has(addr);
      return !hasStats && !wasSeeded;
    });

    if (pending.length === 0) return;

    const batches: string[][] = [];
    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      batches.push(pending.slice(i, i + BATCH_SIZE));
    }

    const fetchBatch = async (batch: string[]) => {
      if (batch.length === 0) return;
      const url = `https://api.dexscreener.com/tokens/v1/solana/${batch.join(",")}`;
      // axios throws for non-2xx responses by default, so we don't need to check res.ok
      const response = await axios.get(url, {
        headers: { accept: "application/json" },
        signal: controller.signal,
      });

      const arr = response.data as any[];
      if (!Array.isArray(arr)) return;

      // Reduce per baseToken.address; prefer the entry with max volume.h1
      const bestByAddr = new Map<string, any>();
      for (const item of arr) {
        const addr: string | undefined = item?.baseToken?.address;
        if (!addr) continue;
        const vol = item?.volume || {};
        const h1 = typeof vol?.h1 === "number" ? vol.h1 : parseFloat(vol?.h1);
        const prev = bestByAddr.get(addr);
        if (!prev || (Number.isFinite(h1) && h1 > (prev._h1 || 0))) {
          bestByAddr.set(addr, { item, _h1: Number.isFinite(h1) ? h1 : 0 });
        }
      }

      const updates: TokenStatTuple[] = [];
      const seededNow: string[] = [];
      bestByAddr.forEach(({ item }) => {
        const addr: string | undefined = item?.baseToken?.address;
        const vol = item?.volume || {};
        const v5m = Number.isFinite(vol?.m5) ? vol.m5 : parseFloat(vol?.m5);
        const v1h = Number.isFinite(vol?.h1) ? vol.h1 : parseFloat(vol?.h1);
        const v24h = Number.isFinite(vol?.h24) ? vol.h24 : parseFloat(vol?.h24);
        if (addr && (Number.isFinite(v5m) || Number.isFinite(v1h) || Number.isFinite(v24h))) {
          updates.push([
            addr,
            {
              v5m: Number.isFinite(v5m) ? (v5m as number) : undefined,
              v1h: Number.isFinite(v1h) ? (v1h as number) : undefined,
              v24h: Number.isFinite(v24h) ? (v24h as number) : undefined,
            },
          ]);
          seededNow.push(addr);
        }
      });

      if (updates.length && !cancelled) {
        setStatsByAddress((prev) => {
          const next: TokenStatMap = { ...prev };
          for (const [a, s] of updates) next[a] = { ...(next[a] || {}), ...s };
          return next;
        });
        // Mark only addresses that yielded data as seeded; others may be retried later
        for (const a of seededNow) seededFromDexRef.current.add(a);
      }
    };

    (async () => {
      try {
        for (const b of batches) {
          if (cancelled) break;
          try {
            await fetchBatch(b);
          } catch (batchErr) {
            if (!isAbortError(batchErr)) {
              console.warn("Dexscreener seed batch failed:", batchErr);
            }
          }
        }
      } catch (e) {
        // Non-fatal; GMGN WS will still populate later
        if (!isAbortError(e)) {
          console.warn("Dexscreener seed fetch failed:", e);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [desired, statsByAddress]);

  // Open WS + subscribe
  useEffect(() => {
    let cancelled = false;

    // Don't connect if no addresses to subscribe to
    if (desired.length === 0) {
      return;
    }

    const open = () => {
      if (cancelled) return;
      if (wsRef.current && wsRef.current.readyState < WebSocket.CLOSING) return; // already open/connecting

      // Add a small delay to avoid rapid connection attempts
      setTimeout(() => {
        if (cancelled) return;
        try {
          const ws = new WebSocket(WS_URL);
          wsRef.current = ws;

          ws.onopen = () => {
            if (cancelled) return;

            setConnected(true);
            setConnectError(null);
            reconnectAttemptsRef.current = 0;

            // Heartbeat
            if (hbRef.current) clearInterval(hbRef.current);
            hbRef.current = setInterval(() => {
              if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                wsRef.current.send(JSON.stringify({ action: "heartbeat", client_ts: Date.now() }));
              }
            }, HEARTBEAT_MS);

            // Initial subscribe
            const payload = buildSubscribePayload(desired);

            lastSubPayloadRef.current = payload;
            ws.send(payload);
          };

          ws.onmessage = (event) => {
            try {
              const msg = JSON.parse(event.data as string) as any;

              if (msg?.channel === "token_stat" && Array.isArray(msg?.data)) {
                const updates: TokenStatTuple[] = [];
                for (const item of msg.data) {
                  const addr: string | undefined = item?.a || item?.addresses || item?.address;
                  if (!addr) continue;
                  // Parse string numbers to actual numbers
                  const v5m =
                    typeof item?.v5m === "string"
                      ? parseFloat(item.v5m)
                      : typeof item?.v5m === "number"
                        ? item.v5m
                        : undefined;
                  const v1h =
                    typeof item?.v1h === "string"
                      ? parseFloat(item.v1h)
                      : typeof item?.v1h === "number"
                        ? item.v1h
                        : undefined;
                  const v24h =
                    typeof item?.v24h === "string"
                      ? parseFloat(item.v24h)
                      : typeof item?.v24h === "number"
                        ? item.v24h
                        : undefined;
                  if (v5m !== undefined || v1h !== undefined || v24h !== undefined) {
                    updates.push([addr, { v5m, v1h, v24h }]);
                  }
                }
                if (updates.length) {
                  setStatsByAddress((prev) => {
                    const next: TokenStatMap = { ...prev };
                    for (const [a, s] of updates) next[a] = { ...(next[a] || {}), ...s };
                    return next;
                  });
                }
              }
            } catch (err) {
              console.error("GMGN token_stat: parse error", err);
            }
          };

          ws.onerror = (err) => {
            console.error("❌ GMGN token_stat: WS error:", err);
            setConnectError(`WebSocket error - readyState: ${ws.readyState}`);
            try {
              ws.close();
            } catch {}
          };

          ws.onclose = () => {
            console.log("🚪 GMGN token_stat: WS closed");
            setConnected(false);
            if (hbRef.current) {
              clearInterval(hbRef.current);
              hbRef.current = null;
            }
            if (cancelled) return;
            if (reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
              reconnectAttemptsRef.current++;
              const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 60_000);
              console.log(`GMGN token_stat: Reconnecting in ${delay / 1000}s...`);
              setTimeout(open, delay);
            } else {
              console.error("GMGN token_stat: Max reconnect attempts reached.");
              setConnectError("Max reconnect attempts reached");
            }
          };
        } catch (wsCreateError) {
          console.error("❌ GMGN token_stat: Failed to create WebSocket:", wsCreateError);
          setConnectError(`Failed to create WebSocket: ${wsCreateError}`);
        }
      }, 1000); // 1 second delay to avoid rapid connections
    };

    open();
    return () => {
      cancelled = true;
      if (hbRef.current) {
        clearInterval(hbRef.current);
        hbRef.current = null;
      }
      const ws = wsRef.current;
      if (ws) {
        ws.onclose = null;
        try {
          ws.close();
        } catch {}
        wsRef.current = null;
      }
    };
  }, [desired]);

  // Re-subscribe when desired list changes on an open socket
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || desired.length === 0) return;

    const payload = buildSubscribePayload(desired);
    if (payload !== lastSubPayloadRef.current) {
      console.log("GMGN token_stat: Re-subscribing with new addresses:", payload);
      lastSubPayloadRef.current = payload;
      ws.send(payload);
    }
  }, [desired]);

  return { connected, connectError, statsByAddress } as const;
}
