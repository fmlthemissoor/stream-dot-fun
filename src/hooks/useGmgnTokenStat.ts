import { useEffect, useMemo, useRef, useState } from "react";

/**
 * useGmgnTokenStat
 * -----------------
 * Lightweight WebSocket client for GMGN `token_stat` channel with support for
 * subscribing to multiple Solana token addresses. Exposes a stable map of
 * stats keyed by mint address with the fields of interest: v5m, v1h, v24h.
 *
 * The hook maintains a single WS connection with heartbeat and simple
 * exponential-backoff reconnects. Callers can pass a changing list of
 * addresses; the hook will resubscribe when the list changes.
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

  const buildSubscribePayload = (ids: string[]) =>
    JSON.stringify({
      action: "subscribe",
      channel: "token_stat",
      data: ids.map((addr) => ({ chain: "sol", addresses: addr })),
    });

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
